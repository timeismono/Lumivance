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
     schedules:[{time:"18:00",title:"湖边散步"}],diaries:[{id:"1",title:"山间",body:"散步记录",createdAt:new Date(2026,4,15).getTime()},{id:"2",title:"从前",body:"旧记录"}],modules:[{moduleId:"calendar",availability:"available",title:"日历"}]});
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
 await click('#nav [data-go=memory]');
 await p.waitForSelector('text=2026 年 5 月');
 await p.waitForSelector('text=未注明日期');
 await click('#nav [data-go=assistant]');
 await act('brief');
 await p.locator('#brief input').first().fill("野餐");
 await p.locator('#brief input').nth(1).fill("半天");
 await click('#brief [data-u02-prompt=ok]');
 assert.equal(await p.inputValue('#chatbox'),"目标：野餐\n限制：半天");
 assert.deepEqual(await actions(),[]);
 assert.deepEqual(errors,[]);
 console.log('PASS local brief and diary dates');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
