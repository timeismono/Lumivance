import { randomUUID } from 'node:crypto';
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { validateModuleManifest } from '../modules/module-schema.validate';
import type { AiService } from '../ai/ai.service';

const prompt = `你是私人记录工具设计师。结合全部需求及最新修改，判断用户每次记录的对象和需要比较、查询的信息。只返回 JSON，不要代码围栏。
若无法判断记录对象或用途，返回 {"question":"一个中文追问，附两种具体方向"}。若必须依赖外部调用、自动通知、上传或执行代码，请用 question 询问是否改为手动记录，不能假装支持。用户补充后尽量直接给方案。
明确时返回 {"displayName":"中文短名","summary":"一句话说明记录单位及用途","fields":[{"id":"ascii_snake","label":"中文名","type":"string","required":true}]}。
2至8个字段，按使用顺序，首字段为核心名称或日期，必填。id 小写英文字母数字下划线，唯一。type 只可 string,text,date,time,number,money,boolean,enum。枚举另带 enumValues 中文字符串数组，数字可带 unit。至少一项有意义的分类或进度字段。不要生成虚构数据、权限、链接、代码或公式。用户明确排除的内容不要添加。只处理工具设计。`;

export async function designTool(ai: AiService, text: string) {
  if (!text.trim() || text.length > 1980) throw new BadRequestException('请精简需求');
  if (!ai.isConfigured()) throw new BadRequestException('模型未配置');
  const res = await ai.chat([{role:'system',content:prompt},{role:'user',content:text}], undefined, {maxTokens:2400}).catch(()=>{
    throw new ServiceUnavailableException('模型连接失败，请稍后重试');
  });
  const raw=res.content.trim();
  let o;
  try { o=JSON.parse(raw.slice(raw.indexOf('{'),raw.lastIndexOf('}')+1)); }
  catch { throw new BadRequestException('模型格式无效，请重试'); }
  const meta={generationSource:'model',model:res.model};
  if(typeof o?.question==='string' && o.question.trim()) return {...meta,question:o.question.slice(0,240)};
  return {...meta,candidate:buildTool(o)};
}

// Explicit user-authored schema. Never invoked as an AI fallback.
export function manualTool(text:string) {
  const [displayName,...lines]=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  const types:Record<string,string>={'文字':'string','数字':'number','金额':'money','日期':'date','时间':'time','选项':'enum','开关':'boolean','笔记':'text'};
  const fields=lines.map((line,i)=>{
    const [label,kind,...choices]=line.split(/[|｜]/).map(x=>x.trim());
    return {id:'field_'+i,label,type:types[kind],enumValues:choices};
  });
  return {generationSource:'manual',candidate:buildTool({displayName,summary:'按你定义的字段记录与查询',fields})};
}
function buildTool(o:any) {
  const invalid=():never=>{throw new BadRequestException('字段不符合要求，请重新生成');};
  if(!Array.isArray(o?.fields)||o.fields.length<2||o.fields.length>8||typeof o.displayName!=='string') return invalid();
  const seen=new Set<string>();
  const fields=o.fields.map((f:any,i:number)=>{
    if(typeof f?.id!=='string'||!/^[a-z][a-z0-9_]{0,39}$/.test(f.id)||seen.has(f.id)||
       ['constructor','prototype','script','code','eval','expression'].includes(f.id)||
       typeof f.label!=='string'||!f.label.trim()||!['string','text','number','money','date','time','boolean','enum'].includes(f.type))return invalid();
    seen.add(f.id);
    const choices=f.type==='enum'?f.enumValues:undefined;
    if(f.type==='enum'&&(!Array.isArray(choices)||choices.length<2||choices.length>20||
      choices.some((x:unknown)=>typeof x!=='string'||!x.trim()||x.length>40)))return invalid();
    return {id:f.id,label:f.label.slice(0,28),type:f.type,required:i===0||f.required===true,
      unit:typeof f.unit==='string'?f.unit.slice(0,10):undefined,enumValues:choices};
  });
  const id='personal.tool_'+randomUUID().replace(/-/g,'').slice(0,16);
  const validation=validateModuleManifest({id,displayName:o.displayName,schemaVersion:'0.1.0',version:'0.0.1',
    storageNamespace:id,testOnly:true,permissions:['module:read','module:write'],fields,
    actions:['record.create','record.update','record.list','record.delete'],
    views:[{type:'PrivateLedger',summary:typeof o.summary==='string'?o.summary.slice(0,96):''}]});
  if(!validation.normalized)return invalid();
  return validation.normalized;
}
