# -*- coding: utf-8 -*-
from pathlib import Path

p = Path(r"D:\Lumivance\android\app\src\main\assets\identity\index.html")
t = p.read_text(encoding="utf-8")

def must_replace(src: str, old: str, new: str, label: str) -> str:
    if old not in src:
        raise SystemExit(f"missing: {label}")
    return src.replace(old, new, 1)

t = must_replace(
    t,
    "const pages=[['welcome','品牌欢迎'],['intro','首次引导'],['methods','身份选择'],['guest','访客体验']];",
    "const pages=[['welcome','品牌欢迎'],['intro','首次引导'],['methods','身份选择'],['guest','访客体验'],['email','邮箱登录'],['code','验证码'],['recovery','账户恢复'],['authLoading','验证中'],['authSuccess','验证成功'],['authError','验证失败'],['upgrade','账户升级'],['identity','身份中心'],['devices','设备会话']];",
    "pages",
)

t = must_replace(
    t,
    "let route='welcome', step=0, isGuest=true, biometric=false, sync=false, consent=false, raf=0, toastTimer=0, mode='light';",
    "let route='welcome', step=0, isGuest=true, biometric=false, sync=false, consent=false, raf=0, toastTimer=0, mode='light', pendingEmail='', challengeId='', resendLeft=0, resendTimer=0, authBusy=false, lastAuthMsg='', lastAuthOk=false, expiresInSec=600;",
    "state",
)

t = must_replace(
    t,
    "const legal=()=>`<div class=\"legal\"><button data-act=\"terms\"><a class=\"link\" data-legal=\"terms\" href=\"#\">用户协议</a></button> · <button data-act=\"privacy\"><a class=\"link\" data-legal=\"privacy\" href=\"#\">隐私政策</a></button><br>本页面为设计预览</div>`;",
    "const legal=()=>`<div class=\"legal\"><button data-act=\"terms\"><a class=\"link\" data-legal=\"terms\" href=\"#\">用户协议</a></button> · <button data-act=\"privacy\"><a class=\"link\" data-legal=\"privacy\" href=\"#\">隐私政策</a></button><br>凭证由本机安全存储，页面不接收令牌</div>`;",
    "legal",
)

t = must_replace(
    t,
    "if(route==='methods')html=`${topbar('YOUR SPACE','welcome')}<div class=\"mini-hero\"><small>YOUR OWN SPACE</small><strong>你的生活空间</strong><small>从一个属于你的身份开始。</small><div class=\"arc\"></div></div><h2 class=\"title\">选择开始方式</h2><p class=\"sub\">先体验，或建立可长期使用的账户。</p><div class=\"methods\">${method('mail','使用邮箱继续','正式 OTP 将在 I02 接入','',true)}${method('key','通行密钥','需服务端及设备能力验证','',true)}${method('phone','手机号继续','短信认证尚待接入','',true)}</div><div class=\"actions\" style=\"margin-top:22px\">${btn('暂不注册，直接体验','guest','secondary')}<button class=\"link\" data-go=\"recovery\">无法访问账户？</button></div>${legal()}`;",
    "if(route==='methods')html=`${topbar('YOUR SPACE','welcome')}<div class=\"mini-hero\"><small>YOUR OWN SPACE</small><strong>你的生活空间</strong><small>从一个属于你的身份开始。</small><div class=\"arc\"></div></div><h2 class=\"title\">选择开始方式</h2><p class=\"sub\">先体验，或建立可长期使用的账户。</p><div class=\"methods\">${method('mail','使用邮箱继续','验证码登录 / 注册','email',false)}${method('key','通行密钥','需服务端及设备能力验证','',true)}${method('phone','手机号继续','短信认证尚待接入','',true)}</div><div class=\"actions\" style=\"margin-top:22px\">${btn('暂不注册，直接体验','guest','secondary')}<button class=\"link\" data-go=\"recovery\">无法访问账户？</button></div>${legal()}`;",
    "methods",
)

