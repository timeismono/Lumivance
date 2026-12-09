# -*- coding: utf-8 -*-
from pathlib import Path
import re

p = Path(r"D:\Lumivance\android\app\src\main\assets\identity\index.html")
t = p.read_text(encoding="utf-8")

css = """
.bento{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:14px 0}
.bento .tile{min-height:92px}
.glass-panel{background:linear-gradient(160deg,#ffffffcc,#e8f7f0aa);border:1px solid #ffffffaa;box-shadow:0 12px 30px #2f6a5520,inset 0 1px 0 #fff8;border-radius:22px;padding:16px;backdrop-filter:blur(12px)}
.phone.dark .glass-panel{background:linear-gradient(160deg,#1a2e2acc,#10201ccc);border-color:#ffffff22}
.stepper{display:flex;gap:6px;margin:10px 0 16px;flex-wrap:wrap}
.stepper span{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:10px;font-weight:700;background:#d7ebe3;color:#335e50}
.stepper span.on{background:#2f6a55;color:#fff}
.stepper span.done{background:#7fbe9a;color:#fff}
.mig-item{display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:14px;background:#fff8;margin:6px 0}
.mig-item input{margin-top:3px;accent-color:#335e50;width:18px;height:18px}
"""
if ".glass-panel{" not in t:
    t = t.replace("</style>", css + "</style>", 1)

t = t.replace(
    "['devices','设备会话']];",
    "['devices','设备会话'],['security','账户安全'],['privacy','数据隐私'],['migrate','数据迁移'],['profileEdit','资料编辑']];",
    1,
)

def replace_route(src, route, new_html):
    pat = re.compile(rf"if\(route==='{route}'\)html=`[\s\S]*?`;\n")
    m = pat.search(src)
    if not m:
        # try without trailing newline
        pat = re.compile(rf"if\(route==='{route}'\)html=`[\s\S]*?`;")
        m = pat.search(src)
        if not m:
            raise SystemExit(f"route {route} missing")
    return src[: m.start()] + new_html + "\n" + src[m.end() :]

t = replace_route(
    t,
    "identity",
    "if(route==='identity')html=`${topbar('IDENTITY CENTER','welcome')}<h2 class=\"title fade-in\">我的身份</h2><p class=\"sub\">安全、私密，由你掌控。</p><div class=\"glass-panel mini-hero lumi-energy\"><small id=\"idKind\">LOADING</small><strong id=\"idName\">…</strong><small id=\"idSub\">正在读取账户资料</small><div class=\"arc\"></div></div><div class=\"bento\">${tile('shield','账户安全','认证 · 事件 · 退出','goSecurity')}${tile('device','登录会话','查看与撤销','goDevices')}${tile('cloud','备份与同步','尚未实现','syncInfo')}${tile('lock','数据与隐私','导出 · 迁移','goPrivacy')}</div><div class=\"section\">本机保护</div><div class=\"group\">${row('finger','设备生物解锁','仅本机保护，非服务端登录','bioLocal',`<span class=\"switch\" id=\"bioSw\" aria-hidden=\"true\"></span>`)}</div><div class=\"actions\" id=\"idActions\"></div>${legal()}`;",
)

t = replace_route(
    t,
    "devices",
    "if(route==='devices')html=`${topbar('DEVICES & SESSIONS','identity')}<h2 class=\"title fade-in\">设备与会话</h2><p class=\"sub\">以下为登录会话，不等于已验证的物理设备身份。</p><div class=\"section\">当前会话</div><div class=\"group\" id=\"sessCurrent\"></div><div class=\"section\">其他会话</div><div class=\"group\" id=\"sessOthers\"></div><div class=\"actions\">${action('撤销其他全部会话','revokeOthers','secondary')}${btn('返回身份中心','identity','secondary')}</div>${legal()}`;",
)

t = replace_route(
    t,
    "upgrade",
    "if(route==='upgrade')html=`${topbar('KEEP YOUR LIFE','identity')}<div class=\"stepper\" id=\"migSteps\"></div><div class=\"mini-hero lumi-energy\"><small>GUEST → ACCOUNT</small><strong>把生活留在身边</strong><small>登录不会默认覆盖或合并</small><div class=\"arc\"></div></div><div id=\"migBody\"></div><div class=\"error\" id=\"error\" aria-live=\"polite\"></div><div class=\"actions\" id=\"migActions\"></div>${legal()}`;",
)

