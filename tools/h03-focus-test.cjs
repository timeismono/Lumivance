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
 await act('focus');
 await p.fill('#fpGoal','准备明天的英语演讲');
 await p.fill('#fpContext','在图书馆，不能大声朗读');
 await click('[data-time="45"]');
 await click('.fp-remember input');
 await click('.fp-ai');
 assert.equal((await actions()).length,0);
 assert.match(await p.inputValue('#chatbox'),/45 分钟.*图书馆/s);
 await act('send');
 assert.equal((await actions()).length,1);
 await p.evaluate(()=>window.__lumivanceOnHostEvent({type:'assistantStream',phase:'done',
   requestId:actions.at(-1).requestId,reply:'- 10 分钟 · 提炼三个核心观点\n- 20 分钟 · 写出开场和结尾\n- 15 分钟 · 默读计时并修改'}));
 await act('focus-answer');
 await click('.fp-row input[type=checkbox]');
 assert.match(await p.innerText('#fpStatus'),/1 \/ 3/);
 await shot('focus-simulation');
 await p.locator('.fp-row input[type=number]').first().fill('15');
 assert.match(await p.innerText('#fpStatus'),/超出 5/);
 await ok();
 const record=(await actions()).at(-1);
 assert.equal(record.capabilityId,'diary.create');
 assert.match(record.params.body,/\[x\] 15/);
 await p.evaluate(params=>window.__lumivanceOnHostEvent({type:'projection',resource:'memory',diaries:[{id:'example',...params}]}),record.params);
 await click('#nav [data-go=today]');
 await act('journal-open');
 await act('focus-journal');
 assert.equal(await p.locator('.fp-row').count(),3);
 assert.ok(await p.locator('.fp-row input').first().isChecked());
 await p.locator('.fp-row input[aria-label="步骤内容"]').first().fill('a'.repeat(281));
 assert.ok(await p.locator('[data-u02-prompt=ok]').isDisabled());
 assert.deepEqual(errors,[]);
 console.log('PASS focus draft, privacy, timed card, edit, snapshot, restore, size limit');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