t = must_replace(
    t,
    "if(route==='email')html=`${topbar('EMAIL IDENTITY')}<div class=\"mini-hero\"><small>01 / 02</small><strong>欢迎回来</strong><small>或创建你的第一个账户</small><div class=\"arc\"></div></div><h2 class=\"title\">使用邮箱继续</h2><p class=\"sub\">我们将通过邮箱验证码验证身份。此处仅演示，不会发送邮件。</p><div class=\"field\"><label for=\"email\">邮箱地址（仅示例）</label><input id=\"email\" type=\"email\" autocomplete=\"off\" placeholder=\"demo@example.com\" value=\"demo@example.com\"></div><label class=\"checkrow\"><input id=\"consent\" type=\"checkbox\" ${consent?'checked':''}>我已阅读并同意演示版<a class=\"link\" data-legal=\"terms\" href=\"#\">用户协议</a>及隐私说明</label><div class=\"error\" id=\"error\" aria-live=\"polite\"></div><div class=\"actions\">${action('获取演示验证码','sendCode')}${btn('使用其他方式','methods','secondary')}</div>${legal()}`;",
    "if(route==='email')html=`${topbar('EMAIL IDENTITY')}<div class=\"mini-hero lumi-energy\"><small>01 / 02</small><strong>欢迎回来</strong><small>或创建你的第一个账户</small><div class=\"arc\"></div></div><h2 class=\"title fade-in\">使用邮箱继续</h2><p class=\"sub\">输入邮箱后，我们将发送一次性验证码。登录与注册使用同一流程。</p><div class=\"field\"><label for=\"email\">邮箱地址</label><input id=\"email\" type=\"email\" autocomplete=\"email\" inputmode=\"email\" placeholder=\"you@example.com\" value=\"${pendingEmail.replace(/\"/g,'&quot;')}\"></div><label class=\"checkrow\"><input id=\"consent\" type=\"checkbox\" ${consent?'checked':''}>我已阅读并同意<a class=\"link\" data-legal=\"terms\" href=\"#\">用户协议</a>及<a class=\"link\" data-legal=\"privacy\" href=\"#\">隐私政策</a></label><div class=\"error\" id=\"error\" aria-live=\"polite\"></div><div class=\"actions\">${action(authBusy?'发送中…':'获取验证码','sendCode')}${btn('使用其他方式','methods','secondary')}</div>${legal()}`;",
    "email",
)

t = must_replace(
    t,
    "if(route==='code')html=`${topbar('VERIFICATION','email')}<div class=\"mini-hero\"><small>02 / 02</small><strong>确认是你</strong><small>安全验证 · 本地演示</small><div class=\"arc\"></div></div><h2 class=\"title\">输入验证码</h2><p class=\"sub\">演示邮箱已就绪。请使用固定测试码 ******，不会真正发送邮件。</p><div class=\"codewrap\"><div class=\"slots\" id=\"slots\">${Array.from({length:6},(_,i)=>`<span class=\"${i===0?'current':''}\">·</span>`).join('')}</div><input id=\"otp\" inputmode=\"numeric\" maxlength=\"6\" autocomplete=\"off\" aria-label=\"六位演示验证码\"></div><div class=\"error\" id=\"error\" aria-live=\"polite\"></div><button class=\"link\" data-act=\"resend\">重新获取演示验证码</button><div class=\"actions\">${action('验证并继续','verify')}${btn('修改邮箱','email','secondary')}</div>${legal()}`;",
    "if(route==='code')html=`${topbar('VERIFICATION','email')}<div class=\"mini-hero lumi-energy\"><small>02 / 02</small><strong>确认是你</strong><small>安全验证 · 服务端校验</small><div class=\"arc\"></div></div><h2 class=\"title fade-in\">输入验证码</h2><p class=\"sub\">验证码已发往 <strong>${pendingEmail||'你的邮箱'}</strong>，${Math.floor(expiresInSec/60)} 分钟内有效，仅可使用一次。</p><div class=\"codewrap\"><div class=\"slots\" id=\"slots\">${Array.from({length:6},(_,i)=>`<span class=\"${i===0?'current':''}\">·</span>`).join('')}</div><input id=\"otp\" inputmode=\"numeric\" maxlength=\"6\" autocomplete=\"one-time-code\" aria-label=\"六位邮箱验证码\"></div><div class=\"error\" id=\"error\" aria-live=\"polite\"></div><button class=\"link ${resendLeft>0?'resend-cd':''}\" data-act=\"resend\" aria-disabled=\"${resendLeft>0}\">${resendLeft>0?('重新发送 ('+resendLeft+'s)'):'重新发送验证码'}</button><div class=\"actions\">${action(authBusy?'验证中…':'验证并继续','verify')}${btn('修改邮箱','email','secondary')}</div>${legal()}`;",
    "code",
)

