(() => {
  'use strict';
  window.__LUMI_PLATFORM_KIND__='iphone-pwa';
  window.__LUMI_BROWSER_HOST__=true;
  const emit = event => window.__lumivanceOnHostEvent?.(event);
  const dirty = resource => emit({type:'projectionDirty',resource});
  let session, active;
  function notice(message) {
    const box = document.createElement('div');
    box.className='iphone-notice';
    box.setAttribute('role','status');
    box.textContent=message;
    document.body.append(box);
    setTimeout(()=>box.remove(),3500);
  }
  async function request(route,body,signal,method=body?'POST':'GET'){
    const res=await fetch('api/'+route,{method,signal,cache:'no-store',
      headers:{'X-Lumi-Client':'iphone','Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined});
    if(!res.ok)throw Error(res.status===401?'session_expired':'connection_failed');
    return route.endsWith('/stream')?res:res.json();
  }
  async function project(resource) {
    const result={type:'projection',resource,ok:true};
    switch(resource){
      case 'today': {
        const today=await request('life/today');
        const now=new Date();
        const hour=now.getHours();
        return {...result,...today,authKind:'guest',displayName:'访客',
          greeting:hour<6?'夜深了':hour<12?'早上好':hour<18?'下午好':'晚上好',
          dateLabel:now.toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})};
      }
      case 'memory': {
        const [diary,settings]=await Promise.all([request('personal/diaries'),request('memory/settings')]);
        const memory=settings.enabled?await request('memory'):null;
        return {...result,diaries:diary.items,longTermEnabled:!!settings.enabled,longTerm:memory?.items||[]};
      }
      case 'life': case 'studio': {
        const {items}=await request('modules');
        const modules=items.map(m=>({...m,moduleId:m.moduleId||m.id,
          title:m.manifest?.displayName||m.title||m.id,ownerScope:'user_module',
          availability:m.status==='disabled'?'disabled':'available'}));
        // Travel Atlas is injected by the Android native projection
        // (ShellProjections), never by the server modules API, so the PWA
        // projection must add the same entry or the Life tile disappears.
        if(!modules.some(m=>m.moduleId==='travel-atlas'))modules.push({
          moduleId:'travel-atlas',title:'旅迹星球',icon:'travel-atlas',
          availability:'available',version:'local-1',permissions:[],
          ownerScope:'personal',route:'module:travel-atlas',
          displayConfig:{category:'兴趣',subtitle:'在私人地球上收藏旅行照片'}});
        // Built-in Life modules are native-injected on Android
        // (ShellProjections) with data in Android local storage; the
        // server modules API never returns them. Show the same entries
        // on iPhone, honestly marked unavailable with the reason.
        const builtins=[
          ['home','居家管理','家庭','居家管理数据保存在 Android 本机，iPhone 版暂不能读取'],
          ['wallet','财务记录','财务','财务记录保存在 Android 本机，iPhone 版暂不能读取'],
          ['heart','健康记录','健康','健康记录保存在 Android 本机，iPhone 版暂不能读取'],
          ['family','家庭生活','家庭','家庭生活数据保存在 Android 本机，iPhone 版暂不能读取'],
          ['travel','旅行与兴趣','兴趣','旅行与兴趣数据保存在 Android 本机，iPhone 版暂不能读取']];
        for(const [moduleId,title,category,reason] of builtins){
          if(!modules.some(m=>m.moduleId===moduleId))modules.push({
            moduleId,title,icon:moduleId,availability:'unavailable',
            version:'local-1',permissions:[],ownerScope:'personal',
            route:'module:'+moduleId,unavailableReason:reason,
            displayConfig:{category,subtitle:'iPhone 暂不可用 · 数据在 Android 本机'}});
        }
        return {...result,modules};
      }
      case 'me':return {...result,kind:'guest',auth:'GUEST',displayName:'iPhone 访客'};
      case 'experience':return {...result,...await request('experience/prefs')};
      default:return {ok:false,code:'NOT_IMPLEMENTED'};
    }
  }
  async function stream(message) {
    const {requestId,text}=message;
    const controller=new AbortController();
    const {signal}=controller;
    active={requestId,controller};
    const push=payload=>emit({type:'assistantStream',requestId,...payload});
    const timeout=setTimeout(()=>controller.abort(),240000);
    try {
      if(!session)session=(await request('chat/sessions',{title:text.slice(0,38)},signal)).id;
      const response=await request('chat/sessions/'+session+'/messages/stream',{content:text,requestId,mode:m.mode},signal);
      const reader=response.body.getReader();
      const decoder=new TextDecoder();
      let buffer='',last=0;
      while(true){
        const {value,done}=await reader.read();
        buffer+=decoder.decode(value,{stream:!done});
        const blocks=buffer.split(/\r?\n\r?\n/);
        buffer=done?'':blocks.pop();
        for(const block of blocks){
          const event=block.match(/^event: *(.+)$/m)?.[1];
          const raw=block.match(/^data: *(.+)$/m)?.[1];
          if(!raw||!event)continue;
          const data=JSON.parse(raw);
          if(data.requestId!==requestId || (data.conversationId && data.conversationId!==session))continue;
          if(data.sequence && data.sequence<=last)continue;
          last=data.sequence||last;
          if(event==='response.text.delta')push({phase:'delta',delta:data.text});
          if(event==='response.completed'){
            push({phase:'done',reply:data.message?.content,uiPlan:data.uiPlan,truncated:data.truncated,studioProposal:data.studioProposal,intent:data.intent});
            return;
          }
          if(event==='response.failed'){push({phase:'error',code:data.code,message:data.code});return;}
          if(event==='response.cancelled'){push({phase:'cancelled'});return;}
        }
        if(done)throw Error('STREAM_INTERRUPTED');
      }
    }catch(error){
      if(signal.aborted && controller.stopped)push({phase:'cancelled'});
      else push({phase:'error',code:signal.aborted?'MODEL_TIMEOUT':error.message==='STREAM_INTERRUPTED'?'STREAM_INTERRUPTED':'connection_failed'});
    }finally{
      clearTimeout(timeout);
      if(active?.requestId===requestId)active=null;
    }
  }
  async function handle(m){
    if(m.type==='queryProjection')return project(m.resource);
    if(m.type==='assistantStream'){
      if(m.action==='cancel'){
        if(active?.requestId===m.requestId){
          active.controller.stopped=true;
          active.controller.abort();
          request('chat/requests/'+m.requestId+'/cancel',{}).catch(()=>{});
        }
      }else if(!active)void stream(m);
      else return {ok:false,code:'REQUEST_IN_PROGRESS'};
    }else if(m.type==='chatHistory'){
      if(m.action==='list')return {ok:true,...await request('chat/sessions')};
      if(m.action==='new')session=null;
      if(m.action==='open'){
        const data=await request('chat/sessions/'+m.id);
        session=data.id;
        return {ok:true,messages:data.messages.filter(x=>['user','assistant'].includes(x.role))
          .map(x=>({role:x.role,text:x.content,uiPlan:x.uiPlan,ok:true}))};
      }
    }else if(m.type==='travelAtlas'){
      // Atlas photos live only in Android local storage (no server atlas
      // API); the globe itself is shared web code and opens here, with an
      // honest empty state instead of pretending photos synced.
      const store={get(k,d){try{return localStorage.getItem('lumi-atlas-'+k)??d}catch{return d}},
        set(k,v){try{localStorage.setItem('lumi-atlas-'+k,v)}catch{}}};
      if(m.action==='list')return {ok:true,rows:[],drafts:[],
        pinned:store.get('pinned','0')==='1',quality:store.get('quality','Balanced'),
        emptyNote:'旅行照片保存在 Android 本机，iPhone 版暂不能读取。请在 Android 版添加照片；这里可以查看地球。'};
      if(m.action==='quality'){store.set('quality',String(m.value||'Balanced'));return {ok:true};}
      if(m.action==='pin'){store.set('pinned',m.value?'1':'0');return {ok:true};}
      if(m.action==='pick'||m.action==='pickFile')return {ok:false,code:'ATLAS_PHOTOS_ANDROID_ONLY',
        message:'iPhone 版暂不能添加旅行照片，请在 Android 版添加。'};
      return {ok:false,code:'ATLAS_READ_ONLY_IPHONE',
        message:'iPhone 版旅迹星球为只读查看，照片管理请在 Android 版进行。'};
    }else if(m.type==='modules' && m.action==='records'){
      return {ok:true,...await request('modules/'+encodeURIComponent(m.moduleId)+'/records')};
    }else if(m.type==='modules' && m.action==='uninstall'){
      const r=await request('modules/'+encodeURIComponent(m.moduleId)+'?deleteData='+(m.deleteData?'1':'0'),null,null,'DELETE');
      dirty('life');return {ok:true,...r};
    }else if(m.type==='modules' && m.action==='createRecord'){
      return {ok:true,...await request('modules/'+encodeURIComponent(m.moduleId)+'/records',{values:m.values||{}})};
    }else if(m.type==='modules' && m.action==='updateRecord'){
      return {ok:true,...await request('modules/'+encodeURIComponent(m.moduleId)+'/records/'+encodeURIComponent(m.recordId),{values:m.values||{}},null,'PATCH')};
    }else if(m.type==='modelCenter' && ['listProviders','route'].includes(m.action)){
      return {ok:true,data:await request('ai/center/'+(m.action==='route'?'route':'providers'))};
    }else if(m.type==='openConnectionSettings'){
      await request('life/today');notice('已连接 · 私人访客空间');
      ['today','life','memory'].forEach(dirty);
    }else if(m.type==='openIdentity'){
      notice('当前使用这台 iPhone 专属的访客空间');
    }else if(m.type==='logout' || m.type==='clearLocalData'){
      session=null;
      try{localStorage.clear();sessionStorage.clear();}catch{}
      if(window.caches)caches.keys().then(keys=>keys.forEach(k=>caches.delete(k))).catch(()=>{});
      await request('session/clear',{}).catch(()=>{});
      notice('已清除这台 iPhone 的访客会话');
    }else if(m.type==='personalConfig' && m.action==='get'){
      return {ok:true,applied:null};
    }else{
      if(!['page','pageChanged','navigation','ready','uiReady','phoneCallSettings','phoneControl','audioDiag'].includes(m.type)
        && ['capabilityIntent','openModelSettings','pickAttachment','voiceSession','album','modules','studio','personalConfig'].includes(m.type))
        notice('该操作暂未接入 iPhone 版');
      return {ok:false,code:'NOT_IMPLEMENTED'};
    }
    return {ok:true};
  }
  window.LumivanceHost={
    async postMessage(raw){
      const m=JSON.parse(raw);
      let result;
      try{result=await handle(m);}catch{
        result={ok:false,code:'connection_failed'};
        if(m.type!=='queryProjection')notice('连接失败，请检查 Wi-Fi 和电脑服务');
      }
      if(m.replyId)this.onmessage?.({data:JSON.stringify({...result,replyId:m.replyId})});
    }
  };
  // User-entered records only. AI suggestions never invoke these routes.
  document.addEventListener('click',async e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const action=button.dataset.u02;
    if(button.dataset.go==='voice'){
      e.stopImmediatePropagation();
      window.goTo('assistant');
      return;
    }
    if(!['todo-add','todo-toggle','diary-new','uiplan-action'].includes(action))return;
    e.stopImmediatePropagation();
    if(action==='uiplan-action'){notice('此版本仅展示建议，请在生活页手动确认添加');return;}
    button.disabled=true;
    try{
      if(action==='todo-add'){
        const title=prompt('新待办标题')?.trim();
        if(!title)return;
        await request('life/todos',{title});
      }else if(action==='diary-new'){
        const body=prompt('今天想记下什么？')?.trim();
        if(!body)return;
        await request('personal/diaries',{title:body.slice(0,24),body});
      }else{
        const id=button.closest('[data-todo-id]').dataset.todoId;
        await request('life/todos/'+id,{done:!button.classList.contains('on')},undefined,'PATCH');
      }
      dirty('today');dirty('memory');notice('已保存');
    }catch{notice('保存结果未确认，请刷新后检查');}
    finally{button.disabled=false;}
  },true);
  const viewport=window.visualViewport;
  function resize(){
    document.documentElement.style.setProperty('--visible-height',(viewport?.height||innerHeight)+'px');
    document.documentElement.style.setProperty('--viewport-offset',(viewport?.offsetTop||0)+'px');
  }
  viewport?.addEventListener('resize',resize);
  viewport?.addEventListener('scroll',resize);
  resize();
  document.addEventListener('focusin',e=>{
    if(e.target.matches?.('input,textarea,select'))
      setTimeout(()=>e.target.scrollIntoView({block:'nearest'}),300);
  });
  window.addEventListener('online',()=>['today','life','memory'].forEach(dirty));
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>notice('离线页未安装'));
})();