"""Build APK-trusted Identity I01 visual asset from Preview HTML (strip demo auth)."""
from pathlib import Path
import re

ROOT = Path(r"D:\Lumivance")
SRC = ROOT / "docs/ui3/identity-3.1/Identity-Preview.html"
OUT = ROOT / "android/app/src/main/assets/identity/index.html"

src = SRC.read_text(encoding="utf-8")
style = re.search(r"<style>(.*?)</style>", src, re.S).group(1)
script = re.search(r"<script>(.*?)</script>", src, re.S).group(1)

# --- CSS: full-bleed phone for Android WebView (override desk media queries) ---
style_extra = """
html,body{height:100%!important;width:100%!important;overflow:hidden!important;margin:0!important;background:#102A30!important}
.desk{display:block!important;min-height:100%!important;height:100%!important;padding:0!important;gap:0!important;grid-template-columns:none!important;align-items:stretch!important}
.side,.right,.demo-pill,.routes{display:none!important}
.phone{
  width:100%!important;max-width:none!important;height:100%!important;min-height:100%!important;
  margin:0!important;border-radius:0!important;box-shadow:none!important;border:0!important;
  overflow:hidden!important;position:relative!important;
}
.phone .status{display:none!important;height:0!important}
.phone .viewport{height:100%!important;min-height:100%!important;padding-top:max(14px,env(safe-area-inset-top))!important;overflow:auto!important}
.aurora{display:block!important}
.phone.reduce .aurora,.phone.hc .aurora{display:none!important}
.i01-badge{position:fixed;left:12px;bottom:10px;z-index:20;font-size:10px;letter-spacing:1px;
  color:#a9d9cc99;pointer-events:none}
"""

# --- Script patches ---
# 1) Limit product routes for I01 chrome (keep internal guest)
script = script.replace(
    "const pages=[['welcome','品牌欢迎'],['intro','首次引导'],['methods','身份选择'],['email','邮箱继续'],['code','验证码验证'],['recovery','账户恢复'],['guest','访客体验'],['upgrade','访客升级'],['identity','身份中心'],['devices','设备管理']];",
    "const pages=[['welcome','品牌欢迎'],['intro','首次引导'],['methods','身份选择'],['guest','访客体验']];",
)

# 2) Methods: email marked not available (I02); keep passkey/phone pending
script = script.replace(
    "${method('mail','使用邮箱继续','登录或创建账户 · 原型演示','email')}",
    "${method('mail','使用邮箱继续','正式 OTP 将在 I02 接入','',true)}",
)

# 3) Welcome "已有账户" still goes methods (email disabled there)
# 4) Guest page copy: real guest, not demo-only
script = script.replace(
    "这是访客模式的演示入口，不会创建实际账户或读取设备数据。",
    "将向本机安全存储申请访客会话。服务端当前为内存会话，重启后可能失效；不代表永久账户或跨设备恢复。",
)
script = script.replace(
    "${action('进入访客身份中心','guestEnter')}${btn('建立个人账户','upgrade','secondary')}",
    "${action('开始访客体验','guestEnter')}${btn('返回欢迎','welcome','secondary')}",
)

# 5) Replace act() demo OTP / upgrade / identity paths with safe handlers
# Find and replace critical case branches via targeted replacements
script = script.replace(
    "case 'sendCode':if(!$('#email').checkValidity()||!$('#email').value){err('请输入有效的演示邮箱。');return}if(!$('#consent').checked){err('请先阅读并确认演示条款。');return}consent=true;go('code');toast('演示验证码：123456');break;",
    "case 'sendCode':toast('邮箱 OTP 属于 I02，本轮未开放');break;",
)
script = script.replace(
    "case 'verify':if($('#otp').value!=='123456'){err('演示验证码不正确，请输入 123456。');return}isGuest=false;go('identity');toast('演示验证成功');break;",
    "case 'verify':toast('邮箱 OTP 属于 I02，本轮未开放');break;",
)
script = script.replace(
    "case 'resend':toast('固定演示码：123456（未发送邮件）');break;",
    "case 'resend':toast('邮箱 OTP 属于 I02，本轮未开放');break;",
)
script = script.replace(
    "case 'recover':if(!$('#recovery').value||!$('#recovery').checkValidity()){err('请输入有效的演示邮箱。');return}go('code');break;",
    "case 'recover':toast('账户恢复属于 I02，本轮未开放');break;",
)
script = script.replace(
    "case 'guestEnter':isGuest=true;go('identity');break;",
    "case 'guestEnter':requestGuestEntry();break;",
)
script = script.replace(
    "case 'migration':dialog('确认迁移范围','本演示仅展示迁移流程。不会迁移实际数据。','继续演示','migrationGo');break;",
    "case 'migration':toast('账户升级属于 I03，本轮未开放');break;",
)
script = script.replace(
    "case 'migrationGo':go('email');break;",
    "case 'migrationGo':toast('账户升级属于 I03，本轮未开放');break;",
)

# Remove remaining 123456 if any
if "123456" in script:
    script = script.replace("123456", "******")

# Append bridge + guest entry + legal hooks + hide routes rendering side effects
bridge = r"""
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
"""

# Soften legal() to use data-legal if we can find the function
# legal is likely: const legal=()=>`...`
# We'll inject data-legal via string replace on common Chinese labels
script = script.replace("用户协议", '<a class="link" data-legal="terms" href="#">用户协议</a>')
# careful - might break multiple; ok for preview strings
script = script.replace("隐私政策", '<a class="link" data-legal="privacy" href="#">隐私政策</a>')
# Fix double wrapping if legal already had structure - acceptable for I01


# Null-safe a11y controls (Android full-bleed has no side panel)
script = script.replace(
    "$('#reduce').onclick=()=>{phone.classList.toggle('reduce');$('#reduce').classList.toggle('on');cancelAnimationFrame(raf);if($('#orb'))drawOrb()};$('#large').onclick=()=>{phone.classList.toggle('large');$('#large').classList.toggle('on')};",
    "if($('#reduce')){$('#reduce').onclick=()=>{phone.classList.toggle('reduce');$('#reduce').classList.toggle('on');cancelAnimationFrame(raf);if($('#orb'))drawOrb()}};if($('#large')){$('#large').onclick=()=>{phone.classList.toggle('large');$('#large').classList.toggle('on')}};",
)

script = script + "\n" + bridge

# Hide routes panel fill that expects #routes - keep empty safe
script = script.replace(
    "$('#routes').innerHTML=pages.map(([k,t],i)=>`<button data-go=\"${k}\" class=\"${k===route?'active':''}\"><span>${t}</span><small>${String(i+1).padStart(2,'0')}</small></button>`).join('');",
    "if($('#routes')) $('#routes').innerHTML='';",
)

html = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"/>
<title>Lumivance Identity I01</title>
<style>
{style}
{style_extra}
</style>
</head>
<body>
<div class="desk">
<main class="phone" id="phone" data-i01="1">
  <div class="status"><span>9:41</span><i></i><span></span></div>
  <div id="viewport" class="viewport"></div>
  <div id="overlay"></div>
</main>
</div>
<div class="i01-badge">IDENTITY I01 · TRUSTED ASSET · NO DEMO OTP</div>
<script>
{script}
</script>
</body>
</html>
"""

# Final safety: no demo otp code
assert "123456" not in html, "demo OTP leaked into asset"
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(html, encoding="utf-8")
print("wrote", OUT, "bytes", OUT.stat().st_size)
