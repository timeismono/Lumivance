# -*- coding: utf-8 -*-
from pathlib import Path

path = Path(__file__).resolve().parents[1] / "android/app/src/main/assets/identity/index.html"
c = path.read_text(encoding="utf-8")
assert "if(route==='methods')html=`" in c, "baseline backticks missing"

old_pages = "['profileEdit','资料编辑']];"
new_pages = "['profileEdit','资料编辑'],['lock','本机解锁']];"
if old_pages not in c:
    raise SystemExit("pages marker missing")
c = c.replace(old_pages, new_pages, 1)

lock = (
    "if(route==='lock')html=`${topbar('LOCAL UNLOCK')}"
    '<div class="auth-status fade-in"><div class="mark" aria-hidden="true">'
    '<div class="spring"></div></div><h2 class="title">本机安全锁定</h2>'
    '<p class="sub">应用已锁定。生物识别仅保护本机入口，不会完成服务端登录，'
    "也不能绕过已撤销的会话。</p>"
    "<div class=\"actions\">${action('使用生物识别解锁','unlockLocal')}"
    "${btn('查看身份说明','methods','secondary')}</div></div>${legal()}`;\n"
)
if "if(route==='lock')" not in c:
    c = c.replace("if(route==='devices')", lock + "if(route==='devices')", 1)

c = c.replace(
    "case 'bioLocal':requestBiometric();break;",
    "case 'bioLocal':toggleLocalLock();break;case 'unlockLocal':requestBiometric(true);break;",
    1,
)

old_bio = (
    "function requestBiometric(){ postHost({type:'biometricUnlock'}, "
    "function(res){ toast((res&&res.message)||'完成'); }); }"
)
new_bio = (
    "function requestBiometric(enterAfter){ postHost({type:'biometricUnlock'}, "
    "function(res){ toast((res&&res.message)||'完成'); "
    "if(res&&res.ok){ var sw=document.getElementById('bioSw'); "
    "if(sw) sw.classList.add('on'); if(enterAfter){ go('identity'); } } }); }\n"
    "function toggleLocalLock(){ var sw=document.getElementById('bioSw'); "
    "var wantOn=!(sw&&sw.classList.contains('on')); "
    "postHost({type:'biometricStatus'}, function(st){ "
    "if(wantOn&&!(st&&st.available)){ toast((st&&st.message)||'本机不支持生物识别'); return; } "
    "if(wantOn){ postHost({type:'biometricUnlock'}, function(res){ "
    "if(!(res&&res.ok)){ toast((res&&res.message)||'解锁失败，未开启'); return; } "
    "postHost({type:'setLocalLock',enabled:true}, function(r){ "
    "if(r&&r.ok){ var s=document.getElementById('bioSw'); if(s) s.classList.add('on'); "
    "toast('已开启本机锁定（非服务端认证）'); } }); }); } "
    "else { postHost({type:'setLocalLock',enabled:false}, function(r){ "
    "if(r&&r.ok){ var s=document.getElementById('bioSw'); if(s) s.classList.remove('on'); "
    "toast('已关闭本机锁定'); } }); } }); }"
)
if old_bio not in c:
    raise SystemExit("requestBiometric missing")
c = c.replace(old_bio, new_bio, 1)

c = c.replace(
    "if(route==='identity') loadProfile();",
    "if(route==='identity'){ loadProfile(); syncBioSwitch(); }",
    1,
)
sync = (
    "function syncBioSwitch(){ postHost({type:'identityState'}, function(st){ "
    "var sw=document.getElementById('bioSw'); if(sw){ "
    "var on=st&&(st.localLock==='REQUIRED'||st.localLock==='UNLOCKED'); "
    "sw.classList.toggle('on',!!on); } }); }\n"
)
if "function syncBioSwitch" not in c:
    c = c.replace("function loadProfile(edit){", sync + "function loadProfile(edit){", 1)

path.write_text(c, encoding="utf-8", newline="\n")
print("patched", path)
print("size", path.stat().st_size)
print("methods_ok", "if(route==='methods')html=`" in c)
print("lock_count", c.count("route==='lock'"))
print("setLocalLock", "setLocalLock" in c)