t = must_replace(
    t,
    "if(route==='recovery')html=`${topbar('ACCOUNT RECOVERY')}<h2 class=\"title\">找回你的账户</h2><p class=\"sub\">通过已经绑定的邮箱完成身份恢复。实际恢复策略需服务端支持。</p><div class=\"field\"><label for=\"recovery\">演示邮箱</label><input id=\"recovery\" value=\"demo@example.com\" type=\"email\" autocomplete=\"off\"></div><div class=\"error\" id=\"error\" aria-live=\"polite\"></div><div class=\"actions\">${action('继续演示恢复','recover')}${btn('返回登录','methods','secondary')}</div>${legal()}`;",
    "if(route==='recovery')html=`${topbar('ACCOUNT RECOVERY')}<h2 class=\"title fade-in\">找回你的账户</h2><p class=\"sub\">通过已绑定邮箱接收验证码完成恢复。不会枚举邮箱是否已注册。</p><div class=\"field\"><label for=\"recovery\">绑定邮箱</label><input id=\"recovery\" value=\"${pendingEmail.replace(/\"/g,'&quot;')}\" type=\"email\" autocomplete=\"email\" placeholder=\"you@example.com\"></div><label class=\"checkrow\"><input id=\"consent\" type=\"checkbox\" ${consent?'checked':''}>我已阅读并同意<a class=\"link\" data-legal=\"terms\" href=\"#\">用户协议</a></label><div class=\"error\" id=\"error\" aria-live=\"polite\"></div><div class=\"actions\">${action(authBusy?'发送中…':'发送恢复验证码','recover')}${btn('返回登录','methods','secondary')}</div>${legal()}`;",
    "recovery",
)

t = must_replace(
    t,
    "if(route==='guest')html=`${topbar('GUEST SPACE','welcome')}<div class=\"mini-hero\"><small>LOCAL FIRST</small><strong>先体验，不设门槛。</strong><small>由你决定是否建立账户</small><div class=\"arc\"></div></div><h2 class=\"title\">你的访客空间</h2><p class=\"sub\">将向本机安全存储申请访客会话。服务端当前为内存会话，重启后可能失效；不代表永久账户或跨设备恢复。</p><div class=\"tiles\">${tile('spark','AI 助手','可用能力以实际权限为准','guestInfo')}${tile('lock','本地记录','无需立即注册','guestInfo')}${tile('user','私人模块','未来可选择迁移','guestInfo')}${tile('cloud','云端备份','需显式授权','guestInfo')}</div><div class=\"actions\">${action('开始访客体验','guestEnter')}${btn('返回欢迎','welcome','secondary')}</div>${legal()}`;",
    "if(route==='guest')html=`${topbar('GUEST SPACE','welcome')}<div class=\"mini-hero\"><small>LOCAL FIRST</small><strong>先体验，不设门槛。</strong><small>由你决定是否建立账户</small><div class=\"arc\"></div></div><h2 class=\"title\">你的访客空间</h2><p class=\"sub\">将向本机加密仓申请访客会话。访客可继续体验；升级正式账户后的数据迁移将在后续版本提供，不会自动覆盖或合并。</p><div class=\"tiles\">${tile('spark','AI 助手','可用能力以实际权限为准','guestInfo')}${tile('lock','本地记录','无需立即注册','guestInfo')}${tile('user','私人模块','未来可选择迁移','guestInfo')}${tile('cloud','云端备份','需显式授权','guestInfo')}</div><div class=\"actions\">${action('开始访客体验','guestEnter')}${btn('返回欢迎','welcome','secondary')}</div>${legal()}`;",
    "guest",
)

