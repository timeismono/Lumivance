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
     schedules:[{time:"18:00",title:"湖边散步"}],diaries:[{id:"1",title:"山间",body:"散步记录"}],modules:[{moduleId:"calendar",availability:"available",title:"日历"}]});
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
 await act("find");
 const q=p.locator("#finder input");
 await p.setViewportSize({width:360,height:720});
 await p.waitForTimeout(600);
 if(process.env.SHOTS) await p.screenshot({path:path.join(process.env.SHOTS,'finder.png')});
 await p.getByRole('button',{name:'工具',exact:true}).click();
 assert.equal(await p.locator('#finder .find-items button').count(),1);
 await q.fill("无匹配");
 assert.equal(await p.locator('#finder .find-items button').count(),0);
 await click('#finder .find-tabs button');
 await q.fill("笔记 整理");
 await click("#finder .find-items button");
 assert.equal(await p.inputValue("#u02promptInput"),"整理读书笔记");
 await click("[data-u02-prompt=cancel]");
 await p.waitForTimeout(500);
 await act("find");
 await q.fill("散步");
 await click("#finder .find-items button");
 await p.waitForSelector("text=散步记录");
 assert.deepEqual(await actions(),[]);
 assert.deepEqual(errors,[]);
 console.log("PASS finder");
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
