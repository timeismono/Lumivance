

const $=s=>document.querySelector(s), phone=$('#phone'), viewport=$('#viewport'), overlay=$('#overlay');
const icons={mail:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>',key:'<circle cx="8" cy="9" r="5"/><path d="m12 13 8 8m-3-3 3-3m-6 0 2-2"/>',phone:'<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18h2"/>',shield:'<path d="M12 3 21 7v6c0 5-9 8-9 8s-9-3-9-8V7z"/><path d="m8 12 3 3 5-6"/>',user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',cloud:'<path d="M7 18a5 5 0 1 1 0-10 6 6 0 0 1 11 1 4.5 4.5 0 1 1 0 9z"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',spark:'<path d="M12 2q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10z"/>',check:'<path d="m5 12 5 5L20 7"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',device:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/>',finger:'<path d="M3 12a9 9 0 0 1 18 0M6 13a6 6 0 0 1 12 0c0 4-1 6-2 8M9 14a3 3 0 0 1 6 0c0 4-1 6-3 8M6 16c0 2-1 3-2 4m8-6c0 3-1 5-2 7"/>'};
const icon=n=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[n]||icons.spark}</svg>`;
const pages=[['welcome','品牌欢迎'],['intro','首次引导'],['methods','身份选择'],['guest','访客体验'],['email','邮箱登录'],['code','验证码'],['recovery','账户恢复'],['authLoading','验证中'],['authSuccess','验证成功'],['authError','验证失败'],['upgrade','账户升级'],['identity','身份中心'],['devices','设备会话'],['security','账户安全'],['privacy','数据隐私'],['migrate','数据迁移'],['profileEdit','资料编辑'],['lock','本机解锁']];
let route='welcome', step=0, isGuest=true, biometric=false, sync=false, consent=false, raf=0, toastTimer=0, mode='light', pendingEmail='', challengeId='', resendLeft=0, resendTimer=0, authBusy=false, lastAuthMsg='', lastAuthOk=false, expiresInSec=600;
const topbar=(label,back='methods')=>`<div class="top"><button class="back" data-go="${back}" aria-label="返回">←</button><span class="kicker">${label}</span><span style="width:42px"></span></div>`;
const btn=(text,go,cls='primary')=>`<button class="${cls}" data-go="${go}">${text}</button>`;
const action=(text,act,cls='primary')=>`<button class="${cls}" data-act="${act}">${text}</button>`;
const legal=()=>`<div class="legal"><button data-act="terms"><a class="link" data-legal="terms" href="#">用户协议</a></button> · <button data-act="privacy"><a class="link" data-legal="privacy" href="#">隐私政策</a></button><br>凭证由本机安全存储，页面不接收令牌</div>`;
const method=(n,title,sub,go,off=false)=>`<button class="method" ${off?'disabled':`data-go="${go}"`}><span class="ico">${icon(n)}</span><span><strong>${title}</strong><small>${sub}</small></span><span class="arr">${off?'待接入':'›'}</span></button>`;
const row=(n,t,s,act,tail='›')=>`<button class="row" data-act="${act}">${icon(n)}<span class="detail"><strong>${t}</strong><small>${s}</small></span><span>${tail}</span></button>`;
const tile=(n,t,s,act)=>`<button class="tile" data-act="${act}"><span class="ico">${icon(n)}</span><strong>${t}</strong><small>${s}</small></button>`;
const introData=[['懂你的日常','从今天的安排，到一顿晚餐，Lumi 可以帮你理清生活。','spark'],['让生活成为自己的样子','用一句话创造私人功能，把日常灵感变成自己的工具。','user'],['你的数据，由你掌控','选择保留哪些记忆、是否同步、如何使用 AI。','shield']];
function art(n){return `<div class="orbit-art"><svg viewBox="0 0 240 240"><defs><linearGradient id="ring" x2="1" y2="1"><stop stop-color="#f1fff6"/><stop offset=".5" stop-color="#80cad4"/><stop offset="1" stop-color="#7fbe9a"/></linearGradient></defs><circle cx="120" cy="120" r="91" fill="none" stroke="#b4e5d322"/><ellipse cx="120" cy="120" rx="104" ry="55" transform="rotate(-28 120 120)" fill="none" stroke="url(#ring)" stroke-width="2"/><ellipse cx="120" cy="120" rx="104" ry="55" transform="rotate(36 120 120)" fill="none" stroke="#b9f6eb55"/><circle cx="120" cy="120" r="58" fill="#b1ded330" stroke="#d6fff47a"/><g transform="translate(88 88) scale(2.67)" fill="none" stroke="#e3fff3" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</g><circle cx="199" cy="70" r="4" fill="#e5fff2"/></svg></div>`}
function render(){cancelAnimationFrame(raf);overlay.innerHTML='';let html='', hero=route==='welcome'||route==='intro';
if(route==='welcome') html=`<div class="aurora"></div><div class="brandrow"><span class="wordmark gradient">Lumivance</span><span class="tag">LIVING LIGHT</span></div><div class="orbwrap"><div class="orbitline"></div><div class="orb"><canvas id="orb" width="460" height="460"></canvas></div></div><span class="eyebrow" style="color:#a9d9cc">A LIFE OF YOUR OWN</span><h2>生活有光，<br><span class="gradient">未来由你创造。</span></h2><p class="lead">一个理解你、陪伴你，并与你共同成长的 AI 生活空间。</p><div class="actions">${btn('开启我的生活 '+icon('arrow'),'intro')}${btn('已有账户 · 登录','methods','secondary')}<button class="link" style="color:#d3eee3" data-go="guest">暂不注册，直接体验</button></div>${legal()}`;
if(route==='intro'){let d=introData[step];html=`<div class="aurora"></div><div class="brandrow"><button class="back" data-act="introBack" aria-label="返回">←</button><button style="color:#d8eee5" data-go="methods">跳过</button></div><div class="steps">${introData.map((_,i)=>`<span class="${i<=step?'on':''}"></span>`).join('')}</div><div class="illustration">${art(d[2])}</div><div class="eyebrow" style="color:#a8d8cb">0${step+1} / 03</div><h2>${d[0]}</h2><p class="lead">${d[1]}</p><div class="actions">${action(step===2?'选择开始方式':'继续','introNext')}${btn('直接体验','guest','secondary')}</div>${legal()}`}
if(route==='methods')html=${topbar('YOUR SPACE','welcome')}<div class="mini-hero"><small>YOUR OWN SPACE</small><strong>你的生活空间</strong><small>从一个属于你的身份开始。</small><div class="arc"></div></div><h2 class="title">选择开始方式</h2><p class="sub">先体验，或建立可长期使用的账户。</p><div class="methods">${method('mail','使用邮箱继续','验证码登录 / 注册','email',false)}${method('key','通行密钥','需服务端及设备能力验证','',true)}${method('phone','手机号继续','短信认证尚待接入','',true)}</div><div class="actions" style="margin-top:22px">${btn('暂不注册，直接体验','guest','secondary')}<button class="link" data-go="recovery">无法访问账户？</button></div>${legal()}`;
if(route==='email')html=${topbar('EMAIL IDENTITY')}<div class="mini-hero lumi-energy"><small>01 / 02</small><strong>欢迎回来</strong><small>或创建你的第一个账户</small><div class="arc"></div></div><h2 class="title fade-in">使用邮箱继续</h2><p class="sub">输入邮箱后，我们将发送一次性验证码。登录与注册使用同一流程。</p><div class="field"><label for="email">邮箱地址</label><input id="email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" value="${pendingEmail.replace(/"/g,'&quot;')}"></div><label class="checkrow"><input id="consent" type="checkbox" ${consent?'checked':''}>我已阅读并同意<a class="link" data-legal="terms" href="#">用户协议</a>及<a class="link" data-legal="privacy" href="#">隐私政策</a></label><div class="error" id="error" aria-live="polite"></div><div class="actions">${action(authBusy?'发送中…':'获取验证码','sendCode')}${btn('使用其他方式','methods','secondary')}</div>${legal()}`;
if(route==='code')html=${topbar('VERIFICATION','email')}<div class="mini-hero lumi-energy"><small>02 / 02</small><strong>确认是你</strong><small>安全验证 · 服务端校验</small><div class="arc"></div></div><h2 class="title fade-in">输入验证码</h2><p class="sub">验证码已发往 <strong>${pendingEmail||'你的邮箱'}</strong>，${Math.floor(expiresInSec/60)} 分钟内有效，仅可使用一次。</p><div class="codewrap"><div class="slots" id="slots">${Array.from({length:6},(_,i)=>`<span class="${i===0?'current':''}">·</span>`).join('')}</div><input id="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" aria-label="六位邮箱验证码"></div><div class="error" id="error" aria-live="polite"></div><button class="link ${resendLeft>0?'resend-cd':''}" data-act="resend" aria-disabled="${resendLeft>0}">${resendLeft>0?('重新发送 ('+resendLeft+'s)'):'重新发送验证码'}</button><div class="actions">${action(authBusy?'验证中…':'验证并继续','verify')}${btn('修改邮箱','email','secondary')}</div>${legal()}`;
if(route==='recovery')html=${topbar('ACCOUNT RECOVERY')}<h2 class="title fade-in">找回你的账户</h2><p class="sub">通过已绑定邮箱接收验证码完成恢复。不会枚举邮箱是否已注册。</p><div class="field"><label for="recovery">绑定邮箱</label><input id="recovery" value="${pendingEmail.replace(/"/g,'&quot;')}" type="email" autocomplete="email" placeholder="you@example.com"></div><label class="checkrow"><input id="consent" type="checkbox" ${consent?'checked':''}>我已阅读并同意<a class="link" data-legal="terms" href="#">用户协议</a></label><div class="error" id="error" aria-live="polite"></div><div class="actions">${action(authBusy?'发送中…':'发送恢复验证码','recover')}${btn('返回登录','methods','secondary')}</div>${legal()}`;
if(route==='guest')html=${topbar('GUEST SPACE','welcome')}<div class="mini-hero"><small>LOCAL FIRST</small><strong>先体验，不设门槛。</strong><small>由你决定是否建立账户</small><div class="arc"></div></div><h2 class="title">你的访客空间</h2><p class="sub">将向本机加密仓申请访客会话。访客可继续体验；升级正式账户后的数据迁移将在后续版本提供，不会自动覆盖或合并。</p><div class="tiles">${tile('spark','AI 助手','可用能力以实际权限为准','guestInfo')}${tile('lock','本地记录','无需立即注册','guestInfo')}${tile('user','私人模块','未来可选择迁移','guestInfo')}${tile('cloud','云端备份','需显式授权','guestInfo')}</div><div class="actions">${action('开始访客体验','guestEnter')}${btn('返回欢迎','welcome','secondary')}</div>${legal()}`;
if(route==='upgrade')html=${topbar('KEEP YOUR LIFE','identity')}<div class="stepper" id="migSteps"></div><div class="mini-hero lumi-energy"><small>GUEST → ACCOUNT</small><strong>把生活留在身边</strong><small>登录不会默认覆盖或合并</small><div class="arc"></div></div><div id="migBody"></div><div class="error" id="error" aria-live="polite"></div><div class="actions" id="migActions"></div>${legal()}`;
if(route==='identity')html=${topbar('IDENTITY CENTER','welcome')}<h2 class="title fade-in">我的身份</h2><p class="sub">安全、私密，由你掌控。</p><div class="glass-panel mini-hero lumi-energy"><small id="idKind">LOADING</small><strong id="idName">…</strong><small id="idSub">正在读取账户资料</small><div class="arc"></div></div><div class="bento">${tile('shield','账户安全','认证 · 事件 · 退出','goSecurity')}${tile('device','登录会话','查看与撤销','goDevices')}${tile('cloud','备份与同步','尚未实现','syncInfo')}${tile('lock','数据与隐私','导出 · 迁移','goPrivacy')}</div><div class="section">本机保护</div><div class="group">${row('finger','设备生物解锁','仅本机保护，非服务端登录','bioLocal',`<span class="switch" id="bioSw" aria-hidden="true"></span>`)}</div><div class="actions" id="idActions"></div>${legal()}`;
if(route==='security')html=${topbar('ACCOUNT SECURITY','identity')}<h2 class="title">账户安全</h2><p class="sub">认证方式、最近事件与敏感操作。</p><div class="glass-panel"><small>当前认证</small><strong id="secMethods">…</strong><small id="secEmail">…</small></div><div class="section">最近安全事件</div><div class="group" id="secEvents"></div><div class="actions">${btn('账户恢复','recovery','secondary')}${action('退出登录','logout','secondary')}${btn('返回','identity','secondary')}</div>${legal()}`;
if(route==='privacy')html=${topbar('DATA & PRIVACY','identity')}<h2 class="title">数据与隐私</h2><p class="sub">未实现能力会明确标注。</p><div class="tiles">${tile('cloud','云同步','未实现','syncInfo')}${tile('spark','访客数据迁移','可选 · 需确认','goMigrate')}${tile('lock','本机数据','退出不删除','guestInfo')}${tile('shield','账户删除','需确认 · 慎用','deleteAccount')}</div><div class="actions">${btn('返回','identity','secondary')}</div>${legal()}`;
if(route==='profileEdit')html=${topbar('PROFILE','identity')}<h2 class="title">编辑资料</h2><div class="field"><label for="nick">昵称</label><input id="nick" maxlength="64" placeholder="怎么称呼你"></div><div class="field"><label for="emoji">头像符号</label><input id="emoji" maxlength="8" placeholder="🌿"></div><div class="error" id="error"></div><div class="actions">${action('保存','saveProfile')}${btn('取消','identity','secondary')}</div>${legal()}`;
if(route==='migrate')html=${topbar('MIGRATION','privacy')}<div class="stepper" id="migSteps"></div><div id="migBody"></div><div class="error" id="error"></div><div class="actions" id="migActions"></div>${legal()}`;
if(route==='authLoading')html=${topbar('AUTHENTICATING','code')}<div class="auth-status fade-in"><div class="mark" aria-hidden="true"><div class="spring"></div></div><h2 class="title">正在验证身份</h2><p class="sub">${lastAuthMsg||'请稍候，凭证仅保存在本机安全存储。'}</p></div>${legal()}`;
if(route==='authSuccess')html=${topbar('SUCCESS','welcome')}<div class="auth-status fade-in"><div class="mark" aria-hidden="true"><svg class="checksvg" viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg></div><h2 class="title">验证成功</h2><p class="sub">${lastAuthMsg||'即将进入你的生活空间'}</p></div>${legal()}`;
if(route==='authError')html=${topbar('TRY AGAIN','code')}<div class="auth-status fade-in"><div class="mark err" aria-hidden="true"><svg class="checksvg" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></div><h2 class="title">验证未通过</h2><p class="sub">${lastAuthMsg||'请重试或重新获取验证码'}</p><div class="actions">${action('返回验证码','backCode')}${btn('修改邮箱','email','secondary')}</div></div>${legal()}`;
if(route==='lock')html=`${topbar('LOCAL UNLOCK')}<div class="auth-status fade-in"><div class="mark" aria-hidden="true"><div class="spring"></div></div><h2 class="title">本机安全锁定</h2><p class="sub">应用已锁定。生物识别仅保护本机入口，不会完成服务端登录，也不能绕过已撤销的会话。</p><div class="actions">${action('使用生物识别解锁','unlockLocal')}${btn('查看身份说明','methods','secondary')}</div></div>${legal()}`;
if(route==='devices')html=${topbar('DEVICES & SESSIONS','identity')}<h2 class="title fade-in">设备与会话</h2><p class="sub">以下为登录会话，不等于已验证的物理设备身份。</p><div class="section">当前会话</div><div class="group" id="sessCurrent"></div><div class="section">其他会话</div><div class="group" id="sessOthers"></div><div class="actions">${action('撤销其他全部会话','revokeOthers','secondary')}${btn('返回身份中心','identity','secondary')}</div>${legal()}`;
viewport.innerHTML=`<section class="view ${hero?'hero':''}">${html}</section>`;viewport.scrollTop=0;if($('#routes')) $('#routes').innerHTML='';if($('#orb'))drawOrb();if($('#otp')){$('#otp').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);[...$('#slots').children].forEach((s,i)=>{s.textContent=e.target.value[i]||'·';s.classList.toggle('current',i===e.target.value.length)});$('#error').textContent=''});$('#otp').focus();} if($('#consent')){$('#consent').onchange=()=>{consent=$('#consent').checked};}}hydrateIdentity();
function go(p){if(!pages.some(a=>a[0]===p))return;route=p;if(p==='intro')step=0;render()}
function toast(t){clearTimeout(toastTimer);overlay.innerHTML=`<div class="toast" role="status">${t}</div>`;toastTimer=setTimeout(()=>overlay.innerHTML='',2800)}
function dialog(title,body,confirm='知道了',act='dismiss'){clearTimeout(toastTimer);overlay.innerHTML=`<div class="dialog"><article role="dialog" aria-modal="true" aria-label="${title}"><h3>${title}</h3><p>${body}</p><div class="actions">${action(confirm,act)}${action('关闭','dismiss','secondary')}</div></article></div>`;overlay.querySelector('button').focus()}
function err(t){$('#error').textContent=t}
function act(a){switch(a){case 'introNext':if(step<2){step++;render()}else go('methods');break;case 'introBack':if(step>0){step--;render()}else go('welcome');break;case 'sendCode':doSendOtp('login');break;case 'verify':doVerifyOtp();break;case 'resend':if(resendLeft>0){toast('请等待倒计时结束后再试（服务端同时限流）');break;}doSendOtp('login',true);break;case 'recover':doSendOtp('recovery');break;case 'backCode':go('code');break;case 'goSecurity':go('security');break;case 'goDevices':go('devices');break;case 'goPrivacy':go('privacy');break;case 'goMigrate':migStep=0;go('migrate');break;case 'bioLocal':toggleLocalLock();break;case 'unlockLocal':requestBiometric(true);break;case 'revokeOthers':doRevokeOthers();break;case 'saveProfile':doSaveProfile();break;case 'deleteAccount':dialog('删除账户？','本轮仅入口说明；正式删除需二次认证与确认短语。','知道了','dismiss');break;case 'migNext':migNext();break;case 'migBack':migBack();break;case 'guestEnter':requestGuestEntry();break;case 'migration':toast('账户升级属于 I03，本轮未开放');break;case 'migrationGo':toast('账户升级属于 I03，本轮未开放');break;case 'bio':biometric=!biometric;render();toast('已更改演示设置，未调用生物识别');break;case 'sync':if(!sync)dialog('开启同步？','此处只演示授权确认，不会上传或访问云端。','确认演示','syncOn');else{sync=false;render()}break;case 'syncOn':sync=true;render();toast('演示同步已开启');break;case 'devices':go('devices');break;case 'revoke':dialog('撤销示例设备会话？','这是演示操作，不会影响任何真实设备。','确认演示撤销','revokeDone');break;case 'revokeDone':overlay.innerHTML='';toast('撤销演示完成，未修改实际会话');break;case 'logout':dialog('退出演示账户？','不会删除任何真实数据。','退出演示','logoutDone');break;case 'logoutDone':requestLogout();break;case 'revokeOthersGo':postHost({type:'revokeOtherSessions'},function(r){overlay.innerHTML='';toast((r&&r.ok)?'已撤销其他会话':((r&&r.message)||'失败'));if(route==='lock')html=`<div class="auth-status fade-in"><div class="mark" aria-hidden="true"><div class="spring"></div></div><h2 class="title">本机安全锁定</h2><p class="sub">应用已锁定。生物识别仅保护本机入口，不会完成服务端登录，也不能绕过已撤销的会话。</p><div class="actions">${action('使用生物识别解锁','unlockLocal')}${btn('查看身份说明','methods','secondary')}</div></div>${legal()};
if(route==='devices')loadSessions();});break;case 'privacy':dialog('隐私说明（原型）','本页面不连接网络、不读取麦克风或设备信息，不保存输入。正式政策必须依据实际业务与合规审查编写。');break;case 'terms':dialog('<a class="link" data-legal="terms" href="#">用户协议</a>（原型）','此为 UI 设计演示，不提供真实账户服务。正式条款需审核后发布。');break;case 'security':dialog('安全验证','正式版应提供可用认证方式、账户恢复和会话撤销；本原型不调用实际认证服务。');break;case 'syncInfo':dialog('备份与同步','正式账户可在明确授权后使用实际支持的备份功能。');break;case 'current':toast('当前设备为示例');break;case 'guestInfo':toast('访客功能以正式工程实际权限为准');break;case 'dismiss':overlay.innerHTML='';break;}}
document.addEventListener('click',e=>{let b=e.target.closest('[data-go],[data-act],[data-theme]');if(!b||b.disabled)return;if(b.dataset.go)go(b.dataset.go);if(b.dataset.act)act(b.dataset.act);if(b.dataset.theme){mode=b.dataset.theme;phone.classList.remove('dark','hc');if(mode!=='light')phone.classList.add(mode);document.querySelectorAll('[data-theme]').forEach(x=>x.classList.toggle('on',x===b));if($('#orb')){cancelAnimationFrame(raf);drawOrb()}}});if($('#reduce')){$('#reduce').onclick=()=>{phone.classList.toggle('reduce');$('#reduce').classList.toggle('on');cancelAnimationFrame(raf);if($('#orb'))drawOrb()}};if($('#large')){$('#large').onclick=()=>{phone.classList.toggle('large');$('#large').classList.toggle('on')}};
function drawOrb(){let c=$('#orb');if(!c)return;let ctx=c.getContext('2d'), motion=!phone.classList.contains('reduce')&&mode!=='hc'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;function frame(ms){if(!c.isConnected)return;let t=motion?ms/2500:0;ctx.clearRect(0,0,460,460);let g=ctx.createLinearGradient(35,120,425,310);g.addColorStop(0,'#74a9d700');g.addColorStop(.17,'#80d9ed');g.addColorStop(.40,'#d6fff2');g.addColorStop(.58,'#fff4c8');g.addColorStop(.78,'#71c9b8');g.addColorStop(1,'#69b6d400');for(let i=0;i<29;i++){ctx.beginPath();for(let x=0;x<=460;x+=4){let u=x/460,env=Math.sin(Math.PI*u),y=230+Math.sin(u*6.3+t*.8)*48*env+Math.sin(u*8.8-t+i*.12)*21*env+(i-14)*3.4*env; x===0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.strokeStyle=g;ctx.globalAlpha=.25+(1-Math.abs(i-14)/15)*.38;ctx.lineWidth=i===14?5:2.1;ctx.shadowColor='#b9f7ed';ctx.shadowBlur=i===14?16:4;ctx.stroke()}ctx.globalAlpha=1;ctx.shadowBlur=0;if(motion&&!document.hidden)raf=requestAnimationFrame(frame)}frame(0)}document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(raf);if(!document.hidden&&$('#orb'))drawOrb()});render();


