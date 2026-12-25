/* Lumivance Living Light 4.0 boot — the page IS the LL4 app.
   No injection takeover: index.html loads ll4.css + this boot + engine + shell
   with plain tags, in order. If any later script fails, what remains on screen
   is still LL4 (static first paint + placeholder renderer), never the old UI.
   Provides the globals living-shell.js expects: icons/ic/art/pages/mainPages/
   state/renderers/render/goTo/toast/sheet/startCanvas/escapeHtml/phone/screen. */
/* Fallback only: HybridActivity overwrites this with the real
   BuildConfig VERSION_NAME/VERSION_CODE on page load, so the About page
   can never show a stale hand-synced marker again. */
window.__LL4_BUILD__ = "1.0.0-li43.4 (57)";
/* Idempotent: a redundant safety-net injection must not reset the live
   renderers/state the shell already installed. */
var __ll4Prev = window.__lumivanceU02Shell
  ? { renderers: window.renderers, state: window.state }
  : null;
var $ = function (s) { return document.querySelector(s); };
var phone = null, screen = null;
var icons={home:'<path d="M3 10 12 3l9 7v10H3z"/><path d="M9 20v-7h6v7"/>',grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',chat:'<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10C8 11 11 8 12 2Z"/>',book:'<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 3v18M12 8h4m-4 4h4"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',bell:'<path d="M5 9a7 7 0 0 1 14 0v6l2 2H3l2-2zm5 11h4"/>',mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-3 0h6"/>',arrow:'<path d="m9 18 6-6-6-6"/>',back:'<path d="m15 18-6-6 6-6"/>',spark:'<path d="M12 3v5m0 8v5M3 12h5m8 0h5M5.6 5.6l3.5 3.5m5.8 5.8 3.5 3.5m0-12.8-3.5 3.5m-5.8 5.8-3.5 3.5"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m4 4h2m4 0h2"/>',wallet:'<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M21 10h-6a2 2 0 0 0 0 5h6"/>',heart:'<path d="M20 5a5 5 0 0 0-8 2 5 5 0 0 0-8-2c-5 5 2 11 8 16 6-5 13-11 8-16Z"/>',family:'<circle cx="9" cy="7" r="3"/><path d="M2 20v-3a7 7 0 0 1 14 0v3m0-16a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v2"/>',leaf:'<path d="M3 21c5-8 10-12 17-17M4 15C2 5 13 3 21 3c0 9-3 19-13 16"/>',mountain:'<path d="m2 20 8-14 4 7 3-5 5 12H2Z"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2"/>',shield:'<path d="m12 2 9 4v6c0 5-5 9-9 10-4-1-9-5-9-10V6Z"/><path d="m8 12 3 3 5-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',send:'<path d="M12 20V4m-6 6 6-6 6 6"/>',check:'<path d="m5 12 5 5L20 7"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 19 6-7 4 4 4-6 4 4"/>',layers:'<path d="m12 3 10 6-10 6L2 9Zm-10 11 10 6 10-6"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',trash:'<path d="M3 6h18M8 6V3h8v3m3 0-1 15H6L5 6m5 4v7m4-7v7"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',keyboard:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.01m4 0h.01m4 0h.01m4 0h.01M6 13h.01m4 0h.01m4 0h.01m4 0h.01M7 16h10"/>',volume:'<path d="M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',folder:'<path d="M3 6h7l2 2h9v12H3Z"/>',search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',palette:'<path d="M12 3a9 9 0 0 0 0 18h2a2 2 0 0 0 0-4 2 2 0 0 1 0-4h3a4 4 0 0 0 4-4c0-3-4-6-9-6Z"/><path d="M7 10h.01M10 6h.01M15 7h.01M6 14h.01" stroke-width="3"/>',list:'<path d="m3 6 2 2 3-4m3 2h10M3 12l2 2 3-4m3 2h10M3 18l2 2 3-4m3 2h10"/>',paperclip:'<path d="m8 13 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',pause:'<path d="M9 5v14m6-14v14" stroke-width="3"/>',phone:'<path d="M5 3h4l2 6-3 2a13 13 0 0 0 5 5l2-3 6 2v4a2 2 0 0 1-2 2C10 21 3 14 3 5a2 2 0 0 1 2-2Z"/>',leaf2:'<path d="M5 19c-2-12 6-15 15-15 0 9-3 17-15 15Zm0 0 11-11"/>'};function ic(n){return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[n]||icons.spark}</svg>`}
var pages=[['today','今日','home','Soft Aurora · Strands · Spring Check','用一颗生命球连接日常；今日安排采用低干扰时间线。'],['life','生活','grid','Magic Bento · Spotlight Card · Glide Select','生活模块自由编排，功能列表克制，按需展现数据。'],['assistant','助手','chat','Prompt Bar · Voice Pill · Call Chip · Refine Frame','统一文字、语音和动态卡片，真实工具调用状态可见。'],['memory','记忆','book','Masonry · Carousel · Animated Content','以图文时间线呈现私人记录，保留清晰可检索结构。'],['profile','我的','user','Glass Surface · Squish Switch · Staggered Menu','集中个性化、隐私、AI 模型与合规入口。'],['voice','语音','mic','Strands · Voice Pill · Soft Aurora','一键进入语音体验，状态与音频相联；此预览仅模拟。'],['agent','任务','layers','Electric Border · Status Mark · Call Chip · Lattice Loader','展示任务真实状态与权限确认，不编造进度。'],['studio','创造','spark','Stepper · Refine Frame · Electric Border','描述、预览、确认三个阶段；个人模块版本化。'],['privacy','隐私与安全','shield','Slide Commit · Hold Button · Swipe Toast','明确作用域、可导出与删除；不可逆操作必须二次确认。'],['appearance','外观','palette','Wake Slider · Squish Switch · Jelly Radio','控制颜色、强度、速度及无障碍体验。'],['about','关于与合规','info','Fade Content · Glass Surface','展示版本、发布状态、计费与真实授权说明。'],['schedule','日程与待办','calendar','LL4','真实待办与日程'],['journal','日记','book','LL4','真实用户记录'],['atlas','旅迹星球','mountain','Travel Atlas','旅行足迹'],['module','私人模块','grid','LL4','真实私人模块运行'],['layout','布局','grid','LL4','Personal Configuration'],['modelCenter','模型服务','spark','LL4','原生安全密钥录入'],['control','手机操控','shield','LL4','无障碍读屏与逐步确认'],['welcome','欢迎','leaf2','LL4','安全身份入口'],['designStudio','界面设计','palette','LL4','视觉工作室'],['layoutStudio','布局编辑','grid','LL4','布局工作室'],['aiDesigner','AI 设计','spark','LL4','AI Personal Designer'],['visualLab','视觉实验室','spark','LL4','Visual Lab'],['audioDiag','音频诊断','mic','LL4','内部诊断']];
function art(type='lake'){let scenes={lake:['#e8d8af','#8ca8a0','#587c72','#c0d8ca'],forest:['#e5d8bd','#aab9a0','#587360','#d2ddbb'],tea:['#e9dcc6','#af9978','#657c60','#c2b9a0'],sea:['#f3dbb3','#9bb9c6','#527c89','#c7dfe0']},c=scenes[type]||scenes.lake;return `<svg viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="sky${type}" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset="1" stop-color="${c[3]}"/></linearGradient></defs><rect width="360" height="180" fill="url(#sky${type})"/><circle cx="265" cy="42" r="23" fill="#fff3cc" opacity=".82"/><path d="M0 102 75 49 132 90 183 51 244 91 300 45 360 83V180H0Z" fill="${c[1]}"/><path d="M0 117 65 81 100 101 154 77 216 112 288 72 360 94V180H0Z" fill="${c[2]}"/><path d="M0 120Q140 105 360 121V180H0Z" fill="${c[3]}"/><path d="M0 144Q90 126 180 146T360 145M0 166Q100 151 200 166T360 161" fill="none" stroke="#fff" opacity=".45" stroke-width="2"/><path d="M0 180V52Q25 68 33 109L46 180Z" fill="#304d3e"/><path d="M20 88Q40 45 83 34M27 105Q6 72 0 70" fill="none" stroke="#304d3e" stroke-width="7" stroke-linecap="round"/><g fill="#526e52"><ellipse cx="47" cy="33" rx="46" ry="22"/><ellipse cx="8" cy="50" rx="44" ry="25"/><ellipse cx="86" cy="20" rx="39" ry="24"/></g>${type==='tea'?'<ellipse cx="223" cy="155" rx="39" ry="10" fill="#6d7c62"/><path d="M189 111h66l-8 39h-49Z" fill="#f8ead0"/><ellipse cx="222" cy="111" rx="33" ry="9" fill="#a79364"/><path d="M255 120q29 0 11 22h-15" fill="none" stroke="#f8ead0" stroke-width="8"/>':'<path d="m225 151 30-41 30 41Z" fill="#ead9ae"/><path d="m255 110 10 41h-20Z" fill="#a88e5f"/>'}</svg>`}

var mainPages = pages.slice(0, 5);
var state = {
  page: "today", previous: "today", theme: "light",
  motion: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  large: false, strength: 45, accent: "#6caa92", speed: 40, energy: "soft",
  voice: "idle", model: "智能选择", autonomy: "确认后执行",
};
var escapeHtml = function (s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
};
function ll4Placeholder() {
  return '<div class="q-overline">LUMIVANCE / LIVING LIGHT</div>' +
    '<h1 class="q-display">把今天过好。</h1>' +
    '<p class="q-sub">界面正在准备，真实数据到达后会自动刷新。</p>' +
    '<div class="q-hero"><div class="q-tag"><span class="q-dot"></span>LUMI / 与你同在</div>' +
    '<h2>今天，<br>想聊些什么？</h2><p>从一个想法开始，<br>让生活慢慢变好。</p>' +
    '<div class="q-orbwrap"><button class="q-orbbutton" data-go="voice" aria-label="打开语音助手" style="width:100%;height:100%"><canvas class="orbcanvas q-orbcanvas"></canvas></button></div>' +
    '<span class="q-index">01 / LUMI</span></div>';
}
function ll4About() {
  return '<div class="q-overline">ABOUT</div><h1 class="q-display">关于 Lumivance</h1>' +
    '<p class="q-sub">Living Light 4.0 · Quiet Intelligence · 内部候选</p>' +
    '<div class="q-section"><div class="q-card q-list">' +
    '<div class="q-listitem"><span class="q-liico">' + ic("leaf2") + '</span><span><b>界面版本</b><small>' + window.__LL4_BUILD__ + '</small></span></div>' +
    '<div class="q-listitem"><span class="q-liico">' + ic("shield") + '</span><span><b>发布状态</b><small>内部测试 · 未开放公开与支付</small></span></div>' +
    "</div></div>";
}
var renderers = {
  today: ll4Placeholder, life: ll4Placeholder, assistant: ll4Placeholder,
  memory: ll4Placeholder, profile: ll4Placeholder, voice: ll4Placeholder,
  agent: ll4Placeholder, studio: ll4Placeholder, privacy: ll4Placeholder,
  appearance: ll4Placeholder, about: ll4About, schedule: ll4Placeholder,
  journal: ll4Placeholder, module: ll4Placeholder, layout: ll4Placeholder,
  modelCenter: ll4Placeholder, welcome: ll4Placeholder, control: ll4Placeholder,
  designStudio: ll4Placeholder, layoutStudio: ll4Placeholder,
  aiDesigner: ll4Placeholder, visualLab: ll4Placeholder, audioDiag: ll4Placeholder,
};
if (__ll4Prev) { renderers = __ll4Prev.renderers; state = __ll4Prev.state; }
function render(scroll) {
  if (!phone) { phone = $("#phone"); screen = $("#screen"); }
  if (!phone || !screen) return;
  if (window.LiquidMotion) LiquidMotion.beforeRender();
  var p = pages.filter(function (x) { return x[0] === state.page; })[0] || pages[0];
  phone.dataset.theme = state.theme;
  phone.dataset.motion = state.motion ? "on" : "off";
  phone.dataset.large = state.large;
  phone.classList.toggle("q-voicepage", state.page === "voice");
  phone.classList.toggle("q-subpage", !mainPages.some(function (x) { return x[0] === state.page; }));
  var top = $("#topbar");
  if (state.page === "welcome") {
    top.innerHTML = '<div class="q-topbrand"><span class="q-brandmark"></span><div class="q-word">Lumivance</div></div><div class="q-spacer"></div><button class="iconbtn" data-act="back" aria-label="关闭">' + ic("x") + "</button>";
  } else if (state.page === "assistant") {
    top.innerHTML = '<div class="q-topbrand"><span class="q-brandmark"></span><div class="q-word">Lumi<small>私人智能助手</small></div></div><div class="q-spacer"></div><button class="iconbtn" data-u02="chat-new" aria-label="新对话">' + ic("plus") + '</button><button class="iconbtn" data-go="appearance" aria-label="外观">' + ic("settings") + "</button>";
  } else if (mainPages.some(function (x) { return x[0] === state.page; })) {
    top.innerHTML = '<div class="q-topbrand"><span class="q-brandmark"></span><div class="q-word">Lumivance<small>LIVING LIGHT</small></div></div><div class="q-spacer"></div><button class="iconbtn" data-u02="find" aria-label="搜索生活记录"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg></button><button class="iconbtn" data-go="agent" aria-label="任务与提醒">' + ic("bell") + '</button><button class="q-avatar" data-go="profile" aria-label="我的" style="width:48px;height:48px">L</button>';
  } else {
    top.innerHTML = '<button class="iconbtn" data-act="back" aria-label="返回">' + ic("back") + '</button><div class="q-backtitle">' + p[1] + '</div><div class="q-spacer"></div>';
  }
  var active = mainPages.findIndex(function (x) { return x[0] === state.page; });
  if (active < 0) active = state.page === "atlas" ? 1 : ["voice", "agent", "studio", "module"].indexOf(state.page) >= 0 ? 2
    : state.page === "schedule" ? 0 : state.page === "journal" ? 3 : 4;
  var navHtml = mainPages.map(function (x, i) {
    return '<button data-go="' + x[0] + '" class="' + (i === active ? "active" : "") +
      (x[0] === "assistant" ? " nav-ai" : "") + '"' + (i === active ? ' aria-current="page"' : "") +
      '><span class="navico">' + ic(x[2]) + "</span>" + x[1] + "</button>";
  }).join("");
  var nav = $("#nav"), order = mainPages.map(function (x) { return x[0]; }).join('|');
  if (nav.dataset.liOrder !== order) {
    nav.innerHTML = navHtml;
    nav.dataset.liOrder = order;
  } else {
    nav.querySelectorAll('button[data-go]').forEach(function (button, i) {
      button.classList.toggle('active', i === active);
      if (i === active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }
  var y = screen.scrollTop;
  var fn = renderers[state.page] || ll4Placeholder;
  if (!(state.page === "atlas" && screen.firstElementChild?.tagName === "TRAVEL-ATLAS")) screen.innerHTML = fn();
  screen.scrollTop = scroll === false ? y : 0;
  startCanvas();
  if (window.LiquidMotion) LiquidMotion.afterRender();
  if (window.LiquidSurface) LiquidSurface.layout();
}
/* Single navigation history stack, owned here. Forward navigation pushes the
   page being left; back (top-bar button AND system back via lumiBack) pops
   and never pushes. Root-page switches clear the stack. The shell's patchNav
   only wraps goTo/lumiBack for scroll persistence + host notification — it
   must not keep a second stack (that split caused the module<->studio
   two-page back loop: back went through goTo(previous), which re-pushed). */
var navRoots = ["today", "life", "assistant", "memory", "profile"];
var navStack = (state && state.navStack) || [];
state.navStack = navStack;
function navSyncPrevious() {
  state.previous = navStack.length ? navStack[navStack.length - 1] : state.page;
}
function navShow(p) {
  var m = document.querySelector(".modal"); if (m) m.remove();
  state.page = p;
  navSyncPrevious();
  render(true);
}
function goTo(p) {
  if (!renderers[p]) return false;
  if (p === state.page) { render(true); return false; }
  if (navRoots.indexOf(p) !== -1) navStack.length = 0;
  else if (navStack[navStack.length - 1] !== state.page) navStack.push(state.page);
  navShow(p);
  return true;
}
function lumiBack() {
  var modal = document.querySelector(".modal");
  if (modal && modal.dataset.liClosing) { modal.remove(); modal = null; }
  if (modal) {
    if (window.LiquidSheets) LiquidSheets.close(modal); else modal.remove();
    return true;
  }
  var target = null;
  while (navStack.length) {
    target = navStack.pop();
    if (target !== state.page && renderers[target]) break;
    target = null;
  }
  if (!target) {
    /* Stack empty: on a root page, hand back to the host (HybridActivity
       finishes). On a sub-page reached without history, fall back to its
       root instead of exiting or looping. */
    if (navRoots.indexOf(state.page) !== -1) return false;
    target = state.page === "voice" ? "assistant" : "today";
  }
  if (target === "voice") { target = "assistant"; navStack.length = 0; }
  if (navRoots.indexOf(target) !== -1) navStack.length = 0;
  navShow(target);
  return true;
}
window.lumiBack = lumiBack;
window.__ll4NavStack = function () { return navStack.slice(); };
var __ll4ToastTimer = 0;
function toast(s) {
  var old = document.querySelector(".toast"); if (old) old.remove();
  var e = document.createElement("div");
  e.className = "toast"; e.setAttribute("role", "status"); e.textContent = s;
  (phone || $("#phone")).appendChild(e);
  clearTimeout(__ll4ToastTimer);
  __ll4ToastTimer = setTimeout(function () { e.remove(); }, 2700);
}
function sheet(title, html, action, label) {
  action = action || "close"; label = label || "完成";
  var old = document.querySelector(".modal"); if (old) old.remove();
  var e = document.createElement("div");
  e.className = "modal";
  e.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + escapeHtml(title) +
    '"><div class="sheet-grab" aria-hidden="true"></div><h2>' + escapeHtml(title) + "</h2>" + html +
    '<div class="actions"><button class="secondary" data-act="close">取消</button>' +
    '<button class="primary" data-act="' + escapeHtml(action) + '">' + escapeHtml(label) + "</button></div></div>";
  (phone || $("#phone")).appendChild(e);
  var b = e.querySelector("button"); if (b) b.focus();
}
/* Deep-green orb fallback (Canvas). Strands WebGL2 engine, when present and
   bootstrapped by the shell, draws over the same canvas; this fallback must
   never wash out to white like the old UI did. */
var __ll4OrbRaf = 0;
function drawOrbCanvas(c, t) {
  // Fallback only (GL-mounted canvases are skipped in startCanvas). Cap DPR
  // hard: this 2D strand loop at DPR 2 was a second full orb render under
  // the WebGL one and starved low-end GPUs (OPPO A55 flicker).
  var eco = phone && phone.dataset && (phone.dataset.lumiQuality === "Eco" || phone.dataset.lumiQuality === "Static");
  var d = Math.min(window.devicePixelRatio || 1, eco ? 1 : 1.25);
  var w = Math.max(2, Math.round((c.clientWidth || 160) * d)), h = Math.max(2, Math.round((c.clientHeight || 160) * d));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  var x = c.getContext("2d"); if (!x) return;
  var cx = w / 2, cy = h / 2, rad = Math.min(w, h) / 2 - 2 * d;
  x.clearRect(0, 0, w, h);
  var g = x.createRadialGradient(cx - rad * 0.35, cy - rad * 0.4, rad * 0.1, cx, cy, rad);
  g.addColorStop(0, "#7fb894"); g.addColorStop(0.35, "#2e6b52");
  g.addColorStop(0.75, "#173f31"); g.addColorStop(1, "#0e2a21");
  x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.fillStyle = g; x.fill();
  x.save(); x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.clip();
  var strands = eco ? 12 : 26;
  for (var i = 0; i < strands; i++) {
    var ph = t * 0.00035 + i * 0.42;
    x.beginPath();
    for (var s = -1; s <= 1.001; s += 0.08) {
      var px = cx + s * rad;
      var py = cy + Math.sin(s * 2.4 + ph) * rad * 0.16 + (i - 13) * rad * 0.045;
      if (s === -1) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.strokeStyle = "rgba(181,223,199," + (0.10 + 0.16 * Math.abs(Math.sin(i))) + ")";
    x.lineWidth = Math.max(1, d * 0.7); x.stroke();
  }
  var hl = x.createRadialGradient(cx - rad * 0.38, cy - rad * 0.42, 0, cx - rad * 0.38, cy - rad * 0.42, rad * 0.55);
  hl.addColorStop(0, "rgba(220,245,225,0.55)"); hl.addColorStop(1, "rgba(220,245,225,0)");
  x.fillStyle = hl; x.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  x.restore();
  x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2);
  x.strokeStyle = "rgba(181,223,199,0.35)"; x.lineWidth = Math.max(1, d); x.stroke();
}
function startCanvas() {
  // Skip canvases the Strands engine mounted WebGL over (dataset.lumiGl):
  // drawing the 2D fallback underneath at 60fps doubled orb cost.
  var list = Array.prototype.filter.call(document.querySelectorAll(".orbcanvas"), function (c) {
    return !(c.dataset && c.dataset.lumiGl === "1");
  });
  if (!list.length) return;
  cancelAnimationFrame(__ll4OrbRaf);
  var t0 = performance.now();
  var lastDraw = 0;
  var frame = function (t) {
    var visible = false;
    if (t - lastDraw >= 33) { // ~30fps is plenty for the fallback
      lastDraw = t;
      list.forEach(function (c) {
        if (c.isConnected && c.style.opacity !== '0' && !(c.dataset && c.dataset.lumiGl === "1")) {
          visible = true; drawOrbCanvas(c, t - t0);
        }
      });
    } else {
      visible = list.some(function (c) { return c.isConnected && c.style.opacity !== '0'; });
    }
    var staticQ = phone && phone.dataset && phone.dataset.lumiQuality === "Static";
    if (state.motion && visible && !document.hidden && !staticQ) {
      __ll4OrbRaf = requestAnimationFrame(frame);
    }
  };
  __ll4OrbRaf = requestAnimationFrame(frame);
}
document.addEventListener('visibilitychange', function () {
  if (document.hidden) cancelAnimationFrame(__ll4OrbRaf);
  else startCanvas();
});
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("[data-go],[data-act]");
  if (!b) return;
  if (b.dataset.go) { goTo(b.dataset.go); return; }
  var a = b.dataset.act;
  if (a === "back") { if (window.lumiBack) window.lumiBack(); }
  else if (a === "close") { var m = document.querySelector(".modal"); if (m) m.remove(); }
});
document.addEventListener("keydown", function (e) {
  if (e.key === "Escape") { var m = document.querySelector(".modal"); if (m) m.remove(); }
});
document.addEventListener("DOMContentLoaded", function () {
  phone = $("#phone"); screen = $("#screen");
  if (!window.__lumivanceU02Shell) render(true);
});