if "route==='authLoading'" not in t:
    t = must_replace(
        t,
        "if(route==='devices')",
        "if(route==='authLoading')html=`${topbar('AUTHENTICATING','code')}<div class=\"auth-status fade-in\"><div class=\"mark\" aria-hidden=\"true\"><div class=\"spring\"></div></div><h2 class=\"title\">正在验证身份</h2><p class=\"sub\">${lastAuthMsg||'请稍候，凭证仅保存在本机安全存储。'}</p></div>${legal()}`;\n"
        "if(route==='authSuccess')html=`${topbar('SUCCESS','welcome')}<div class=\"auth-status fade-in\"><div class=\"mark\" aria-hidden=\"true\"><svg class=\"checksvg\" viewBox=\"0 0 24 24\"><path d=\"m5 12 5 5L20 7\"/></svg></div><h2 class=\"title\">验证成功</h2><p class=\"sub\">${lastAuthMsg||'即将进入你的生活空间'}</p></div>${legal()}`;\n"
        "if(route==='authError')html=`${topbar('TRY AGAIN','code')}<div class=\"auth-status fade-in\"><div class=\"mark err\" aria-hidden=\"true\"><svg class=\"checksvg\" viewBox=\"0 0 24 24\"><path d=\"M6 6l12 12M18 6 6 18\"/></svg></div><h2 class=\"title\">验证未通过</h2><p class=\"sub\">${lastAuthMsg||'请重试或重新获取验证码'}</p><div class=\"actions\">${action('返回验证码','backCode')}${btn('修改邮箱','email','secondary')}</div></div>${legal()}`;\n"
        "if(route==='devices')",
        "auth routes",
    )

t = must_replace(
    t,
    "if($('#otp')){$('#otp').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\\D/g,'').slice(0,6);[...$('#slots').children].forEach((s,i)=>{s.textContent=e.target.value[i]||'·';s.classList.toggle('current',i===e.target.value.length)});$('#error').textContent=''});}}",
    "if($('#otp')){$('#otp').addEventListener('input',e=>{e.target.value=e.target.value.replace(/\\D/g,'').slice(0,6);[...$('#slots').children].forEach((s,i)=>{s.textContent=e.target.value[i]||'·';s.classList.toggle('current',i===e.target.value.length)});$('#error').textContent=''});$('#otp').focus();} if($('#consent')){$('#consent').onchange=()=>{consent=$('#consent').checked};}}",
    "otp bind",
)

t = must_replace(
    t,
    "case 'sendCode':toast('邮箱 OTP 属于 I02，本轮未开放');break;case 'verify':toast('邮箱 OTP 属于 I02，本轮未开放');break;case 'resend':toast('邮箱 OTP 属于 I02，本轮未开放');break;case 'recover':toast('账户恢复属于 I02，本轮未开放');break;",
    "case 'sendCode':doSendOtp('login');break;case 'verify':doVerifyOtp();break;case 'resend':if(resendLeft>0){toast('请等待倒计时结束后再试（服务端同时限流）');break;}doSendOtp('login',true);break;case 'recover':doSendOtp('recovery');break;case 'backCode':go('code');break;",
    "act cases",
)

t = must_replace(
    t,
    "case 'logoutDone':isGuest=true;go('welcome');break;",
    "case 'logoutDone':requestLogout();break;",
    "logout",
)

helper = r'''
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
'''

if "function doSendOtp" not in t:
    t = must_replace(t, "function requestGuestEntry(){", helper + "function requestGuestEntry(){", "helpers")

p.write_text(t, encoding="utf-8")
checks = [
    "emailOtpRequest",
    "authLoading",
    "doSendOtp",
    "one-time-code",
    'data-go="email"',
    "验证码登录 / 注册",
]
print("patched", len(t))
for s in checks:
    print(s, s in t)
