// Model output supplies data only. Rendering, storage and approval are host-controlled.
(function(){
 const samples=[
  ["运动日志","记录运动项目、训练日期、时长和运动感受，按训练类型筛选。"],
  ["旅行开销","记录旅途中每笔费用的用途、日期、金额与分类。"],
  ["咖啡实验","我想做一个咖啡手冲实验本，记录每杯的豆名、研磨度、水温和风味评分。按处理方式分类，不要价格。"],
  ["观鸟手账","做一个观鸟手账，记鸟名、地点、日期、数量，可以按栖息环境分类。"],
  ["阅读进度","我想管理自己的读书进度，每本书有书名、作者、已读页数、总页数、阅读状态，能按状态筛选。"]
 ];
 const presets=[
   "运动日志\n项目｜文字\n训练日期｜日期\n时长 min｜数字\n训练类型｜选项｜力量｜有氧｜拉伸\n感受｜笔记",
   "旅行开销\n用途｜文字\n日期｜日期\n金额｜金额\n分类｜选项｜交通｜住宿｜用餐｜门票｜其他",
   "咖啡实验本\n豆名｜文字\n水温 °C｜数字\n处理方式｜选项｜日晒｜水洗｜蜜处理\n风味评分｜数字\n笔记｜笔记",
   "观鸟手账\n鸟名｜文字\n地点｜文字\n观察日期｜日期\n数量｜数字\n栖息环境｜选项｜湿地｜林地｜城市",
   "阅读收藏库\n书名｜文字\n作者｜文字\n阅读状态｜选项｜想读｜在读｜读完\n已读页数｜数字\n总页数｜数字"
 ];
 const ui={draft:"",history:"",busy:false,question:"",result:null,error:""};
 const types={string:"短文本",text:"笔记",money:"金额",number:"数字",date:"日期",time:"时间",boolean:"是非",enum:"单选"};
 const e=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const info=m=>m?.views?.find(v=>v?.type==="PrivateLedger");
 function designer(){
   const m=ui.result?.candidate;
   const manual=ui.result?.generationSource==='manual';
   return '<section class="pt"><div class="q-overline">LUMI STUDIO　/　私人创造</div><h1 class="q-display">你想记录什么？</h1>'+
    '<p class="q-sub">描述你想记录和比较的内容。生成时仅将下方需求和补充发给模型。</p>'+
    (ui.history?'<details><summary>已提交的需求</summary><p>'+e(ui.history)+'</p></details>':'')+
    (ui.question?'<p class="pt-question">'+e(ui.question)+'</p>':'')+
    (m?'<div class="pt-preview"><small>'+(manual?'手动方案 · 未调用模型':'AI 方案 · '+e(ui.result.model))+'</small><h2>'+e(m.displayName)+'</h2><p>'+e(info(m).summary)+'</p>'+
      m.fields.map(f=>'<div class="pt-field"><b>'+e(f.label)+'</b><span>'+types[f.type]+(f.required?' · 必填':'')+'</span></div>'+ (f.enumValues?'<small>'+e(f.enumValues.join(' / '))+'</small>':'')).join("")+
      '<button class="q-button q-full" data-pt="publish" '+(ui.busy?'disabled':'')+'>确认方案，申请创建</button></div>':'')+
    (manual?'':'<textarea id="ptReq"  rows="4" maxlength="1600" aria-label="需求说明" placeholder="'+(ui.history?'补充条件，或告诉 Lumi 怎么改':'例如，每次爬山后，我想记录路线和海拔，按难度回顾。')+'" '+(ui.busy?'readonly':'')+'>'+e(ui.draft)+'</textarea>')+
    (!ui.history?'<div class="pt-tags">'+samples.map(([n],i)=>'<button data-pt="sample" data-i="'+i+'">'+n+'</button>').join("")+'</div>':'')+
    (ui.error?'<p role="alert">'+e(ui.error)+'</p>':'')+
    (manual?'':'<button class="q-button q-full" data-pt="generate" '+(ui.busy?'disabled':'')+'>'+(ui.busy?'正在处理…':m?'按补充重新设计':ui.question?'提交补充':'生成私人工具')+'</button>')+
    (!ui.busy?'<button class="q-textbtn" data-pt="manual">'+(manual?'修改字段':'手动建表 · 无需模型')+'</button>':'')+
    (ui.history&&!ui.busy?'<button class="q-textbtn" data-pt="reset">重新开始</button>':'')+'</section>';
 }
 function display(v){return typeof v==='boolean'?(v?'是':'否'):String(v??"")}
 function ledger(m,rows){
   const fields=m.fields;
   const choice=fields.find(f=>f.type==='enum'||f.type==='boolean');
   const num=fields.filter(f=>['number','money'].includes(f.type));
   return '<section class="pt" id="ptLedger"><div class="pt-banner"><small>PRIVATE　/　我的工具</small><h1>'+e(m.displayName)+'</h1><p>'+e(info(m).summary)+'</p></div>'+
     '<button class="q-button q-full" data-pt="add">＋ 新增记录</button>'+
     (rows==null?'<p class="q-sub">正在读取记录…</p>':
      '<input id="ptSearch" type="search" aria-label="搜索记录" placeholder="搜索全部字段">'+
      (choice?'<div class="pt-tags"><button data-pt="filter" aria-pressed="true">全部</button>'+
       (choice.enumValues||['是','否']).map(v=>'<button data-pt="filter" data-value="'+e(v)+'">'+e(v)+'</button>').join("")+'</div>':'')+
      '<div id="ptStats" aria-live="polite"></div><div id="ptList"></div>')+'</section>';
 }
 function wire({post,toast,sheetWrap,refresh,load,current}){
   function paint(){
     const root=document.getElementById("ptLedger");
     if(!root||!root.querySelector("#ptList"))return;
     const {m,rows}=current();
     const text=root.querySelector("#ptSearch").value.trim().toLowerCase();
     const choice=m.fields.find(f=>f.type==='enum'||f.type==='boolean');
     const filter=root.querySelector('[aria-pressed=true]')?.dataset.value;
     const matches=rows.filter(r=>(!filter||display(r.values[choice.id])===filter)&&Object.values(r.values).some(v=>display(v).toLowerCase().includes(text)));
     const stats=m.fields.filter(f=>['number','money'].includes(f.type)).map(f=>{
       const vals=matches.map(r=>r.values[f.id]).filter(Number.isFinite);
       if(!vals.length)return "";
       const sum=vals.reduce((a,b)=>a+b,0);
       return '<span>'+e(f.label)+' · '+(f.type==='money'?'合计 ':'平均 ')+Number((f.type==='money'?sum:sum/vals.length).toFixed(2))+e(f.unit)+'</span>';
     });
     root.querySelector("#ptStats").innerHTML='<b>'+matches.length+' 条</b>'+stats.join("");
     root.querySelector("#ptList").innerHTML=matches.map(r=>'<button class="pt-record" data-pt="edit" data-record="'+e(r.id)+'"><strong>'+e(display(r.values[m.fields[0].id]))+'　›</strong>'+
       m.fields.slice(1).filter(f=>display(r.values[f.id])!=="").map(f=>'<div class="pt-field"><span>'+e(f.label)+'</span><b>'+e(display(r.values[f.id]))+e(f.unit)+'</b></div>').join("")+'</button>').join("")||
       '<p class="day-empty">'+(rows.length?'没有匹配记录':'还没有记录，添加第一条试试。')+'</p>';
   }
   function form(m,r){
     const w=sheetWrap("ptForm",r?"编辑记录":"新增记录",m.fields.map((f,i)=>{
       const v=r?.values[f.id]??'';
       let start=' id="pt'+i+'" '+(f.required?'required':'');
       const choices=f.type==="boolean"?["是","否"]:f.type==="enum"?f.enumValues:null;
       return '<label for="pt'+i+'">'+e(f.label)+(f.unit?' · '+e(f.unit):'')+(f.required?' *':'')+'</label>'+
        (choices?'<select'+start+'><option value="">请选择</option>'+choices.map(x=>'<option '+(display(v)===x?'selected':'')+'>'+e(x)+'</option>').join("")+'</select>':
        f.type==="text"?'<textarea maxlength="500"'+start+'>'+e(v)+'</textarea>':
        '<input'+start+' maxlength="500" type="'+({date:'date',time:'time',number:'number',money:'number'}[f.type]||'text')+'" step="any" value="'+e(v)+'">');
     }).join("")+(r?'<button class="q-textbtn" data-pt-delete style="color:#b3261e">删除这条记录</button>':'')+'<p role="alert"></p>');
     const ok=w.querySelector('[data-u02-prompt=ok]');
     ok.textContent="保存";
     w.onclick=ev=>{
       if(ev.target.dataset.ptDelete!==undefined&&r){
         const dw=sheetWrap("ptDelete","删除这条记录？",'<p class="q-sub">删除后无法恢复，统计会同步更新。其他记录不受影响。</p>');
         const dok=dw.querySelector('[data-u02-prompt=ok]');dok.textContent="确认删除";
         let sent=false;
         dw.onclick=dev=>{
           const da=dev.target.dataset.u02Prompt;
           if(sent)return;
           if(da==='cancel'||dev.target===dw)return LiquidSheets.close(dw);
           if(da!=='ok')return;
           sent=true;dok.disabled=true;
           post({type:"modules",action:"deleteRecord",moduleId:m.id,recordId:r.id},res=>{
             dok.disabled=false;
             if(!res||res.ok===false){sent=false;LiquidSheets.close(dw);toast("删除失败，请检查连接后重试");return}
             LiquidSheets.close(dw);LiquidSheets.close(w);toast("记录已删除");load(m.id);
           });
         };
         return;
       }
       const a=ev.target.dataset.u02Prompt;
       if(ok.disabled)return;
       if(a==='cancel'||ev.target===w)return LiquidSheets.close(w);
       if(a!=='ok')return;
       const values=Object.create(null);
       for(const [i,f] of m.fields.entries()){
         const el=w.querySelector('#pt'+i),v=el.value.trim();
         if(!el.checkValidity()||(f.required&&!v)){el.focus();w.querySelector('[role=alert]').textContent="请填写"+f.label;return}
         values[f.id]=!v?"":f.type==='boolean'?v==="是":['number','money'].includes(f.type)?Number(v):v;
       }
       ok.disabled=true;
       post({type:"modules",action:r?"updateRecord":"createRecord",moduleId:m.id,recordId:r?.id,values},res=>{
         ok.disabled=false;
         if(!res?.ok||!res.id){w.querySelector('[role=alert]').textContent="未确认保存，请检查连接和记录后再试";return}
         LiquidSheets.close(w);toast("记录已保存");load(m.id);
       });
     };
   }
   document.addEventListener("input",ev=>{
     if(ev.target.id==="ptReq")ui.draft=ev.target.value;
     if(ev.target.id==="ptSearch")paint();
   });
   document.addEventListener("click",ev=>{
     const el=ev.target.closest("[data-pt]");if(!el||el.disabled)return;
     const a=el.dataset.pt;
     if(a==='filter'){
       el.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",b===el));paint();return;
     }
     if(a==='add'||a==='edit'){
       const {m,rows}=current();form(m,rows?.find(r=>r.id===el.dataset.record));return;
     }
     if(ui.busy)return;
     if(a==='manual'){
       const w=sheetWrap("ptForm","手动建表",'<p class="q-sub">首行是名称，后面每行一个字段。首字段必填，共 2 至 8 项。支持文字、数字、金额、选项、开关、笔记、日期、时间。仅发往本机服务。</p><div class="pt-tags">'+samples.map(([name],i)=>'<button data-preset="'+i+'">'+name+'</button>').join("")+'</div><textarea rows="7" maxlength="1400" aria-label="字段清单"></textarea><p role="alert"></p>');
       const input=w.querySelector("textarea");
       input.defaultValue=input.value=ui.manualText||presets[0];
       const ok=w.querySelector('[data-u02-prompt=ok]');
       ok.textContent="预览";
       w.onclick=ev=>{
         const t=ev.target;
         if(ok.disabled)return;
         if(t.dataset.u02Prompt==="cancel"||t===w)return LiquidSheets.close(w);
         if(t.dataset.preset!==undefined){
           if(input.value!==input.defaultValue){toast("请先保留你的修改");return}
           input.defaultValue=input.value=presets[t.dataset.preset];return;
         }
         if(t!==ok)return;
         ok.disabled=true;
         post({type:'studio',action:'proposeAi',requirement:'【手动建表】'+input.value},res=>{
           ok.disabled=false;
           if(!w.isConnected)return;
           if(!res?.ok||res.generationSource!=='manual'||!info(res.candidate)){
             w.querySelector('[role=alert]').textContent=res?.code==="AUTH_REQUIRED"?"请连接服务端访客空间":"检查字段格式及服务端连接";return;
           }
           reset();ui.manualText=input.value;ui.result=res;ui.history=input.value;
           w.remove();refresh();
         });
       };return;
     }
     if(a==='sample'){
       const ta=document.getElementById('ptReq');
       if(ta.value.trim())return toast("请先清空已填写的需求");
       ta.value=ui.draft=samples[el.dataset.i][1];return;
     }
     if(a==='reset'){reset();refresh();return}
     if(a==='publish'){
       if(ui.draft.trim())return toast("请先提交补充或清空输入框");
       const m=ui.result.candidate;
       ui.busy=true;refresh();
       post({type:'capabilityIntent',capabilityId:'module.publish',params:{candidateId:ui.result.candidateId,moduleId:m.id,displayName:m.displayName}},res=>{
         if(res?.status!=="pending_approval"){ui.busy=false;ui.error="未能请求审批";refresh()}
       });return;
     }
     if(a!=='generate')return;
     if(!ui.draft.trim())return toast("请先描述需求");
     const text=[ui.history,ui.question&&"Lumi 追问："+ui.question,ui.draft.trim()].filter(Boolean).join("\n");
     if(text.length>1980)return toast("请精简描述，或重新开始");
     ui.busy=true;ui.error="";refresh();
     post({type:"studio",action:"proposeAi",requirement:"【私人工具】"+text},res=>{
       ui.busy=false;
       if(!res?.ok||res.generationSource!=="model"||(!res.question&&!info(res.candidate))){
         ui.error=res?.code==="AUTH_REQUIRED"?"请先连接服务端访客空间":"未生成可用工具，请检查模型、服务版本与连接后重试。";
       }else{
         ui.history=text;ui.draft="";ui.question=res.question||"";ui.result=res.candidate?res:null;
       }
       refresh();
     });
   });
   return paint;
 }
 function reset(){Object.assign(ui,{manualText:'',busy:false,question:"",result:null,draft:"",history:"",error:""})}
 function resolved(evt){
   if(!ui.result||!ui.busy)return false;
   if(evt.executed)reset();
   else {ui.busy=false;ui.error=evt.status==="denied"?"已取消，方案仍保留":"创建失败，请检查连接"}
   return true;
 }
 window.PrivateTools={designer,info,ledger,wire,resolved};
})();