function postHost(payload, cb){
  var h=window.LumivanceIdentityHost;
  if(!h||typeof h.postMessage!=='function'){ if(cb) cb({type:'error',code:'host_unavailable'}); return; }
  try{
    var ret=h.postMessage(JSON.stringify(payload));
    if(ret&&typeof ret.then==='function'){
      ret.then(function(raw){ var p=raw; try{p=typeof raw==='string'?JSON.parse(raw):raw;}catch(e){} if(cb) cb(p); })
       .catch(function(){ if(cb) cb({type:'error',code:'post_failed'}); });
    } else if(cb) cb({type:'ack'});
  }catch(e){ if(cb) cb({type:'error',code:'post_exception'}); }
}


let profileCache=null, migStep=0, migJobId='', migCats=[], migPolicy='keep_both', migSource='', migDisposition='retain';
function hydrateIdentity(){
  if(route==='lock'){ /* gated */ }
  if(route==='identity'){ loadProfile(); syncBioSwitch(); }
  if(route==='lock')html=`<div class="auth-status fade-in"><div class="mark" aria-hidden="true"><div class="spring"></div></div><h2 class="title">本机安全锁定</h2><p class="sub">应用已锁定。生物识别仅保护本机入口，不会完成服务端登录，也不能绕过已撤销的会话。</p><div class="actions">${action('使用生物识别解锁','unlockLocal')}${btn('查看身份说明','methods','secondary')}</div></div>${legal()};
if(route==='devices') loadSessions();
  if(route==='security') loadSecurity();
  if(route==='profileEdit'){ if(profileCache){ if($('#nick')) $('#nick').value=profileCache.displayName||''; if($('#emoji')) $('#emoji').value=profileCache.avatarEmoji||''; } else loadProfile(true); }
  if(route==='upgrade'||route==='migrate') renderMig();
}
function syncBioSwitch(){ postHost({type:'identityState'}, function(st){ var sw=document.getElementById('bioSw'); if(sw){ var on=st&&(st.localLock==='REQUIRED'||st.localLock==='UNLOCKED'); sw.classList.toggle('on',!!on); } }); }
function loadProfile(edit){
  postHost({type:'getProfile'}, function(res){
    if(!(res&&res.ok)){ toast((res&&res.message)||'无法读取资料'); return; }
    profileCache=res; isGuest=res.kind==='guest';
    if(edit){ go('profileEdit'); return; }
    if($('#idKind')){
      $('#idKind').textContent=res.kind==='guest'?'GUEST SPACE':'REGISTERED ACCOUNT';
      $('#idName').textContent=(res.avatarEmoji?res.avatarEmoji+' ':'')+(res.displayName|| (res.kind==='guest'?'访客用户':'Lumivance 用户'));
      $('#idSub').textContent=res.email?(res.email.address+(res.email.verified?' · 已验证':' · 未验证')):(res.kind==='guest'?'尚未绑定邮箱':'无邮箱凭证');
    }
    var acts=$('#idActions');
    if(acts){
      acts.innerHTML = res.kind==='guest'
        ? '<button class="primary" data-act="goMigrate">建立正式账户 / 迁移</button><button class="secondary" data-go="profileEdit">编辑资料</button>'
        : '<button class="primary" data-go="profileEdit">编辑资料</button><button class="secondary" data-act="logout">退出登录</button>';
    }
  });
}
function doSaveProfile(){
  postHost({type:'updateProfile', displayName:(($('#nick')&&$('#nick').value)||'').trim(), avatarEmoji:(($('#emoji')&&$('#emoji').value)||'').trim()}, function(res){
    if(res&&res.ok){ toast('资料已保存'); profileCache=res; go('identity'); } else toast((res&&res.message)||'保存失败');
  });
}
function loadSessions(){
  postHost({type:'listSessions'}, function(res){
    if(!(res&&res.ok)){ toast((res&&res.message)||'无法加载会话'); return; }
    var cur=(res.items||[]).find(function(x){return x.isCurrent;});
    var others=(res.items||[]).filter(function(x){return !x.isCurrent;});
    if($('#sessCurrent')) $('#sessCurrent').innerHTML = cur ? ('<div class="row">'+icon('device')+'<span class="detail"><strong>'+(cur.clientLabel||'当前客户端')+'</strong><small>当前 · '+(cur.userAgentSummary||'')+'</small></span><span>本机</span></div>') : '<div class="row"><span class="detail"><strong>无当前会话</strong></span></div>';
    if($('#sessOthers')){
      $('#sessOthers').innerHTML = others.length ? others.map(function(s){ return '<button class="row" data-sid="'+s.id+'">'+icon('device')+'<span class="detail"><strong>'+(s.clientLabel||'其他客户端')+'</strong><small>'+(s.active?'有效':'已失效')+'</small></span><span>撤销</span></button>'; }).join('') : '<div class="row"><span class="detail"><strong>没有其他会话</strong></span></div>';
      $('#sessOthers').onclick=function(e){ var b=e.target.closest('[data-sid]'); if(!b) return; postHost({type:'revokeSession', sessionId:b.getAttribute('data-sid')}, function(r){ toast(r&&r.ok?'已撤销':((r&&r.message)||'失败')); loadSessions(); }); };
    }
  });
}
function doRevokeOthers(){ dialog('撤销其他全部会话？','当前会话保留；其他客户端需重新认证。','确认撤销','revokeOthersGo'); }
function loadSecurity(){
  postHost({type:'getProfile'}, function(p){ if(p&&p.ok){ profileCache=p; if($('#secMethods')) $('#secMethods').textContent=(p.authMethods||[]).join(' · ')||'访客会话'; if($('#secEmail')) $('#secEmail').textContent=p.email?p.email.address:'未绑定邮箱'; }});
  postHost({type:'securityEvents'}, function(res){ if(!(res&&res.ok)) return; var el=$('#secEvents'); if(!el) return; var items=res.items||[]; el.innerHTML=items.length?items.slice(0,12).map(function(e){return '<div class="row">'+icon('shield')+'<span class="detail"><strong>'+e.eventType+'</strong><small>'+(e.createdAt||'').slice(0,19)+'</small></span></div>';}).join(''):'<div class="row"><span class="detail"><strong>暂无事件</strong></span></div>'; });
}
function requestBiometric(enterAfter){ postHost({type:'biometricUnlock'}, function(res){ toast((res&&res.message)||'完成'); if(res&&res.ok){ var sw=document.getElementById('bioSw'); if(sw) sw.classList.add('on'); if(enterAfter){ go('identity'); } } }); }
function toggleLocalLock(){ var sw=document.getElementById('bioSw'); var wantOn=!(sw&&sw.classList.contains('on')); postHost({type:'biometricStatus'}, function(st){ if(wantOn&&!(st&&st.available)){ toast((st&&st.message)||'本机不支持生物识别'); return; } if(wantOn){ postHost({type:'biometricUnlock'}, function(res){ if(!(res&&res.ok)){ toast((res&&res.message)||'解锁失败，未开启'); return; } postHost({type:'setLocalLock',enabled:true}, function(r){ if(r&&r.ok){ var s=document.getElementById('bioSw'); if(s) s.classList.add('on'); toast('已开启本机锁定（非服务端认证）'); } }); }); } else { postHost({type:'setLocalLock',enabled:false}, function(r){ if(r&&r.ok){ var s=document.getElementById('bioSw'); if(s) s.classList.remove('on'); toast('已关闭本机锁定'); } }); } }); }
function renderMig(){
  var steps=['确认','扫描','范围','冲突','确认','执行','完成'];
  if($('#migSteps')) $('#migSteps').innerHTML=steps.map(function(s,i){return '<span class="'+(i<migStep?'done':i===migStep?'on':'')+'">'+(i+1)+'</span>';}).join('');
  var body=$('#migBody'), acts=$('#migActions'); if(!body||!acts) return;
  if(migStep===0){
    body.innerHTML='<p class="sub">目标为已登录正式账户；源为先前访客空间。登录本身不迁移。</p><div class="glass-panel"><small>源访客空间</small><strong id="migSrc">检测中…</strong></div>';
    acts.innerHTML='<button class="primary" data-act="migNext">继续</button><button class="secondary" data-go="identity">取消</button>';
    postHost({type:'authStatus'}, function(st){ migSource=(st&&st.previousGuestSpaceId)||''; if($('#migSrc')) $('#migSrc').textContent=migSource||'未找到可迁移访客空间'; });
  } else if(migStep===1){
    body.innerHTML='<p class="sub">扫描中…</p>'; acts.innerHTML='';
    postHost({type:'migrationScan', spaceId:migSource||undefined}, function(res){
      if(!(res&&res.scan)){ body.innerHTML='<p class="sub">扫描失败</p>'; acts.innerHTML='<button class="secondary" data-act="migBack">上一步</button>'; return; }
      var cats=res.scan.categories||{};
      body.innerHTML='<p class="sub">扫描结果</p>'+Object.keys(cats).map(function(k){var c=cats[k]; return '<div class="mig-item"><strong>'+k+'</strong><small> '+(c.itemEstimate||0)+'</small></div>';}).join('');
      acts.innerHTML='<button class="primary" data-act="migNext">选择范围</button><button class="secondary" data-act="migBack">上一步</button>';
    });
  } else if(migStep===2){
    if(!migCats.length) migCats=['life','personal','home','experience'];
    var all=['life','personal','sensitive','memory','modules','home','experience','agent','studio'];
    body.innerHTML='<p class="sub">勾选迁移类别</p>'+all.map(function(k){return '<label class="mig-item"><input type="checkbox" data-cat="'+k+'" '+(migCats.indexOf(k)>=0?'checked':'')+'><span><strong>'+k+'</strong></span></label>';}).join('');
    acts.innerHTML='<button class="primary" data-act="migNext">冲突策略</button><button class="secondary" data-act="migBack">上一步</button>';
    body.onchange=function(){ migCats=[].map.call(body.querySelectorAll('[data-cat]:checked'),function(x){return x.getAttribute('data-cat');}); };
  } else if(migStep===3){
    body.innerHTML=['keep_both','skip','keep_target','replace_target'].map(function(p){return '<label class="mig-item"><input type="radio" name="pol" value="'+p+'" '+(migPolicy===p?'checked':'')+'><span><strong>'+p+'</strong></span></label>';}).join('');
    acts.innerHTML='<button class="primary" data-act="migNext">生成预览</button><button class="secondary" data-act="migBack">上一步</button>';
    body.onchange=function(e){ if(e.target.name==='pol') migPolicy=e.target.value; };
  } else if(migStep===4){
    body.innerHTML='<p class="sub">创建预览…</p>'; acts.innerHTML='';
    postHost({type:'migrationPreview', sourceSpaceId:migSource, categories:migCats, idempotencyKey:'ui:'+migSource+':'+migCats.join(',')}, function(res){
      if(!(res&&res.jobId)){ body.innerHTML='<p class="sub">'+(res&&res.message||'预览失败')+'</p>'; acts.innerHTML='<button class="secondary" data-act="migBack">上一步</button>'; return; }
      migJobId=res.jobId;
      body.innerHTML='<div class="glass-panel"><strong>预览就绪</strong><small>'+migJobId+'</small></div><label class="mig-item"><input type="radio" name="disp" value="retain" checked><span><strong>保留源空间</strong></span></label><label class="mig-item"><input type="radio" name="disp" value="wipe_after_success"><span><strong>成功后清除源</strong></span></label>';
      body.onchange=function(e){ if(e.target.name==='disp') migDisposition=e.target.value; };
      acts.innerHTML='<button class="primary" data-act="migNext">确认执行</button><button class="secondary" data-act="migBack">上一步</button>';
    });
  } else if(migStep===5){
    body.innerHTML='<div class="auth-status"><div class="mark"><div class="spring"></div></div><h2 class="title">执行迁移</h2></div>'; acts.innerHTML='';
    var payload={type:'migrationExecute', jobId:migJobId, categories:migCats, conflictPolicy:migPolicy, sourceDisposition:migDisposition};
    if(migDisposition==='wipe_after_success') payload.confirmPhrase='WIPE_SOURCE_AFTER_MIGRATION';
    postHost(payload, function(res){ if(res&&(res.ok||res.status==='completed')){ migStep=6; renderMig(); toast('迁移完成'); } else { body.innerHTML='<p class="sub">'+(res&&res.message||'失败')+'</p>'; acts.innerHTML='<button class="secondary" data-act="migBack">返回</button>'; } });
  } else {
    body.innerHTML='<div class="auth-status fade-in"><div class="mark"><svg class="checksvg" viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg></div><h2 class="title">迁移完成</h2><p class="sub">源策略：'+migDisposition+'</p></div>';
    acts.innerHTML='<button class="primary" data-go="identity">返回身份中心</button>';
  }
}
function migNext(){ if(migStep===0 && !migSource){ if($('#error')) err('没有可迁移的访客空间'); else toast('没有可迁移的访客空间'); return;} if(migStep<6){ migStep++; renderMig(); } }
function migBack(){ if(migStep>0){ migStep--; renderMig(); } }
function startResendCountdown(sec){
  clearInterval(resendTimer); resendLeft=Math.max(0, sec|0); render();
  if(resendLeft<=0) return;
  resendTimer=setInterval(function(){ resendLeft--; if(resendLeft<=0){clearInterval(resendTimer);resendLeft=0;} if(route==='code') render(); },1000);
}
function doSendOtp(purpose, isResend){
  if(authBusy) return;
  var emailEl = purpose==='recovery' ? $('#recovery') : $('#email');
  if(purpose!=='recovery' && route==='code'){ emailEl=null; }
  var email = (emailEl && emailEl.value || pendingEmail || '').trim();
  var cEl = $('#consent'); if(cEl) consent=!!cEl.checked;
  if(!email || email.indexOf('@')<1){ if($('#error')) err('请输入有效邮箱地址'); else toast('请输入有效邮箱地址'); return; }
  if(!isResend && !consent){ if($('#error')) err('请先阅读并同意用户协议'); else toast('请先阅读并同意用户协议'); return; }
  authBusy=true; pendingEmail=email; lastAuthMsg='正在发送验证码…'; go('authLoading');
  postHost({type:'emailOtpRequest', email:email, purpose: purpose==='recovery'?'recovery':'login'}, function(res){
    authBusy=false;
    if(res && res.ok && res.challengeId){
      challengeId=res.challengeId; expiresInSec=res.expiresInSec||600;
      startResendCountdown(res.resendAfterSec||60);
      lastAuthMsg=res.message||'验证码已发送'; go('code'); toast(lastAuthMsg);
    } else {
      lastAuthMsg=(res&&res.message)||'发送失败，请稍后重试'; lastAuthOk=false; go('authError');
      setTimeout(function(){ if(purpose==='recovery') go('recovery'); else go('email'); toast(lastAuthMsg); }, 900);
    }
  });
}
function doVerifyOtp(){
  if(authBusy) return;
  var code=(($('#otp')&&$('#otp').value)||'').replace(/\D/g,'');
  if(!challengeId){ err('请先获取验证码'); return; }
  if(code.length!==6){ err('请输入 6 位验证码'); return; }
  var cEl=$('#consent'); if(cEl) consent=!!cEl.checked;
  authBusy=true; lastAuthMsg='正在校验验证码…'; go('authLoading');
  postHost({type:'emailOtpVerify', challengeId:challengeId, code:code, consentAccepted:!!consent}, function(res){
    authBusy=false;
    if(res && res.ok){
      isGuest=false; lastAuthOk=true; lastAuthMsg=res.message||'登录成功';
      if(res.notice && res.notice!==null) lastAuthMsg += ' · ' + res.notice;
      go('authSuccess'); toast(lastAuthMsg);
    } else {
      lastAuthOk=false; lastAuthMsg=(res&&res.message)||'验证失败'; go('authError');
    }
  });
}
function requestLogout(){
  postHost({type:'logout'}, function(res){
    isGuest=true; challengeId=''; pendingEmail='';
    toast((res&&res.message)||'已退出'); go('welcome');
  });
}
function requestGuestEntry(){
  toast('正在创建访客会话…');
  postHost({type:'guestEnter'}, function(res){
    if(res && res.type==='guestResult' && res.ok){
      toast(res.message||'访客会话已就绪');
    } else {
      var msg=(res&&res.message)||'访客会话创建失败；可继续本地体验';
      toast(msg);
      // Still allow entering app in offline/local mode when host says so
      if(res && res.allowLocal){ /* host will navigate */ }
    }
  });
}
function openLegal(kind){
  postHost({type:'openLegal', kind: kind||'privacy'});
}
// Patch legal() links if present: attach after render via delegation
document.addEventListener('click', function(e){
  var a=e.target.closest('[data-legal]');
  if(!a) return;
  e.preventDefault();
  openLegal(a.getAttribute('data-legal'));
}, true);
// Notify host of page changes
var _go=go;
go=function(p){ _go(p); postHost({type:'pageChanged', page:p}); };
postHost({type:'ready', page:route});
// Apply theme/motion from host query if provided
(function(){
  try{
    var q=new URLSearchParams(location.search);
    if(q.get('theme')==='dark'){ mode='dark'; phone.classList.add('dark'); }
    if(q.get('theme')==='hc'){ mode='hc'; phone.classList.add('hc'); }
    if(q.get('reduce')==='1'){ phone.classList.add('reduce'); }
    if(q.get('large')==='1'){ phone.classList.add('large'); }
    if(q.get('route')){ go(q.get('route')); }
  }catch(e){}
})();
window.__identityGo=go;
window.__identitySetMotion=function(reduce){ phone.classList.toggle('reduce', !!reduce); cancelAnimationFrame(raf); if($('#orb')) drawOrb(); };