if "route==='security'" not in t:
    insert = """if(route==='security')html=`${topbar('ACCOUNT SECURITY','identity')}<h2 class="title">账户安全</h2><p class="sub">认证方式、最近事件与敏感操作。</p><div class="glass-panel"><small>当前认证</small><strong id="secMethods">…</strong><small id="secEmail">…</small></div><div class="section">最近安全事件</div><div class="group" id="secEvents"></div><div class="actions">${btn('账户恢复','recovery','secondary')}${action('退出登录','logout','secondary')}${btn('返回','identity','secondary')}</div>${legal()}`;
if(route==='privacy')html=`${topbar('DATA & PRIVACY','identity')}<h2 class="title">数据与隐私</h2><p class="sub">未实现能力会明确标注。</p><div class="tiles">${tile('cloud','云同步','未实现','syncInfo')}${tile('spark','访客数据迁移','可选 · 需确认','goMigrate')}${tile('lock','本机数据','退出不删除','guestInfo')}${tile('shield','账户删除','需确认 · 慎用','deleteAccount')}</div><div class="actions">${btn('返回','identity','secondary')}</div>${legal()}`;
if(route==='profileEdit')html=`${topbar('PROFILE','identity')}<h2 class="title">编辑资料</h2><div class="field"><label for="nick">昵称</label><input id="nick" maxlength="64" placeholder="怎么称呼你"></div><div class="field"><label for="emoji">头像符号</label><input id="emoji" maxlength="8" placeholder="🌿"></div><div class="error" id="error"></div><div class="actions">${action('保存','saveProfile')}${btn('取消','identity','secondary')}</div>${legal()}`;
if(route==='migrate')html=`${topbar('MIGRATION','privacy')}<div class="stepper" id="migSteps"></div><div id="migBody"></div><div class="error" id="error"></div><div class="actions" id="migActions"></div>${legal()}`;
"""
    t = t.replace("if(route==='authLoading')", insert + "if(route==='authLoading')", 1)

# hydrate after render
needle = "if($('#consent')){$('#consent').onchange=()=>{consent=$('#consent').checked};}}"
if needle in t and "hydrateIdentity()" not in t:
    t = t.replace(needle, needle + "hydrateIdentity();", 1)

if "case 'goSecurity'" not in t:
    t = t.replace(
        "case 'backCode':go('code');break;",
        "case 'backCode':go('code');break;case 'goSecurity':go('security');break;case 'goDevices':go('devices');break;case 'goPrivacy':go('privacy');break;case 'goMigrate':migStep=0;go('migrate');break;case 'bioLocal':requestBiometric();break;case 'revokeOthers':doRevokeOthers();break;case 'saveProfile':doSaveProfile();break;case 'deleteAccount':dialog('删除账户？','本轮仅入口说明；正式删除需二次认证与确认短语。','知道了','dismiss');break;case 'migNext':migNext();break;case 'migBack':migBack();break;",
        1,
    )

if "case 'revokeOthersGo'" not in t:
    t = t.replace(
        "case 'logoutDone':requestLogout();break;",
        "case 'logoutDone':requestLogout();break;case 'revokeOthersGo':postHost({type:'revokeOtherSessions'},function(r){overlay.innerHTML='';toast((r&&r.ok)?'已撤销其他会话':((r&&r.message)||'失败'));if(route==='devices')loadSessions();});break;",
        1,
    )

helpers_path = Path(r"D:\Lumivance\tools\_i03_html_helpers.js")
helpers = helpers_path.read_text(encoding="utf-8") if helpers_path.exists() else ""
# inline helpers if file missing - write below

HELPERS = r"""
let profileCache=null, migStep=0, migJobId='', migCats=[], migPolicy='keep_both', migSource='', migDisposition='retain';
function hydrateIdentity(){
  if(route==='identity') loadProfile();
  if(route==='devices') loadSessions();
  if(route==='security') loadSecurity();
  if(route==='profileEdit'){ if(profileCache){ if($('#nick')) $('#nick').value=profileCache.displayName||''; if($('#emoji')) $('#emoji').value=profileCache.avatarEmoji||''; } else loadProfile(true); }
  if(route==='upgrade'||route==='migrate') renderMig();
}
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
function requestBiometric(){ postHost({type:'biometricUnlock'}, function(res){ toast((res&&res.message)||'完成'); }); }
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
"""

if "function hydrateIdentity" not in t:
    t = t.replace("function startResendCountdown", HELPERS + "function startResendCountdown", 1)

p.write_text(t, encoding="utf-8")
print("patched", len(t))
for s in ["hydrateIdentity", "glass-panel", "migrationPreview", "goMigrate", "route==='security'"]:
    print(s, s in t)
