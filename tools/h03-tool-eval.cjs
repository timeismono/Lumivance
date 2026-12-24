// Explicit opt-in only. Test server, synthetic requirements, temporary guests.
const assert=require('node:assert/strict');
const base='http://127.0.0.1:3001/v1/';
async function call(path,token,body,method,fail=false){
 const r=await fetch(base+path,{method:method||(body?'POST':'GET'),headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body)});
 if(fail){assert.equal(r.status,path.endsWith('/publish')?401:token===undefined?401:body?400:404);return}
 if(!r.ok)throw Error(path+' HTTP '+r.status);
 return r.json();
}
(async()=>{
 assert.equal(process.env.LUMI_TOOL_EVAL,'authorized');
 const guest=async()=> (await call('identity/guest',null,{})).accessToken;
 const a=await guest(), b=await guest();
 assert.ok(a&&b&&a!==b);
 async function design(text){
  const start=Date.now();
  const r=await call('studio/propose-ai',a,{requirement:'【私人工具】'+text});
  console.log(JSON.stringify({ms:Date.now()-start,model:r.model,question:r.question,name:r.candidate?.displayName,fields:r.candidate?.fields}));
  assert.equal(r.generationSource,'model');return r;
 }
 let text='帮我做一个管理日常的工具。';
 const q=await design(text);
 assert.ok(q.question);
 for(const need of [text+'\n追问：'+q.question+'\n补充：我要一个咖啡手冲实验本，记录豆名、研磨度、水温和风味评分，不要价格。','想做一个私人的观鸟手账，每次记录鸟名、地点、观察日期、数量和栖息环境分类。','给我做个读书收藏库，记录书名、作者、已读页数、总页数、阅读状态，能按状态筛选。']){
 const r=await design(need);
 const {fields,id:moduleId}=r.candidate;
 const p='studio/candidates/'+r.candidateId+'/';
 await call(p+'install-test',a,{});
 await call(p+'publish',a,{},null,true);
 const params={moduleId,candidateId:r.candidateId};
 const approval=await call('gateway/approvals',a,{capabilityId:'module.publish',params});
 assert.ok(approval.approvalToken);
 await call(p+'publish',a,{approvalToken:approval.approvalToken});
 const url='modules/'+moduleId+'/records';
 const values=Object.fromEntries(fields.map(f=>[f.id,({number:5,money:15,date:'2026-06-10',time:'10:00',boolean:true,enum:f.enumValues?.[0]})[f.type]??'隔离测试']));
 await call(url,a,{values:{}},null,true);
 const rec=await call(url,a,{values});
 assert.ok(rec.id);
 const n=fields.find(f=>f.type==='number');
 assert.ok(n);
 await call(url+'/'+rec.id,a,{values:{[n.id]:'oops'}},'PATCH',true);
 await call(url+'/'+rec.id,a,{values:{[n.id]:8}},'PATCH');
 const result=await call(url,a);
 assert.equal(result.env,'prod');assert.equal(result.items.length,1);assert.equal(result.items[0].values[n.id],8);
 await call(url,b,undefined,undefined,true);
 console.log('PASS approval, publish, validation, create, edit, readback, guest isolation');
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
