// Playwright with simulated native messages. All data below are fixtures.
// Covers h04.3: record delete + stats, diary edit/delete intents,
// global search (multi-keyword, tool record values, jumps), landscape welcome.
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
 window.actions=[];window.moduleActions=[];
 const manifest={id:"personal.run_log",displayName:"运动日志",
  fields:[{id:"name",label:"项目",type:"string",required:true},{id:"mins",label:"时长",type:"number",unit:"min"},{id:"kind",label:"类型",type:"enum",enumValues:["力量","有氧"]}],
  views:[{type:"PrivateLedger",summary:"记录运动"}]};
 window.__records=[{id:"r1",values:{name:"晨跑",mins:30,kind:"有氧"}},{id:"r2",values:{name:"深蹲",mins:60,kind:"力量"}}];
 window.__modules=[{moduleId:"personal.run_log",availability:"available",title:"运动日志",ownerScope:"user_module",manifest,displayConfig:{category:"私人",subtitle:"运动记录"}}];
 window.LumivanceHost={postMessage(raw){
   const m=JSON.parse(raw),r={ok:true,replyId:m.replyId};
   if(m.type==='queryProjection') Object.assign(r,{type:"projection",resource:m.resource,
     greeting:"下午好",dayKey:"2026-12-25",
     todos:[{id:"a",title:"整理读书笔记",note:"周末完成",done:false}],
     schedules:[],
     diaries:[{id:"d1",title:"山间日记",body:"湖边散步很安静",createdAt:new Date(2026,11,25).getTime()}],
     modules:window.__modules});
   if(m.type==='modules'){
     window.moduleActions.push(m);
     if(m.action==='records')r.items=window.__records;
     if(m.action==='deleteRecord')window.__records=window.__records.filter(x=>x.id!==m.recordId);
     if(m.action==='uninstall')window.__modules=[];
   }
   if(m.type==='capabilityIntent'){window.actions.push(m);r.status='pending_approval';}
   queueMicrotask(()=>window.LumivanceHost.onmessage?.({data:JSON.stringify(r)}));
 }};
 });
 await p.goto(pathToFileURL(path.resolve('android/app/src/main/assets/living/index.html')).href);
 const click=s=>p.locator(s).first().click();
 const act=s=>click('[data-u02="'+s+'"]');
 await p.waitForSelector('.day-sky');

 // Global search: multi-keyword across todo / diary / tool record values + jumps
 await act("find");
 const q=p.locator("#finder input");
 await q.fill("笔记 周末");
 assert.equal(await p.locator('#finder .find-items button').count(),1,"todo multi-keyword");
 await q.fill("散步 安静");
 assert.equal(await p.locator('#finder .find-items button').count(),1,"diary body multi-keyword");
 await click('#finder .find-items button');
 await p.waitForSelector('[data-u02="diary-edit"]');

 // Diary edit intent (approval-bound)
 await act("diary-edit");
 await p.locator("#u02diaryTitle").fill("山间日记改");
 await click('[data-u02-prompt=ok]');
 let acts=await p.evaluate(()=>window.actions);
 assert.equal(acts.at(-1).capabilityId,"diary.update");
 assert.equal(acts.at(-1).params.id,"d1");
 assert.equal(acts.at(-1).params.title,"山间日记改");
 await p.waitForTimeout(400);
 // Diary delete intent
 await act("diary-delete");
 acts=await p.evaluate(()=>window.actions);
 assert.equal(acts.at(-1).capabilityId,"diary.delete");
 assert.equal(acts.at(-1).params.id,"d1");

 // Tool search by loaded record value, jump to module (records load first via life)
 await p.evaluate(()=>goTo("life"));
 await p.waitForSelector('[data-u02="module"][data-module="personal.run_log"]');
 await click('[data-u02="module"][data-module="personal.run_log"]');
 await p.waitForSelector('#ptStats');
 assert.match(await p.locator('#ptStats').innerText(),/2 条/);
 assert.match(await p.locator('#ptStats').innerText(),/平均 45/);
 await p.evaluate(()=>goTo("today"));
 await p.waitForSelector('[data-u02="find"]');
 await act("find");
 await p.locator("#finder input").fill("运动 晨跑");
 assert.equal(await p.locator('#finder .find-items button').count(),1,"tool record-value search");
 await click('#finder .find-items button');
 await p.waitForSelector('#ptList');

 // Record delete: edit form entry -> confirm sheet -> stats sync (2->1, avg 45->60)
 await click('.pt-record[data-record="r1"]');
 await p.waitForSelector('[data-pt-delete]');
 await click('[data-pt-delete]');
 await p.waitForSelector('#ptDelete');
 await click('#ptDelete [data-u02-prompt=ok]');
 await p.waitForFunction(()=>document.querySelector('#ptStats')?.textContent.includes('1 条'));
 assert.match(await p.locator('#ptStats').innerText(),/平均 60/);
 const macts=await p.evaluate(()=>window.moduleActions);
 assert.ok(macts.some(m=>m.action==='deleteRecord'&&m.recordId==='r1'),"deleteRecord posted");

 // Module uninstall UI: confirm -> life private area gone
 await act("module-delete");
 await p.waitForSelector('#u02moduleDelete');
 await click('#u02moduleDelete [data-u02-prompt=ok]');
 await p.waitForTimeout(600);
 assert.equal(await p.locator('[data-u02="module"][data-module="personal.run_log"]').count(),0,"module gone from life");

 // Landscape welcome: buttons reachable by scrolling from top
 await p.setViewportSize({width:960,height:540});
 await p.evaluate(()=>{goTo("welcome");document.getElementById("screen").scrollTop=0;});
 await p.waitForSelector('.q-welcome');
 const reach=await p.evaluate(()=>{
   const screen=document.getElementById("screen");
   const btns=[...document.querySelectorAll('.q-welcome .q-button')];
   screen.scrollTop=screen.scrollHeight;
   return {scrollable:screen.scrollHeight>screen.clientHeight,
     lastVisible:btns.length>0&&btns.at(-1).getBoundingClientRect().bottom<=innerHeight+1,
     topReachable:(()=>{screen.scrollTop=0;const o=document.querySelector('.q-welcome .q-overline');return o.getBoundingClientRect().top>=0;})()};
 });
 assert.ok(reach.lastVisible,"welcome buttons reachable in landscape "+JSON.stringify(reach));
 assert.ok(reach.topReachable,"welcome top reachable in landscape");
 assert.deepEqual(errors,[]);
 console.log("PASS h04 maintenance (record delete/stats, diary edit/delete, search, uninstall UI, landscape welcome)");
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
