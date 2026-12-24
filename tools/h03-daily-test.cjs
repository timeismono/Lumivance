// Playwright with simulated native messages. All data below are fixtures.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_EXE});
 try {
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 p.setDefaultTimeout(30000);
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.addInitScript(()=>{
 window.actions=[];
 window.LumivanceHost={postMessage(raw){
   const m=JSON.parse(raw),r={ok:true,replyId:m.replyId};
   if(m.type==='queryProjection') Object.assign(r,{type:"projection",resource:m.resource,
     greeting:"下午好",todos:[{id:"a",title:"整理读书笔记",done:false},{id:"b",title:"取快递",done:true}],
     schedules:[{time:"18:00",title:"湖边散步"}],diaries:[]});
   if(m.type==='assistantStream'||m.type==='capabilityIntent')window.actions.push(m);
   if(m.type==='capabilityIntent')r.status='pending_approval';
   queueMicrotask(()=>window.LumivanceHost.onmessage?.({data:JSON.stringify(r)}));
 }};
 });
 await p.goto(pathToFileURL(path.resolve('android/app/src/main/assets/living/index.html')).href);
 const click=s=>p.locator(s).first().click();
 const act=s=>click('[data-u02="'+s+'"]');
 const ok=()=>click('[data-u02-prompt=ok]');
 const actions=()=>p.evaluate(()=>window.actions);
 await p.waitForSelector('.day-sky');
 await p.waitForTimeout(2000);
 const shot=async name=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')});};
 await shot('today');
 await click('[data-todo-id=b] button.q-check');
 assert.equal((await actions()).pop().params.done,false);
 await act("todo-edit");
 await p.fill('#u02promptInput','新的标题');
 await ok();
 assert.equal((await actions()).pop().params.title,'新的标题');
 await click('[data-go=schedule]');
 await p.getByRole('button',{name:'已完成',exact:true}).click();
 assert.equal(await p.locator('.q-task').count(),1);
 await click('[data-act=back]');
 await act("plan-day");
 await click('.day-options label');
 await shot('pick');
 await ok();
 await act('plan-detail');
 await act('plan-detail');
 const draft=await p.inputValue('#chatbox');
 assert.equal(draft.split("30 分钟").length,2);
 assert.match(draft,/湖边散步/);
 assert.doesNotMatch(draft,/笔记|快递/);
 assert.equal((await actions()).length,2);
 await click('#nav [data-go=life]');
 await click('#nav [data-go=assistant]');
 assert.equal(await p.inputValue('#chatbox'),draft);
 await act("send");
 await p.evaluate(()=>window.__lumivanceOnHostEvent({type:'assistantStream',phase:'done',
   requestId:actions.at(-1).requestId,reply:'1. 整理装备\n2. 带一瓶水\n3. 18:00 出发'}));
 await shot('answer');
 await act('reply-task');
 await click('[data-line="1"]');
 await ok();
 assert.equal((await actions()).pop().params.title,'带一瓶水');
 await act('reply-diary');
 assert.match(await p.inputValue('#u02diaryBody'),/带一瓶水/);
 await ok();
 assert.equal((await actions()).pop().capabilityId,'diary.create');
 await click('#nav [data-go=today]');
 await p.setViewportSize({width:320,height:570});
 await p.evaluate(()=>{state.large=true;state.theme="dark";window.__lumivanceOnHostEvent({type:'projection',resource:'today',todos:[],schedules:[]})});
 await shot('small');
 assert.equal(await p.locator('.day-empty').count(),1);
 assert.ok(await p.evaluate(()=>document.querySelector('#screen').scrollWidth<=document.querySelector('#screen').clientWidth));
 assert.deepEqual(errors,[]);
 console.log('Daily flow PASS: undo, edit, filter, private selection, draft, manual send, task + diary, small dark empty');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
