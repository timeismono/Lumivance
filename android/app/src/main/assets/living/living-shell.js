/* Lumivance U02 Living Light App Shell — trusted overlay (no tokens). */
(function () {
  if (window.__lumivanceU02Shell) return;
  window.__lumivanceU02Shell = true;

  var proj = {
    today: null,
    life: null,
    memory: null,
    me: null,
    experience: null,
    agent: null,
    approvals: null,
    studio: null,
    automation: null,
  };
  var agentUi = {
    view: "home",
    goal: "",
    plan: null,
    selectedRun: null,
    busy: false,
    error: "",
  };
  var studioUi = {
    step: 0,
    requirement: "",
    candidate: null,
    generationSource: "",
    busy: false,
    error: "",
    records: null,
  };
  var pcUi = {
    mode: "simple",
    applied: null,
    draft: null,
    design: null,
    history: [],
    themes: [],
    pack: null,
    busy: false,
    error: "",
    requirement: "把整体界面换成深海蓝色。",
    editPage: "today",
    undo: [],
  };
  var scrollMap = {};
  var chat = [];
  var chatPending = false;
  var chatStreaming = false;
  var chatRequestId = null;
  var pendingPhoneTarget = false;
  var phoneCallUi = { loaded: false, dialWithoutConfirmation: false };
  var lifeFilter = "全部";
  var memoryTab = "日记";
  var toastTimer = 0;
  var voiceUi = {
    state: "idle",
    caption: "点击开始交流。不会自动开麦。",
    audioLevel: 0,
    asr: false,
    tts: false,
    mode: "LIVE",
    preview: false,
    asrAvailable: null,
    ttsAvailable: null,
    cloudAsr: false,
  };
  var modelCenter = { loading: false, error: null, data: null, route: null };
  var controlUi = { loaded: false, enabled: false, serviceConnected: false, paused: false,
    state: "idle", task: "", stepIndex: -1, stepCount: 0, message: "", plan: [], audit: [] };
  var pendingAttachment = null;
  var audioDiagUi = {
    micPermission: null,
    captureStatus: "idle",
    sampleRate: 0,
    channelCount: 0,
    pcmValid: false,
    frames: 0,
    rms: 0,
    asrAvailable: null,
    asrStatus: "idle",
    asrPartial: "",
    asrFinal: "",
    ttsReady: null,
    ttsStatus: "idle",
    audioFocus: "none",
    lastError: "",
    classificationHints: null,
  };

  function host() {
    return window.LumivanceHost;
  }

  var pendingReplies = new Map();
  var nextReply = 0;

  function post(payload, cb) {
    var blocked = window.LumiPlatform && window.LumiPlatform.blockedCapabilityForMessage(payload);
    if (blocked) {
      toast(window.LumiPlatform.reason(blocked));
      if (cb) cb({ ok: false, code: "NOT_IMPLEMENTED", capability: blocked });
      return;
    }
    var h = host();
    if (!h || typeof h.postMessage !== "function") {
      if (cb) cb({ type: "error", code: "host_unavailable" });
      return;
    }
    if (cb) {
      var id = ++nextReply;
      var timeout = setTimeout(function () {
        pendingReplies.delete(id);
        cb({ ok: false, code: "host_timeout" });
      }, 130000);
      pendingReplies.set(id, function (result) {
        clearTimeout(timeout);
        cb(result);
      });
      payload.replyId = id;
      h.onmessage = function (event) {
        var reply;
        try { reply = JSON.parse(event.data); } catch (error) { return; }
        var complete = pendingReplies.get(reply.replyId);
        if (!complete) return;
        pendingReplies.delete(reply.replyId);
        complete(reply);
      };
    }
    try { h.postMessage(JSON.stringify(payload)); }
    catch (error) {
      if (cb) {
        pendingReplies.delete(id);
        clearTimeout(timeout);
        cb({ ok: false, code: "post_exception" });
      }
    }
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var uxMode = { advanced: false };

  /* Overlays MUST mount inside .phone: every LL4 style (.modal/.sheet/.input/
     .primary/.secondary) is scoped under .phone in ll4.css. Appending to
     document.body put sheets outside that scope and exposed raw native
     controls on MuMu (diary prompt, 2026-12-11). */
  function mountInPhone(el) {
    var phone = document.getElementById("phone");
    (phone || document.body).appendChild(el);
    return el;
  }

  function toast(msg, kind) {
    var el = document.getElementById("u02toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "u02toast";
      el.className = "u07-feedback info";
      mountInPhone(el);
    }
    el.className = "u07-feedback " + (kind || "info") + " on";
    el.textContent = String(msg || "").replace(/\s+/g, " ").slice(0, 220);
    el.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("on");
      el.style.opacity = "0";
    }, 2800);
  }

  function friendlyError(code, fallback) {
    var map = {
      AUTH_REQUIRED: "请先登录或继续访客体验后再试。",
      AI_NOT_CONFIGURED: "还没有配置 AI 服务。打开「模型服务」完成设置后即可对话。",
      NO_ELIGIBLE_MODEL: "服务端没有可用的模型路由。打开「模型服务」刷新列表，确认内置模型显示已连接。",
      API_KEY_REQUIRED: "你选的模型服务缺少密钥。打开「模型服务」在安全录入中补上，或改用内置模型。",
      REQUESTED_MODEL_UNAVAILABLE: "这个对话选的模型现在不可用。新开一个对话会改用系统默认模型。",
      NETWORK: "网络好像不通。检查连接后重试。",
      SERVER_ERROR: "服务暂时不可用，请稍后重试。",
      schema_invalid: "操作未通过安全检查，已取消。",
      PROJECTION_FAILED: "暂时读不到最新内容，可稍后再试。",
      EMPTY_REQUIREMENT: "请先用一句话描述你的需求。",
      THEME_PACK_REJECTED: "主题包不安全或格式不对，已拒绝导入。",
      unknown_action: "当前版本不支持这个操作。",
    };
    if (code && map[code]) return map[code];
    return fallback || "出了点问题。你可以返回重试，或稍后再试。";
  }

  function activeConfig() {
    return pcUi.draft || pcUi.applied || null;
  }

  function applyPersonalTokens(cfg) {
    if (!cfg) return;
    if (window.LiquidMotion) LiquidMotion.configure(cfg.motion);
    if (window.LiquidSurface) LiquidSurface.configure(cfg);
    if (!cfg.colors) return;
    var phone = document.getElementById("phone");
    if (!phone) return;
    phone.style.setProperty("--bg", cfg.colors.background);
    phone.style.setProperty("--accent", cfg.colors.primary);
    phone.style.setProperty("--surface", cfg.colors.card);
    phone.style.setProperty("--ink", cfg.colors.text);
    phone.style.setProperty("--line", cfg.colors.border);
    if (cfg.material) {
      phone.style.setProperty("--lumi-glass", String(cfg.material.glassOpacity));
    }
    if (cfg.typography && cfg.typography.fontScale) {
      phone.style.fontSize = 100 * cfg.typography.fontScale + "%";
    }
    if (window.LumiEngine && cfg.orb) {
      try {
        LumiEngine.setConfig(
          {
            reduceMotion: !!(cfg.motion && cfg.motion.reduceMotion),
            aurora: cfg.orb.aurora,
            glassOpacity: cfg.material && cfg.material.glassOpacity,
            primary: cfg.orb.primary,
            secondary: cfg.orb.secondary,
            breath: cfg.orb.breath,
            speed: cfg.orb.speed,
            quality: cfg.orb.quality === "high" ? "High" : cfg.orb.quality === "low" ? "Eco" : "Balanced",
          },
          false,
        );
      } catch (e) {}
    }
  }

  function applyExperienceFlags() {
    var ex = proj.experience || (proj.me && proj.me.experience) || {};
    var cfg = activeConfig();
    if (cfg) {
      applyPersonalTokens(cfg);
      if (cfg.themeMode === "dark") ex.themeMode = "DARK";
      if (cfg.themeMode === "light") ex.themeMode = "LIGHT";
      if (cfg.accessibility) {
        if (cfg.accessibility.highContrast) ex.highContrast = true;
        if (cfg.accessibility.reduceMotion) ex.reduceMotion = true;
        if (cfg.accessibility.largeText) ex.largeText = true;
      }
    }
    var large = !!(ex.largeText || (typeof state !== "undefined" && state.large));
    document.body.classList.toggle("u02-reduce", !!ex.reduceMotion);
    document.body.classList.toggle("u02-large", large);
    if (window.LumiEngine && ex.reduceMotion) {
      try {
        LumiEngine.setConfig({ reduceMotion: true }, false);
      } catch (e) {}
    }
    if (ex.highContrast) {
      document.documentElement.dataset.contrast = "1";
      if (typeof state !== "undefined") state.theme = "contrast";
    } else {
      delete document.documentElement.dataset.contrast;
    }
    if (typeof state !== "undefined") {
      if (ex.reduceMotion) state.motion = false;
      if (ex.themeMode === "DARK" && !ex.highContrast) state.theme = "dark";
      if (ex.themeMode === "LIGHT" && !ex.highContrast) state.theme = "light";
      if (large) state.large = true;
    }
  }

  function pcLoad(cb) {
    pcUi.busy = true;
    post({ type: "personalConfig", action: "get" }, function (res) {
      pcUi.busy = false;
      if (res && res.ok !== false && res.applied) {
        pcUi.applied = res.applied;
        pcUi.draft = res.draft || null;
        applyExperienceFlags();
      } else if (res && res.code) {
        pcUi.error = res.message || res.code;
      }
      if (cb) cb(res);
      safeRender(false);
    });
  }

  function sheetWrap(id, title, bodyHtml) {
    var existing = document.getElementById(id);
    if (existing) existing.remove();
    var wrap = document.createElement("div");
    wrap.id = id;
    wrap.className = "modal";
    wrap.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="' +
      esc(title || "输入") +
      '"><div class="sheet-grab" aria-hidden="true"></div><h2>' +
      esc(title || "输入") +
      "</h2>" +
      bodyHtml +
      '<div class="actions">' +
      '<button class="secondary" data-u02-prompt="cancel">取消</button>' +
      '<button class="primary" data-u02-prompt="ok">确定</button>' +
      "</div></div>";
    mountInPhone(wrap);
    return wrap;
  }

  function promptSheet(title, placeholder, cb) {
    var wrap = sheetWrap(
      "u02prompt",
      title,
      '<input class="input" id="u02promptInput" type="text" placeholder="' +
        esc(placeholder || "") +
        '" autocomplete="off" enterkeyhint="done" />',
    );
    var input = document.getElementById("u02promptInput");
    var done = false;
    var finish = function (val) {
      if (done) return;
      done = true;
      if (window.LiquidSheets) LiquidSheets.close(wrap); else wrap.remove();
      cb(val);
    };
    wrap.addEventListener("click", function (ev) {
      var t = ev.target.getAttribute("data-u02-prompt");
      if (t === "cancel") finish(null);
      else if (t === "ok") finish((input && input.value ? String(input.value).trim() : "") || null);
      else if (ev.target === wrap) finish(null);
    });
    if (input) {
      input.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          finish(String(input.value || "").trim() || null);
        }
      });
    }
    setTimeout(function () {
      if (input) input.focus();
    }, 50);
  }

  /* Diary: title + body in ONE sheet (was two chained promptSheets).
     Validation semantics unchanged: empty title or empty body never submits;
     the sheet now stays open with the empty field marked instead of silently
     aborting after the first step. */
  function diarySheet(cb, initial, heading) {
    var wrap = sheetWrap(
      "u02prompt",
      heading || "写日记",
      '<label class="sheet-label" for="u02diaryTitle">日记标题</label>' +
        '<input class="input" id="u02diaryTitle" type="text" placeholder="给这段时光起个名字" autocomplete="off" />' +
        '<label class="sheet-label" for="u02diaryBody">日记内容</label>' +
        '<textarea class="input sheet-textarea" id="u02diaryBody" rows="5" placeholder="写一点想留下的话"></textarea>',
    );
    var titleInput = document.getElementById("u02diaryTitle");
    var bodyInput = document.getElementById("u02diaryBody");
    titleInput.maxLength = 120;
    bodyInput.maxLength = 4000;
    if (initial) {
      titleInput.value = initial.title;
      bodyInput.value = initial.body;
    }
    var done = false;
    var finish = function (val) {
      if (done) return;
      done = true;
      if (window.LiquidSheets) LiquidSheets.close(wrap); else wrap.remove();
      cb(val);
    };
    var submit = function () {
      var t = String((titleInput && titleInput.value) || "").trim();
      var b = String((bodyInput && bodyInput.value) || "").trim();
      if (b.length > 4000) { toast("请将日记精简至 4000 字以内"); return; }
      if (!t || !b) {
        if (titleInput) titleInput.classList.toggle("invalid", !t);
        if (bodyInput) bodyInput.classList.toggle("invalid", !b);
        toast("标题和内容都要写一点");
        var bad = !t ? titleInput : bodyInput;
        if (bad) bad.focus();
        return;
      }
      finish({ title: t, body: b });
    };
    wrap.addEventListener("click", function (ev) {
      var t = ev.target.getAttribute("data-u02-prompt");
      if (t === "cancel") finish(null);
      else if (t === "ok") submit();
      else if (ev.target === wrap) finish(null);
    });
    [titleInput, bodyInput].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", function () {
        el.classList.remove("invalid");
      });
    });
    setTimeout(function () {
      if (titleInput) titleInput.focus();
    }, 50);
  }

  /* Album photo preview: full-screen LL4 overlay (.modal so system back
     closes it first via lumiBack). Delete is a two-step inline confirm. */
  function albumPreview(photo) {
    var existing = document.getElementById("u02albumPreview");
    if (existing) existing.remove();
    var wrap = document.createElement("div");
    wrap.id = "u02albumPreview";
    wrap.className = "modal q-photomodal";
    var dateLabel = "";
    if (photo.createdAt) {
      var d = new Date(photo.createdAt);
      if (!isNaN(d)) dateLabel = d.getFullYear() + " 年 " + (d.getMonth() + 1) + " 月 " + d.getDate() + " 日";
    }
    wrap.innerHTML =
      '<div class="q-photopreview" role="dialog" aria-modal="true" aria-label="照片预览">' +
      '<div class="q-phototop"><div class="q-photometa"><b>' + esc(photo.caption || "照片") + "</b>" +
      (dateLabel ? "<small>" + esc(dateLabel) + "</small>" : "") + "</div>" +
      '<button class="iconbtn q-photoclose" data-album="close" aria-label="关闭预览">' + ic("x") + "</button></div>" +
      '<div class="q-photostage"><img src="' + esc(photo.fullUrl || photo.thumbUrl) + '" alt="' + esc(photo.caption || "照片") + '"></div>' +
      '<div class="q-photoactions">' +
      '<button class="secondary" data-album="close">关闭</button>' +
      '<button class="q-photodelete" data-album="delete">' + ic("trash") + "删除照片</button>" +
      "</div></div>";
    mountInPhone(wrap);
    var confirming = false;
    wrap.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-album]") : null;
      var act = btn ? btn.getAttribute("data-album") : null;
      if (act === "close" || ev.target === wrap) { wrap.remove(); return; }
      if (act === "delete") {
        if (!confirming) {
          confirming = true;
          btn.classList.add("confirming");
          btn.textContent = "确认删除？文件将从本机移除";
          return;
        }
        btn.disabled = true;
        post({ type: "album", action: "delete", id: photo.id }, function (res) {
          if (res && res.ok) {
            wrap.remove();
            toast("已删除照片");
          } else {
            btn.disabled = false;
            toast("删除失败，照片未移除");
          }
        });
      }
    });
  }

  function ingestProjection(res) {
    if (!(res && res.resource)) return;
    if (window.LiquidAsync) LiquidAsync.settle(res.resource, res);
    proj[res.resource] = res;
      document.getElementById("finder")?.refreshResults();
    if (res.resource === "experience" || res.resource === "me") applyExperienceFlags();
    if (
      typeof state !== "undefined" &&
      (state.page === mapPage(res.resource) ||
        (res.resource === "today" && ["schedule","life"].includes(state.page)) ||
        (res.resource === "memory" && ["today","life"].includes(state.page)) ||
        (res.resource === "agent" && state.page === "agent") ||
        (res.resource === "studio" && state.page === "studio") ||
        (res.resource === "approvals" && state.page === "agent"))
    ) {
      safeRender(false);
    }
  }

  /** U07: cold-start only core life pages — defer Agent/Studio/Automation. */
  function requestProjection(r) {
    var sequence = window.LiquidAsync ? LiquidAsync.begin(r) : null;
    post({ type: "queryProjection", resource: r }, function (res) {
      if (window.LiquidAsync && !LiquidAsync.settle(r, res, sequence)) return;
      if (res && res.type === "projection" && res.ok !== false) ingestProjection(res);
      else {
        if (window.LiquidAsync && !LiquidAsync.get(r).cached) proj[r] = null;
      document.getElementById("finder")?.refreshResults();
        if (typeof state !== "undefined" && (state.page === mapPage(r) || (r === "today" && state.page === "schedule"))) safeRender(false);
      }
    });
  }

  function requestCore() {
    ["today", "life", "memory", "me", "experience"].forEach(function (r) {
      requestProjection(r);
    });
  }

  function requestHeavy() {
    ["agent", "approvals", "studio", "automation"].forEach(function (r) {
      requestProjection(r);
    });
  }

  function requestAll() {
    requestCore();
    setTimeout(requestHeavy, 900);
  }

  function mapPage(resource) {
    if (resource === "me") return "profile";
    return resource;
  }

  function saveScroll() {
    if (typeof state === "undefined") return;
    var screen = document.getElementById("screen") || document.querySelector(".screen");
    if (screen) scrollMap[state.page] = screen.scrollTop || 0;
  }

  function restoreScroll() {
    if (typeof state === "undefined") return;
    var screen = document.getElementById("screen") || document.querySelector(".screen");
    if (!screen) return;
    var y = scrollMap[state.page] || 0;
    requestAnimationFrame(function () {
      screen.scrollTop = y;
    });
  }

  function section(title, more, go) {
    if (typeof window.section === "function") return window.section(title, more, go);
    return (
      '<div class="section"><strong>' +
      esc(title) +
      "</strong>" +
      (more
        ? '<button class="link" data-go="' +
          esc(go || "") +
          '">' +
          esc(more) +
          "</button>"
        : "") +
      "</div>"
    );
  }

  function ic(name) {
    if (typeof window.ic === "function") return window.ic(name);
    return "";
  }

  function orb() {
    if (typeof window.orb === "function") return window.orb();
    return '<div class="orbbutton"><canvas class="orbcanvas" width="220" height="220"></canvas></div>';
  }

  function art(name) {
    if (typeof window.art === "function") return window.art(name);
    return '<div class="art"></div>';
  }

  function emptyState(title, body, actionHtml) {
    return (
      '<div class="u07-empty">' +
      '<div class="art" style="height:72px;margin:0 auto 12px;width:96px">' +
      art("tea") +
      "</div><h3>" +
      esc(title) +
      '</h3><p class="muted">' +
      esc(body) +
      "</p>" +
      (actionHtml || "") +
      "</div>"
    );
  }

  function uxStatus(kind, text) {
    return '<span class="u07-status ' + esc(kind || "busy") + '">' + esc(text || "") + "</span>";
  }

  /* ===== LL4 Quiet Intelligence renderers (real projections, no demo data) ===== */
  var ll4 = { theme: "light", intensity: 65, journal: null, module: null };
  function qOrb() {
    return '<button class="q-orbbutton" data-go="voice" aria-label="打开语音助手" style="width:100%;height:100%"><canvas class="orbcanvas q-orbcanvas"></canvas></button>';
  }
  function qHead(tag, title, sub) {
    return (
      '<div class="q-overline">' + esc(tag) + '</div><h1 class="q-display">' + title + "</h1>" +
      (sub ? '<p class="q-sub">' + esc(sub) + "</p>" : "")
    );
  }
  function qSec(title, action, go) {
    return (
      '<div class="q-sectionhead"><h2>' + esc(title) + "</h2>" +
      (action ? '<button data-go="' + esc(go || "") + '">' + esc(action) + " ›</button>" : "") +
      "</div>"
    );
  }
  function qRow(icon, title, sub, go, tail) {
    return (
      '<button class="q-listitem" data-go="' + esc(go) + '"><span class="q-liico">' + ic(icon) +
      "</span><span><b>" + esc(title) + "</b><small>" + esc(sub) + '</small></span><span class="q-tail">' +
      esc(tail || "") + ic("arrow") + "</span></button>"
    );
  }
  function qDateOverline(d) {
    var days = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
    var months = ["JANUARY","FEBRUARY","MARCH","APRIL","MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"];
    return days[d.getDay()] + " · " + d.getDate() + " " + months[d.getMonth()];
  }
  var agendaFilter = "全部";
  var assistantDraft = "";
  var planningDraft = false;
  function editableLife() {
    return window.LumiPlatform && LumiPlatform.can("capabilityWrite");
  }
  function todayItems() {
    var t = proj.today || {};
    return (t.schedules || []).map(function (s) {
      return { title: s.title, time: s.time || "日程", note: s.note, schedule: true };
    }).concat((t.todos || []).slice().sort(function (a,b) { return Number(a.done) - Number(b.done); }));
  }
  function qTaskRows(full) {
    var rows = todayItems().filter(function (x) {
      return !full || agendaFilter === "全部" || (agendaFilter === "已完成" ? x.done : !x.done);
    });
    if (!rows.length) return '<div class="day-empty">' + ic("leaf2") +
      (full && agendaFilter !== "全部" ? (agendaFilter === "已完成" ? "还没有完成的待办" : "没有待办或日程了") :
        '今天还没有安排，记下第一件小事吧。') + '</div>';
    var html = rows.slice(0, full ? rows.length : 3).map(function (x) {
      var overdue = !x.done && x.dueDate && String(x.dueDate).slice(0,10) < (proj.today.dayKey || "");
      var meta = x.schedule ? x.time : overdue ? "逾期" : x.done ? "完成" : "待办";
      var edit = !x.schedule && editableLife();
      return '<div class="q-task' + (x.done ? ' done' : '') + '"' +
        (x.schedule ? "" : ' data-todo-id="' + esc(x.id) + '"') +
        '><span class="q-tasktime">' + esc(meta) + '</span><span class="q-taskbar' +
        (overdue || x.schedule ? " gold" : "") + '"></span>' +
        (edit ? '<button class="q-taskmain" data-u02="todo-edit" aria-label="编辑待办 ' + esc(x.title) + '">' : '<span class="q-taskmain">') +
        '<b>' + esc(x.title) + '</b>' + (x.note ? '<small>' + esc(x.note) + '</small>' : '') +
        (edit ? '</button>' : '</span>') +
        (x.schedule ? '' : '<button class="q-check' + (x.done ? ' on' : '') +
        '" data-u02="todo-toggle" aria-label="' + (x.done ? '撤销完成' : '完成待办') + '：' + esc(x.title) +
        '" aria-pressed="' + !!x.done + '"><span>' + (x.done ? "✓" : "") + '</span></button>') + '</div>';
    }).join("");
    return '<div class="q-card q-agenda">' + html + '</div>' +
      (!full && rows.length > 3 ? '<button class="q-textbtn" data-go="schedule">再看 ' + (rows.length - 3) + ' 项 ›</button>' : '');
  }
  function agendaActions() {
    return '<div class="day-actions"><button data-u02="todo-add">' + ic("plus") + '记待办</button>' +
      '<button data-u02="diary-new">' + ic("book") + '写日记</button>' +
      '<button data-go="voice">' + ic("mic") + '语音</button></div>';
  }
  function renderToday() {
    var t = proj.today || {}, todos = t.todos || [];
    var done = todos.filter(function (x) { return x.done; }).length;
    var count = todos.length - done, events = (t.schedules || []).length;
    var date = new Date();
    var label = t.dateLabel || (date.getMonth()+1) + "月" + date.getDate() + "日 · 周" + "日一二三四五六"[date.getDay()];
    var latest = (proj.memory && proj.memory.diaries || [])[0];
    var summary = [events ? events + " 项日程" : "", count ? count + " 件待办" : ""].filter(Boolean).join(" · ");
    var hero = '<section class="q-hero day-sky"><div class="day-date">' + esc(label) + '</div>' +
      '<h1>' + esc(t.greeting || "你好") + '</h1><div class="day-summary">' +
      (summary || (done ? "今天的待办都完成了" : "留一点时间给自己")) + '</div>' +
      '<button class="q-heroaction" data-u02="plan-day">' + ic("spark") +
      (summary ? "和 Lumi 排计划" : "和 Lumi 聊聊") + ic("arrow") + '</button></section>';
    const picked = window.LumiNext ? LumiNext.pick(todos, t.dayKey, window.__h04Skip || []) : null;
    const next = picked ? picked.todo : todos.find(x => !x.done);
    var agenda = (next && editableLife() ? '<button class="flow-next" data-u02="focus-next"><small>下一步</small><b>' +
      esc(next.title) + '</b><small class="h04-reason">' + esc(picked ? picked.reason : "") + '</small><span>拆解行动 ›</span></button>' +
      (todos.filter(x=>!x.done).length>1 ? '<button class="h04-skip" data-u02="next-skip">换一个推荐</button>' : '') : '') + agendaActions() +
      (editableLife() ? '<button class="fp-entry" data-u02="focus">' + ic("clock") +
      '<span><b>行动清单</b><small>定个目标，分配时间，逐步完成</small></span>' + ic("arrow") + '</button>' : '') + '<section class="day-agenda">' +
      '<div class="q-sectionhead"><h2>今日安排</h2>' +
      (todos.length ? '<span class="day-progress">完成 ' + done + '/' + todos.length +
       '<progress value="' + done + '" max="' + todos.length + '" aria-label="待办完成进度"></progress></span>' : '') +
      '<button data-go="schedule">全部 ' + ic("arrow") + '</button></div>' + qTaskRows(false) + '</section>';
    var memoryStrip =
      '<div class="q-section">' + qSec("留下一点记忆", "查看全部", "memory") +
      (latest
        ? '<button class="q-listitem q-card" style="padding:12px 14px" data-u02="journal-open" data-id="' + esc(latest.id) +
          '"><span class="q-liico">' + ic("leaf2") + "</span><span><b>" + esc(latest.title) + "</b><small>" +
          esc(String(latest.body || "").slice(0, 40)) + '</small></span><span class="q-tail">' + ic("arrow") + "</span></button>"
        : '<button class="q-listitem q-card" style="padding:12px 14px" data-u02="diary-new"><span class="q-liico">' + ic("leaf2") +
          "</span><span><b>写下今天的一句话</b><small>还没有日记，从第一条开始</small></span><span class=\"q-tail\">" + ic("arrow") + "</span></button>") +
      "</div>";
    var blocks = { hero: hero, agenda: agenda, memory: memoryStrip };
    var order = ["hero", "agenda", "memory"];
    var cfg = activeConfig();
    var layout = cfg && (cfg.layouts || []).filter(function (l) { return l.page === "today"; })[0];
    if (layout && layout.components) {
      var mapped = layout.components.map(function (c) {
        var id = String(c.id || "");
        var key = /hero|orb|lumi/i.test(id) ? "hero" : /agenda|schedule|todo/i.test(id) ? "agenda" : /memory|diary|journal/i.test(id) ? "memory" : null;
        return key && !c.hidden ? key : null;
      }).filter(Boolean);
      if (layout.components.length) {
        order = Array.from(new Set(mapped)).concat(order.filter(function (k) { return mapped.indexOf(k) < 0; }));
        var hidden = layout.components.filter(function (c) { return c.hidden; }).map(function (c) { return String(c.id || ""); });
        order = order.filter(function (k) {
          return !hidden.some(function (id) {
            return (k === "hero" && /hero|orb|lumi/i.test(id)) || (k === "agenda" && /agenda|schedule|todo/i.test(id)) || (k === "memory" && /memory|diary|journal/i.test(id));
          });
        });
      }
    }
    return (
      (t.atlasPinned ? '<button class="q-listitem q-card" data-go="atlas">旅迹星球 · 我的旅行照片</button>' : '') +
      order.map(function (k) { return blocks[k]; }).join("")
    );
  }
  window.addEventListener('atlas-pin',function(){ if (proj.today) proj.today.atlasPinned = !proj.today.atlasPinned; });
  function renderLife() {
    var L = proj.life || {};
    var modules = L.modules || [];
    var cat = lifeFilter === "家庭" || lifeFilter === "健康" || lifeFilter === "兴趣" ? "全部" : lifeFilter;
    var pills = ["全部", "日常", "私人"].map(function (x) {
      return '<button class="q-pill' + (cat === x ? " active" : "") + '" data-u02="life-filter" data-filter="' + x + '">' + x + "</button>";
    }).join("") + '<button class="q-pill" data-go="layout">' + ic("settings") + "编辑</button>";
    var open = ((proj.today && proj.today.todos) || []).filter(function (x) { return !x.done; }).length;
    var diaryCount = ((proj.memory && proj.memory.diaries) || []).length;
    var tiles = "";
    if (cat !== "私人") {
      tiles +=
        '<button class="q-tile dark" data-go="schedule"><span class="q-num">' + String(open).padStart(2, "0") +
        "</span><h3>日程与待办</h3><p>" + (open ? "今天还有 " + open + " 件事项" : "今天暂无待办") + '</p><span class="q-arrow">' + ic("arrow") + "</span></button>" +
        '<button class="q-tile" data-go="memory"><span class="q-num">' + String(diaryCount).padStart(2, "0") +
        "</span><h3>生活记录</h3><p>把平凡的日子留下</p><span class=\"q-arrow\">" + ic("arrow") + "</span></button>";
    }
    tiles += modules.filter(function (m) {
      if (m.moduleId === "calendar" || m.moduleId === "studio") return false;
      var isPrivate = m.ownerScope === "user_module" || (m.displayConfig && m.displayConfig.category === "私人");
      if (cat === "私人") return isPrivate;
      if (cat === "日常") return !isPrivate;
      return true;
    }).map(function (m) {
      var avail = m.availability === "available";
      var sub = (m.displayConfig && m.displayConfig.subtitle) || "";
      var icon = { home: "home", wallet: "wallet", heart: "heart", family: "family", travel: "mountain", "travel-atlas": "mountain" }[m.moduleId] || "grid";
      return (
        '<button class="q-tile" data-u02="module" data-module="' + esc(m.moduleId) + '" data-available="' + (avail ? "1" : "0") +
        '"><span class="q-ico">' + ic(icon) + "</span><h3>" + esc(m.title) + "</h3><p>" + esc(sub) +
        (avail ? "" : (m.unavailableReason ? "" : " · 未实现")) + '</p><span class="q-arrow">' + ic("arrow") + "</span></button>"
      );
    }).join("");
    if (cat === "私人" && !modules.some(function (m) { return m.ownerScope === "user_module" || (m.displayConfig && m.displayConfig.category === "私人"); })) {
      tiles += '<div class="q-empty" style="grid-column:span 2"><h3>尚未安装私人模块</h3><p>用一句话创造属于你的功能。</p></div>';
    }
    if (cat !== "日常" && !editableLife()) {
      tiles +=
        '<button class="q-tile wide dark" data-go="studio"><span class="q-ico">' + ic("spark") +
        "</span><h3>创造一个新功能</h3><p>告诉 Lumi 你想要什么。</p><span class=\"q-arrow\">" + ic("arrow") + "</span></button>";
    }
    return (
      qHead("LIFE", "生活空间", "") +
      (editableLife() ? '<button class="fp-entry" data-go="studio">'+ic("spark")+'<span><b>创造私人工具</b><small>从一句需求开始，设计你的记录方式</small></span>'+ic("arrow")+'</button>' : '') +
      '<div class="q-pills" role="tablist" aria-label="生活分类">' + pills + '</div><div class="q-bento">' + tiles + "</div>"
    );
  }
  function renderAssistant() {
    var log = "";
    if (!chat.length && planningDraft && assistantDraft.startsWith("【行动规划】")) {
      log = qHead("FOCUS", "检查你的目标", "确认时间与限制后再发送。模型返回带分钟数的步骤后，即可打开清单。");
    } else if (!chat.length && planningDraft) {
      log = '<section class="day-brief"><div class="q-overline">TODAY · 今日计划</div>' +
        '<h1 class="q-display small">还有什么要考虑？</h1>' +
        '<p class="q-sub">点一下补充条件，也可以直接改下方草稿。</p>' +
        '<div class="day-extract">' + ["我只有 30 分钟", "先做最重要的事", "留出休息时间"].map(function (detail) {
          return '<button data-u02="plan-detail">' + detail + '</button>';
        }).join("") + '</div></section>';
    } else if (!chat.length) {
      log =
        '<div class="q-assistantintro"><div class="q-orbwrap">' + qOrb() + "</div>" +
        '<div class="q-overline">LUMI · INTELLIGENCE</div><h1>今天，我能帮你做什么？</h1>' +
        '<p class="q-sub">聊聊生活、整理思绪，<br>或把一个想法变成行动。</p></div>' +
        '<div class="q-suggestions"><button class="q-suggest flow-guide" data-u02="brief">把想法整理成需求 ' + ic("arrow") + '</button>' +
        [["calendar", "帮我安排周末的家庭活动"], ["list", "为我制定七天学习计划"], ["leaf2", "记录今天值得记住的事"]]
          .map(function (x) {
            return '<button class="q-suggest" data-u02="suggest"><span class="q-liico">' + ic(x[0]) + "</span>" + esc(x[1]) + '<span class="q-tail">' + ic("arrow") + "</span></button>";
          }).join("") +
        '</div><p class="q-micro" style="text-align:center;margin-top:14px">点选建议后可以先修改，再发送。</p>';
    } else {
      log = '<div class="q-overline">对话</div>' + chat.map(function (m, idx) {
        if (m.role === "user") return '<div class="q-userbubble">' + esc(m.text) + "</div>";
        return (
          '<div class="q-answer" data-chat-idx="' + idx + '"><div class="q-label">' + ic("chat") + "Lumi" +
          (m.streaming ? '<span class="q-badge">生成中</span>' : m.pending ? '<span class="q-badge">请求中</span>' : m.ok === false ? '<span class="q-badge warm">未能完成</span>' : "") +
          "</div>" +
          (m.pending && !m.text ? '<p class="q-sub" data-stream-status>正在请求真实模型…</p>' : "") +
          '<p data-stream-text="1">' + esc(m.text || (m.pending ? "" : "这次没有收到回复，可以重新发送。")) + '</p>' +
          (m.error ? '<p class="li-refresh" role="status">' + esc(m.error) + '</p>' : '') +
          (m.recovery ? '<button class="q-modelchip" data-u02="' + m.recovery + '">' + (m.recovery === 'connection-settings' ? '打开连接设置' : '检查模型服务') + '</button><small>诊断编号 ' + esc(m.diagnostic || '') + '</small>' : '') +
          (m.truncated && !m.streaming ? '<button class="q-modelchip" data-u02="continue-gen" style="margin-top:8px;min-height:48px">继续生成</button>' : '') +
          (m.studioProposal && m.studioProposal.ok && !m.studioProposal.done ? '<div class="q-card" style="margin-top:12px;padding:16px"><h3 style="margin:0 0 6px">创建私人模块「' + esc(m.studioProposal.displayName || "私人模块") + '」</h3><p class="q-sub" style="margin:0 0 12px">' + (m.studioProposal.checkinDays ? m.studioProposal.checkinDays + ' 天打卡计划 · 每日勾选 · 星星与连续天数自动统计。' : '确认后发布到生活页私人分类。') + '需要你确认后才会创建。</p><div style="display:flex;gap:8px"><button class="q-button" data-u02="studio-create-confirm" data-candidate="' + esc(m.studioProposal.candidateId) + '" data-module="' + esc(m.studioProposal.moduleId) + '" data-name="' + esc(m.studioProposal.displayName || "") + '" style="flex:1;min-height:52px">确认创建</button><button class="q-button secondary" data-u02="studio-create-reject" data-candidate="' + esc(m.studioProposal.candidateId) + '" style="min-height:52px">不用了</button></div></div>' : '') +
          (editableLife() && m.text && m.ok !== false && !m.pending && !m.streaming && m.text !== "（已停止）" ?
            '<div class="day-extract"><button data-u02="reply-task">' + ic("plus") + '提取待办</button>' +
            '<button data-u02="reply-diary">' + ic("book") + '存为日记</button></div>' : '') +
          (editableLife() && !m.streaming && !m.pending && m.ok !== false && LumiFocus.parse(m.text).length ?
            '<button class="fp-entry" data-u02="focus-answer">' + ic("list") + '<span><b>打开行动清单</b><small>调整用时与步骤，开始执行</small></span>' + ic("arrow") + '</button>' : '') +
          renderIntentBlocks(m) +
          (m.studioProposal && m.studioProposal.done ? '<p class="q-sub" style="margin-top:10px">私人模块已创建，到生活页「私人」分类打开。</p>' : '') +
          (m.uiPlan ? '<div class="uiplan-mount" data-uiplan-idx="' + idx + '"></div>' : "") + "</div>"
        );
      }).join("");
    }
    var busy = chatPending || chatStreaming;
    return (
      '<div class="q-assistantpage"><div class="q-pills' + (chatStreaming ? " q-stream-controls" : "") + '" style="margin:2px 0 6px">' +
      '<button class="q-pill" data-u02="history">对话历史</button>' +
      '<button class="q-pill" data-u02="new-chat">新对话</button>' +
      (chatStreaming ? '<button class="q-pill q-stream-stop" data-u02="stream-stop" aria-label="停止生成">停止</button>' : "") +
      '</div>' +
      '<div class="q-chatlog">' + log + '</div><div class="q-composer"><div class="q-prompt">' +
      '<textarea id="chatbox" rows="1" placeholder="想聊些什么？" aria-label="助手输入"></textarea><div class="q-row">' +
      '<button class="iconbtn" data-u02="attach" aria-label="添加附件">' + ic("paperclip") + "</button>" +
      '<button class="iconbtn" data-go="voice" aria-label="语音入口">' + ic("mic") + "</button>" +
      '<button class="q-modelchip" data-go="modelCenter">Lumi ' + ic("arrow") + "</button>" +
      '<button class="q-send" data-u02="send" aria-label="发送"' + (busy ? " disabled" : "") + ">" + ic("send") + "</button>" +
      "</div></div></div></div>"
    );
  }
  function qJournalRows(diaries) {
    if (!diaries.length) return '<div class="q-card q-list"><p class="q-sub" style="margin:14px 0">还没有日记。写下真实的一天，而不是示例文案。</p></div>';
    return '<div class="q-card q-list">' + diaries.map(function (d) {
      var date = d.createdAt ? new Date(d.createdAt) : null;
      var day = date && !isNaN(date) ? date.getDate() : "·";
      var mon = date && !isNaN(date) ? ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"][date.getMonth()] : "";
      return (
        '<button class="q-journal" data-u02="journal-open" data-id="' + esc(d.id) + '"><span class="q-date">' + day +
        "<small>" + mon + '</small></span><span class="q-copy"><b>' + esc(d.title) + "</b><p>" + esc(d.body) +
        '</p></span><span class="q-art">' + art("lake") + "</span></button>"
      );
    }).join("") + "</div>";
  }
  function renderMemory() {
    var M = proj.memory || {};
    var diaries = M.diaries || [];
    var now = new Date();
    var monthLabel = ["一","二","三","四","五","六","七","八","九","十","十一","十二"][now.getMonth()] + "月 · " + now.getFullYear();
    const groups = new Map();
    for (const d of diaries.slice().sort((a,b) => (Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0))) {
      const when = new Date(d.createdAt);
      const label = !d.createdAt || isNaN(when) ? "未注明日期" : when.getFullYear()+" 年 "+(when.getMonth()+1)+" 月";
      if (!groups.has(label)) groups.set(label,[]);
      groups.get(label).push(d);
    }
    var extra = "";
    if (memoryTab === "相册") {
      var album = (M.album || []).filter(function (a) { return a && a.thumbUrl; });
      var uploadBtn = '<button class="q-button q-album-upload" data-u02="album-upload">' + ic("image") + "上传照片</button>";
      extra = '<div class="q-section">' + qSec("相册", album.length ? album.length + " 张 · 仅存本机" : "仅存本机", "") + (album.length
        ? '<div class="q-albumgrid">' + album.map(function (a) {
            return '<button class="q-photo" data-u02="album-open" data-id="' + esc(a.id) + '" aria-label="查看照片 ' + esc(a.caption || "") + '"><img src="' + esc(a.thumbUrl) + '" alt="' + esc(a.caption || "照片") + '" loading="lazy"></button>';
          }).join("") + "</div>" + uploadBtn +
          '<p class="q-micro q-album-note">照片只保存在这台设备上，不会自动发给 AI。</p>'
        : '<div class="q-empty q-album-empty"><h3>还没有照片</h3><p>把值得留下的日子放进来。照片只保存在这台设备上，不会自动发给 AI。</p>' + uploadBtn + "</div>") + "</div>";
    } else if (memoryTab === "长期记忆") {
      var lt = M.longTerm || [];
      extra = '<div class="q-section">' + qSec("AI 长期记忆") + (M.longTermEnabled
        ? (lt.length ? '<div class="q-card q-list">' + lt.map(function (m) {
            return '<div class="q-listitem"><span class="q-liico">' + ic("chat") + "</span><span><b>长期记忆</b><small>" + esc(m.content) + "</small></span></div>";
          }).join("") + "</div>" : '<div class="q-empty"><h3>长期记忆已开启</h3><p>尚无条目</p></div>')
        : '<div class="q-empty"><h3>长期记忆关闭</h3><p>跨会话 AI 记忆需显式开启（默认关）</p></div>') + "</div>";
    }
    return (
      qHead("JOURNAL", "我的记忆", "") +
      '<div class="flow-memory"><b>' + diaries.length + ' 篇日记</b><button data-u02="diary-new">＋ 写日记</button></div>' +
      '<div class="q-pills">' + ["日记", "相册", "长期记忆"].map(function (x) {
        return '<button class="q-pill' + (memoryTab === x ? " active" : "") + '" data-u02="memory-tab" data-tab="' + x + '">' + x + "</button>";
      }).join("") + "</div>" +
      (memoryTab === "日记" ? (groups.size ? Array.from(groups, ([label, entries]) =>
        '<section class="q-section">' + qSec(label) + qJournalRows(entries) + '</section>').join("") :
        '<button class="fp-entry" data-u02="diary-new">写下今天想记住的一件事 ›</button>') : "") +
      extra +
      '<div class="q-section">' + qSec("记忆设置") + '<div class="q-card q-list">' +
      qRow("chat", "Lumi 可以记住什么", "查看与管理授权的个人偏好", "privacy") + "</div></div>"
    );
  }
  function renderProfile() {
    if (!phoneCallUi.loaded) setTimeout(refreshPhoneCallSettings, 0);
    var me = proj.me || {};
    var kind = me.kind || "none";
    var label = kind === "registered" ? "正式账户 · 本地空间" : kind === "guest" ? "访客体验 · 本地空间" : "尚未建立会话";
    var adv = !!uxMode.advanced;
    return (
      '<div class="q-overline">YOUR PERSONAL SPACE</div>' +
      '<div class="q-profile"><span class="q-avatar">L</span><div><h1>我的生活空间</h1><p>' + esc(label) +
      '</p></div><button class="q-chev" data-u02="open-identity" aria-label="身份中心">' + ic("arrow") + "</button></div>" +
      '<div class="q-smallgrid">' +
      '<button class="q-tile" data-go="appearance"><span class="q-ico">' + ic("palette") + "</span><h3>我的外观</h3><p>主题与生命球</p><span class=\"q-arrow\">" + ic("arrow") + "</span></button>" +
      '<button class="q-tile" data-go="layout"><span class="q-ico">' + ic("grid") + "</span><h3>空间布局</h3><p>设计自己的首页</p><span class=\"q-arrow\">" + ic("arrow") + "</span></button></div>" +
      '<div class="q-section">' + qSec("日常使用") + '<div class="q-card q-list">' +
      qRow("spark", "Lumi 的任务", "计划、审批与执行结果", "agent") +
      qRow("grid", "私人创造", "创建和管理生活功能", "studio") +
      qRow("calendar", "日程与待办", "管理每天的重要事项", "schedule") + "</div></div>" +
      '<div class="q-section">' + qSec("设置与安全") + '<div class="q-card q-list">' +
      qRow("spark", "模型服务", "选择与连接 AI 模型", "modelCenter") +
      '<button class="q-listitem" data-u02="connection-settings"><span class="q-liico">' + ic("settings") + '</span><span><b>服务连接</b><small>可信服务端地址与连接状态</small></span><span class="q-tail">' + ic("arrow") + "</span></button>" +
      qRow("shield", "手机操控", "读屏点击 · 每步确认 · 可随时停止", "control") +
      '<button class="q-listitem" data-u02="phone-dial-noconfirm" aria-pressed="' +
      (phoneCallUi.dialWithoutConfirmation ? "true" : "false") +
      '"><span class="q-liico">' + ic("phone") + '</span><span><b>拨打电话免确认</b><small>' +
      (phoneCallUi.dialWithoutConfirmation
        ? "已开启：解析到唯一号码直接拨打，不弹确认框"
        : "关闭：拨打前弹确认框，批准后才拨出") +
      '</small></span><span class="q-tail"><span class="switch' +
      (phoneCallUi.dialWithoutConfirmation ? " on" : "") + '"></span></span></button>' +
      qRow("shield", "隐私与安全", "记忆授权、数据与身份", "privacy") +
      qRow("leaf2", "关于 Lumivance", "Living Light 4.0 · 内部候选", "about") + "</div></div>" +
      '<div class="q-section"><div class="q-card q-list">' +
      '<button class="q-listitem" data-u02="open-identity"><span class="q-liico">' + ic("user") + "</span><span><b>身份中心</b><small>资料 · 会话 · 本机锁</small></span><span class=\"q-tail\">" + ic("arrow") + "</span></button>" +
      '<button class="q-listitem" data-u07="toggle-advanced" aria-pressed="' + (adv ? "true" : "false") + '"><span class="q-liico">' + ic("settings") +
      "</span><span><b>显示高级功能</b><small>任务、工坊、界面设计与诊断</small></span><span class=\"q-tail\"><span class=\"switch" + (adv ? " on" : "") + '"></span></span></button>' +
      "</div></div>" +
      (adv
        ? '<div class="q-section">' + qSec("高级功能") + '<div class="q-card q-list">' +
          qRow("palette", "界面设计工作室", "颜色 · 布局 · AI 设计", "designStudio") +
          qRow("grid", "布局工作室", "组件顺序与显隐", "layoutStudio") +
          qRow("spark", "AI 界面设计", "一句话改造界面", "aiDesigner") +
          qRow("spark", "视觉实验室", "生命球预设与质量", "visualLab") +
          qRow("mic", "开发者诊断", "音频与内部状态（非日常使用）", "audioDiag") + "</div>" +
          '<p class="q-micro" style="margin-top:12px">本机锁 ' + (me.localLockEnabled ? "已开启" : "未开启") + " · 身份状态 " + esc(me.auth || "—") + "</p></div>"
        : "")
    );
  }
  function qVoice() {
    var busy = voiceUi.state === "listening" || voiceUi.state === "thinking" || voiceUi.state === "speaking";
    var title = voiceUi.state === "listening" ? "我在听。" : voiceUi.state === "paused" ? "慢慢来。" : voiceUi.state === "thinking" ? "想一想。" : voiceUi.state === "speaking" ? "我在说。" : "随时，聊聊。";
    var wave = "";
    for (var i = 0; i < 24; i++) {
      var h = 8 + Math.abs(Math.sin(i * 0.7)) * 25;
      wave += '<i style="--h:' + h.toFixed(0) + "px;--d:" + (i * 0.06).toFixed(2) + 's"></i>';
    }
    return (
      '<div class="q-voicecontent"><div class="q-overline" style="color:#b7cbbd">LUMI VOICE</div>' +
      '<h1 class="q-display">' + title + '</h1><p class="q-sub" id="voiceCaption">' + esc(voiceUi.caption || "点击下方按钮开始。不会自动开麦。") + "</p>" +
      '<div class="q-orbwrap">' + qOrb() + '</div><div class="q-wave" id="voiceWave" aria-hidden="true" style="opacity:' + (voiceUi.state === "listening" || voiceUi.state === "speaking" ? "1" : ".25") + '">' + wave + "</div>" +
      '<p class="q-micro" style="color:#b7cbbd">状态 ' + esc(String(voiceUi.state || "idle").toUpperCase()) + " · 电平 <span id=\"voiceLevelPct\">" + Math.round((Number(voiceUi.audioLevel) || 0) * 100) + "</span>% · " + (voiceUi.cloudAsr ? "本机无系统识别：录音发往你电脑上的 Lumivance 本机转写，转写后即删除、不保存" : "原始音频不落盘") + '<br><span id="voiceTtsDiag">' + esc(voiceUi.ttsDiag || "") + "</span></p>" +
      '<div class="q-voicecontrols">' +
      (busy && voiceUi.cloudAsr && voiceUi.state === "listening"
        ? '<button data-u02="voice-stop" aria-label="取消录音">' + ic("x") + '</button><button class="end" data-u02="voice-finish" aria-label="说完了，开始转写">' + ic("check") + '</button><button data-go="assistant" aria-label="返回文字">' + ic("chat") + "</button>"
        : busy
        ? '<button data-u02="voice-pause" aria-label="暂停">' + ic("pause") + '</button><button class="end" data-u02="voice-stop" aria-label="结束语音">' + ic("x") + '</button><button data-go="assistant" aria-label="返回文字">' + ic("chat") + "</button>"
        : '<button data-go="assistant" aria-label="返回文字">' + ic("chat") + '</button><button class="end" data-u02="voice-start" aria-label="开始语音">' + ic("mic") + '</button><button data-u02="voice-pause" aria-label="暂停">' + ic("pause") + "</button>") +
      "</div></div>"
    );
  }
  function qSchedule() {
    return qHead("TODAY", "今日安排", editableLife() ? "点标题修改待办，点圆圈标记完成或撤销。" : "") +
      '<div class="q-pills day-filters">' + ["全部","待办与日程","已完成"].map(function (f) {
        return '<button class="q-pill' + (f === agendaFilter ? " active" : "") + '" data-u02="agenda-filter" aria-pressed="' +
          (f === agendaFilter) + '">' + f + '</button>';
      }).join("") + '</div>' + qTaskRows(true) + agendaActions();
  }
  function qJournal() {
    var diaries = (proj.memory && proj.memory.diaries) || [];
    var d = diaries.filter(function (x) { return String(x.id) === String(ll4.journal); })[0] || diaries[0];
    if (!d) return qHead("JOURNAL", "还没有日记", "写下真实的一天。") + '<div class="q-section"><button class="q-button q-full" data-u02="diary-new">＋ 写日记</button></div>';
    var date = d.createdAt ? new Date(d.createdAt) : null;
    var tag = date && !isNaN(date) ? qDateOverline(date) : "PRIVATE JOURNAL";
    return (
      qHead(tag, esc(d.title), "私人日记") +
      (editableLife() && String(d.body).startsWith(LumiFocus.header) && LumiFocus.parse(d.body).length ?
        '<button class="fp-entry" data-u02="focus-journal">' + ic("list") + '继续这份行动清单' + ic("arrow") + '</button>' : '') +
      '<div class="q-card" style="padding:0;overflow:hidden;margin-top:18px"><div style="height:210px">' + art("lake") +
      '</div><div style="padding:19px"><p style="font-family:Georgia,\'Noto Serif CJK SC\',serif;font-size:17px;line-height:2;margin:0;white-space:pre-wrap">' +
      esc(d.body) + "</p></div></div>" +
      (editableLife() ? '<div class="q-section" style="display:flex;gap:10px"><button class="q-button secondary" data-u02="diary-edit" data-id="' + esc(d.id) + '" style="flex:1;min-height:52px">编辑日记</button>' +
        '<button class="q-button outline" data-u02="diary-delete" data-id="' + esc(d.id) + '" style="flex:1;min-height:52px;color:#b3261e">删除日记</button></div>' : "")
    );
  }
  const toolPaint = PrivateTools.wire({
    post, toast, sheetWrap, load:loadModuleRecords,
    current:function(){
      const row=(proj.life.modules||[]).find(x=>x.moduleId===ll4.module);
      return {m:row.manifest,rows:studioUi.records?.[ll4.module]||[]};
    },
    refresh:function(){if(state.page==="studio")safeRender(true)}
  });
  const toolErrors=new Set();
  function loadModuleRecords(moduleId) {
    if (!moduleId) return;
    post({ type: "modules", action: "records", moduleId: moduleId }, function (res) {
      studioUi.records = studioUi.records || {};
      if(!Array.isArray(res?.items))toolErrors.add(moduleId);
      else {toolErrors.delete(moduleId);studioUi.records[moduleId]=res.items;}
      if (typeof state !== "undefined" && state.page === "module") safeRender(false);
    });
  }
  function qModule() {
    var modules = (proj.life && proj.life.modules) || [];
    var m = modules.filter(function (x) { return x.moduleId === ll4.module; })[0];
    if (!m) {
      return qHead("PERSONAL MODULE", "私人模块", "从生活页选择一个模块打开。") +
        '<div class="q-section"><div class="q-card q-list">' +
        modules.filter(function (x) { return x.ownerScope === "user_module"; }).map(function (x) {
          return '<button class="q-listitem" data-u02="module" data-module="' + esc(x.moduleId) + '" data-available="' + (x.availability === "available" ? "1" : "0") +
            '"><span class="q-liico">' + ic("grid") + "</span><span><b>" + esc(x.title) + "</b><small>" + esc((x.displayConfig && x.displayConfig.subtitle) || "") +
            '</small></span><span class="q-tail">' + ic("arrow") + "</span></button>";
        }).join("") + "</div></div>";
    }
    if (editableLife() && PrivateTools.info(m.manifest)) {
      if (toolErrors.has(m.moduleId)) return '<button class="q-button" data-u02="tool-retry">读取失败 · 重试</button>';
      return PrivateTools.ledger(m.manifest,studioUi.records?.[m.moduleId]) + moduleDeleteHtml(m);
    }
    var records = ((studioUi.records && studioUi.records[m.moduleId]) || []).slice();
    var checkins = records.filter(function (r) { return r.values && typeof r.values.day === "number"; })
      .sort(function (a, b) { return a.values.day - b.values.day; });
    if (checkins.length) {
      var doneCount = checkins.filter(function (r) { return r.values.done; }).length;
      var streak = 0;
      for (var si = 0; si < checkins.length; si++) {
        if (checkins[si].values.done) streak += 1; else break;
      }
      return (
        qHead("PERSONAL MODULE / 01", esc(m.title), "每天完成任务后点勾打卡，进度保存在服务端。") +
        '<div class="q-card" style="margin-top:18px"><div style="display:flex;gap:18px">' +
        '<span>⭐ <b>' + doneCount + '</b> 颗星</span><span>连续打卡 <b>' + streak + '</b> 天</span>' +
        '<span>完成 <b>' + doneCount + '/' + checkins.length + '</b></span></div></div>' +
        '<div class="q-section">' + qSec("打卡计划") +
        '<div class="q-card q-list">' + checkins.map(function (r) {
          var v = r.values || {};
          return '<div class="q-listitem"><span class="q-liico">' + (v.done ? "⭐" : ic("grid")) + '</span><span style="flex:1"><b>Day ' + esc(v.day) + '</b><small>' + esc(v.task || "") + (v.done && v.date ? ' · ' + esc(v.date) + ' 已打卡' : "") + '</small></span>' +
            '<button class="q-check' + (v.done ? " on" : "") + '" data-u02="checkin-toggle" data-module="' + esc(m.moduleId) + '" data-record="' + esc(r.id) + '" data-done="' + (v.done ? "1" : "0") + '" aria-label="打卡 Day ' + esc(v.day) + '" style="min-width:48px;min-height:48px">' + (v.done ? "✓" : "") + '</button></div>';
        }).join("") + "</div></div>" + moduleDeleteHtml(m)
      );
    }
    var features = moduleFeatures(m);
    var sorted = records.slice().sort(function (a, b) {
      return String((b.values && b.values.date) || b.createdAt || "").localeCompare(String((a.values && a.values.date) || a.createdAt || ""));
    });
    var totalAmount = records.reduce(function (sum, r) { return sum + (Number(r.values && r.values.amount) || 0); }, 0);
    function recLine(r) {
      var v = r.values || {};
      var bits = [v.place, v.date, v.amount != null && v.amount !== "" ? "¥" + v.amount : "", v.note].filter(Boolean).join(" · ");
      return '<div class="q-listitem"><span class="q-liico">' + ic("grid") + '</span><span style="flex:1"><b>' +
        esc(v.title || v.task || v.place || "记录") + "</b><small>" + esc(bits || String(r.createdAt || "").slice(0, 10)) + "</small></span></div>";
    }
    var sections = features.map(function (f) {
      var label = f.label || "";
      var body = "";
      if (/地球|足迹|地图/.test(label)) {
        body = '<p class="q-sub" style="margin:0 0 12px">在动态地球上查看城市足迹，照片保存在本机相册。</p>' +
          '<button class="q-button q-full" data-go="atlas">打开旅迹星球 · 动态地球</button>';
      } else if (/预算|花费|开支|账单/.test(label)) {
        body = '<div style="display:flex;align-items:baseline;gap:8px"><span class="q-bignum">¥' + totalAmount + '</span><span class="q-sub">累计花费 · ' + records.length + ' 条记录</span></div>' +
          (records.length ? "" : '<p class="q-micro" style="margin-top:8px">新增带金额的记录后这里自动汇总。</p>');
      } else if (/相册|照片|时间轴|历程|收藏/.test(label)) {
        body = sorted.length
          ? '<div class="q-card q-list" style="box-shadow:none">' + sorted.map(recLine).join("") + "</div>"
          : '<p class="q-sub" style="margin:0">还没有记录。新增一条带日期和地点的记录，这里会按时间排成时间轴；照片在记忆相册中管理。</p>';
      } else if (/清单|任务|待办|采购|分工/.test(label)) {
        body = sorted.length
          ? '<div class="q-card q-list" style="box-shadow:none">' + sorted.map(function (r) {
              var v = r.values || {};
              return '<div class="q-listitem"><span style="flex:1"><b>' + esc(v.title || v.task || "条目") + '</b></span>' +
                '<button class="q-check' + (v.done ? " on" : "") + '" data-u02="checkin-toggle" data-module="' + esc(m.moduleId) + '" data-record="' + esc(r.id) + '" data-done="' + (v.done ? "1" : "0") + '" aria-label="完成条目" style="min-width:48px;min-height:48px">' + (v.done ? "✓" : "") + "</button></div>";
            }).join("") + "</div>"
          : '<p class="q-sub" style="margin:0">清单还是空的，新增第一条吧。</p>';
      } else if (/统计|趋势|图表|进度/.test(label)) {
        var vals = records.map(function (r) { return Number(r.values && (r.values.value != null ? r.values.value : r.values.amount)) || 0; });
        var max = Math.max.apply(null, vals.concat([1]));
        body = records.length
          ? '<div class="q-chart" aria-hidden="true">' + vals.slice(-7).map(function (v) { return '<div style="--bar:' + Math.max(8, Math.round(v / max * 100)) + '%"></div>'; }).join("") + "</div>"
          : '<p class="q-sub" style="margin:0">暂无真实数据，新增记录后生成统计。</p>';
      } else {
        body = '<p class="q-sub" style="margin:0">' + esc(f.note || "已包含在下方记录中，新增记录即可使用。") + "</p>";
      }
      return '<div class="q-section">' + qSec(esc(label)) + '<div class="q-card">' + body + "</div></div>";
    }).join("");
    return (
      qHead("PERSONAL MODULE / 01", esc(m.title), (m.displayConfig && m.displayConfig.subtitle) || "自己的兴趣，自己的记录。") +
      '<div class="q-card" style="margin-top:18px"><div style="display:flex;align-items:center;justify-content:space-between"><span class="q-micro">记录总数</span><span class="q-badge">' + esc(m.version || "") + "</span></div>" +
      '<div style="display:flex;align-items:baseline;gap:8px;margin-top:8px"><span class="q-bignum">' + records.length + '</span><span class="q-sub">条</span></div></div>' +
      (features.length ? '<div class="q-section">' + qSec("模块功能 · " + features.map(function(f){return esc(f.label||"");}).join(" / ")) + '</div>' : '') + sections +
      '<div class="q-section">' + qSec("我的记录") +
      (records.length
        ? '<div class="q-card q-list">' + sorted.map(recLine).join("") + "</div>"
        : '<div class="q-empty"><h3>还没有记录</h3><p>点下方新建第一条真实记录。</p></div>') +
      '</div><div class="q-section"><button class="q-button q-full" data-u02="module-record-add" data-module="' + esc(m.moduleId) + '">新建记录</button></div>' +
      moduleDeleteHtml(m)
    );
  }
  function moduleFeatures(m) {
    var views = (m.manifest && m.manifest.views) || m.views || [];
    for (var i = 0; i < views.length; i++) {
      if (views[i] && views[i].type === "genui_features" && views[i].features && views[i].features.length) return views[i].features;
    }
    // Modules created before features were stored: infer from the title so
    // the detail page still matches what the module claims to be.
    var t = String(m.title || "");
    var out = [];
    if (/地球|足迹|旅行|旅游/.test(t)) out.push({ label: "动态地球足迹" }, { label: "旅行相册时间轴" }, { label: "旅行预算" });
    else if (/家庭/.test(t)) out.push({ label: "家庭日程" }, { label: "采购清单与库存" }, { label: "家庭账单" });
    else if (/健身|运动/.test(t)) out.push({ label: "训练计划打卡" }, { label: "进度统计" });
    else if (/财务|记账|预算/.test(t)) out.push({ label: "消费统计" }, { label: "预算与花费" });
    else if (/学习|课程/.test(t)) out.push({ label: "学习任务清单" }, { label: "进度统计" });
    return out;
  }
  function moduleDeleteHtml(m) {
    if (!/^personal\./.test(String(m.moduleId || ""))) return "";
    return '<div class="q-section"><button class="q-button outline q-full" data-u02="module-delete" data-module="' + esc(m.moduleId) +
      '" data-name="' + esc(m.title || "") + '" style="color:#b3261e;min-height:52px">删除这个模块</button></div>';
  }
  function qAppearance() {
    var themes = [
      ["light", "Living Light", "纸感暖白", "#f8f7f1", "#28594a"],
      ["ocean", "Deep Ocean", "深海蓝", "#f1f5f7", "#275d81"],
      ["night", "Obsidian", "静谧墨绿", "#17241f", "#b7d9bd"],
      ["gold", "Golden Hour", "暖金时刻", "#faf4e9", "#8b6535"],
    ];
    var ex = proj.experience || {};
    return (
      qHead("PERSONAL DESIGN / 01", "给生活，换一种光。", "即时预览属于你的视觉风格。") +
      '<div class="q-palettegrid">' + themes.map(function (t) {
        return '<button class="q-themechoice' + (ll4.theme === t[0] ? " selected" : "") + '" data-u02="ll4-theme" data-theme="' + t[0] +
          '" aria-pressed="' + (ll4.theme === t[0] ? "true" : "false") + '"><span class="q-sample" style="background:' + t[3] + ";color:" + t[4] +
          '"><span></span><span style="width:30%"></span><i></i></span><b>' + t[1] + "</b><small>" + t[2] + "</small></button>";
      }).join("") + "</div>" +
      '<div class="q-livepreview"><div class="q-tag">LIVE PREVIEW</div><h3>你的 Lumi。</h3><p>光效随当前主题变化。</p><div class="q-orbwrap">' + qOrb() + "</div></div>" +
      '<div class="q-section">' + qSec("动态视觉") + '<div class="q-card">' +
      '<div class="q-sliderrow"><label for="ll4Intensity">光效强度 <span id="ll4IntensityOut">' + ll4.intensity + '%</span></label><input id="ll4Intensity" type="range" min="0" max="100" value="' + ll4.intensity + '" data-u02="ll4-intensity"></div>' +
      '<div style="display:flex;align-items:center;min-height:48px"><span style="flex:1;font-size:12px">减少动效</span><button class="q-switch' + (ex.reduceMotion ? " on" : "") + '" data-u02="ll4-motion" role="switch" aria-checked="' + (ex.reduceMotion ? "true" : "false") + '" aria-label="减少动效"><i></i></button></div>' +
      '<p class="q-micro">Aurora、Minimal 等其余生命球预设保留在视觉实验室。</p></div></div>' +
      '<div class="q-section"><button class="q-button secondary q-full" data-go="layout">编辑页面布局</button>' +
      '<button class="q-button outline q-full" data-go="visualLab" style="margin-top:8px">视觉实验室（六主题预设）</button></div>'
    );
  }
  function qLayout() {
    var cfg = activeConfig();
    var layout = cfg && (cfg.layouts || []).filter(function (l) { return l.page === "today"; })[0];
    var comps = (layout && layout.components) || [
      { id: "hero", label: "Lumi 生命球" }, { id: "agenda", label: "今日安排" }, { id: "memory", label: "近期记忆" },
    ];
    return (
      qHead("PERSONAL DESIGN / 02", "你的空间，你做主。", "调整首页卡片顺序，隐藏不需要的内容。") +
      '<div class="q-section"><div class="q-card"><div style="display:flex;align-items:center;justify-content:space-between"><b style="font-size:13px">Today 首页布局</b><span class="q-badge">即时预览</span></div><div class="q-divider"></div>' +
      comps.map(function (c, i) {
        return '<div class="q-layoutitem"><span class="q-micro">' + String(i + 1).padStart(2, "0") + '</span><span style="flex:1">' + esc(c.label || c.id) +
          '</span><button class="q-mini" data-u06="layout-up" data-id="' + esc(c.id) + '" aria-label="上移" style="transform:rotate(-90deg)"' + (i === 0 ? " disabled" : "") + ">" + ic("arrow") +
          '</button><button class="q-mini" data-u06="layout-down" data-id="' + esc(c.id) + '" aria-label="下移" style="transform:rotate(90deg)"' + (i === comps.length - 1 ? " disabled" : "") + ">" + ic("arrow") +
          '</button><button class="q-switch' + (c.hidden ? "" : " on") + '" data-u06="layout-hide" data-id="' + esc(c.id) + '" role="switch" aria-checked="' + (c.hidden ? "false" : "true") + '" aria-label="显示"><i></i></button></div>';
      }).join("") + "</div></div>" +
      '<div class="q-section"><div class="q-card"><div style="display:flex;align-items:center;gap:10px"><span class="q-liico">' + ic("chat") + '</span><b style="font-size:13px">让 Lumi 帮你设计</b></div>' +
      '<label class="q-field"><textarea id="pcDesignReq" placeholder="例如：让首页更简洁，日程放到前面。">' + esc(pcUi.requirement || "") + "</textarea></label>" +
      '<button class="q-button secondary q-full" data-u06="design">预览改造方案</button>' +
      '<p class="q-micro" style="margin-top:8px">方案先进入预览，确认后才应用；不直接改正式配置。</p></div></div>' +
      '<div class="q-section"><div class="q-btnrow"><button class="q-button outline" data-u06="reset">恢复默认</button><button class="q-button" data-go="today">查看首页</button></div>' +
      '<button class="q-button secondary q-full" data-go="layoutStudio" style="margin-top:8px">完整布局工作室</button></div>'
    );
  }
  function qPrivacy() {
    var M = proj.memory || {};
    var me = proj.me || {};
    var kind = me.kind === "registered" ? "正式账户" : me.kind === "guest" ? "访客体验" : "尚未建立会话";
    return (
      qHead("YOUR DATA / YOUR CHOICE", "隐私，由你掌握。", "清楚知道 Lumi 能使用哪些信息。") +
      '<div class="q-section"><div class="q-card"><div style="display:flex;gap:12px;align-items:center"><span class="q-liico">' + ic("shield") +
      '</span><span><b style="font-size:13px">私人空间</b><p class="q-sub" style="margin:3px 0 0">' + esc(kind) + " · 数据分区展示，不自动混合上传</p></span></div></div></div>" +
      '<div class="q-section">' + qSec("AI 数据授权") + '<div class="q-card">' +
      '<div style="display:flex;align-items:center;min-height:50px"><span style="flex:1"><b style="font-size:13px">长期记忆</b><span class="q-micro" style="display:block;margin-top:3px">允许使用已授权的个人偏好</span></span>' +
      '<span class="q-badge' + (M.longTermEnabled ? "" : " warm") + '">' + (M.longTermEnabled ? "已开启" : "已关闭") + "</span></div>" +
      '<div class="q-divider"></div><p class="q-sub" style="margin:0">' +
      (M.longTermEnabled ? "已开启长期记忆；条目在记忆页时间轴逐条可见。" : "长期记忆默认关闭；开启需显式授权。") +
      '</p><button class="q-button secondary q-full" data-go="memory" style="margin-top:12px">查看记忆条目</button></div></div>' +
      '<div class="q-section">' + qSec("账户与安全") + '<div class="q-card q-list">' +
      '<button class="q-listitem" data-u02="open-identity"><span class="q-liico">' + ic("user") + "</span><span><b>身份与账户</b><small>" + esc(kind) + '</small></span><span class="q-tail">' + ic("arrow") + "</span></button>" +
      '<button class="q-listitem" data-u02="open-identity"><span class="q-liico">' + ic("shield") + "</span><span><b>本机安全锁</b><small>" + (me.localLockEnabled ? "已开启 · 真机能力以设备为准" : "未开启 · 在身份中心设置") + '</small></span><span class="q-tail">' + ic("arrow") + "</span></button>" +
      '<button class="q-listitem" data-u02="open-identity-devices"><span class="q-liico">' + ic("shield") + "</span><span><b>数据与权限</b><small>会话、导出与删除在身份中心处理</small></span><span class=\"q-tail\">" + ic("arrow") + "</span></button>" +
      "</div></div>"
    );
  }
  function qWelcome() {
    return (
      '<div class="q-welcome"><div class="q-overline">LUMIVANCE / LIVING LIGHT</div>' +
      '<div class="q-orbwrap">' + qOrb() + '</div><h1 class="q-display">生活，本就<br>值得温柔以待。</h1>' +
      '<p class="q-sub">一个属于你的私人智能生活空间。<br>从今天开始，按自己的方式生活。</p>' +
      '<button class="q-button" data-u02="open-identity">无需注册，开始体验</button>' +
      '<button class="q-button outline" data-u02="open-identity">邮箱登录 / 注册</button>' +
      '<p class="q-micro" style="margin-top:14px">访客与邮箱认证在安全身份入口完成。</p></div>'
    );
  }
  function qWrap(tag, title, sub, inner) {
    var stripped = String(inner || "")
      .replace(/<div class="eyebrow">[^<]*<\/div>/, "")
      .replace(/<h1[^>]*>[\s\S]*?<\/h1>/, "")
      .replace(/<div class="muted">[^<]*<\/div>/, "");
    return qHead(tag, title, sub) + '<div class="q-section">' + stripped + "</div>";
  }

  function rowGo(icon, title, sub, go) {
    return (
      '<button class="row" data-go="' +
      esc(go) +
      '">' +
      ic(icon) +
      '<div class="grow"><strong>' +
      esc(title) +
      '</strong><div class="muted">' +
      esc(sub) +
      "</div></div>" +
      ic("arrow") +
      "</button>"
    );
  }


  function refreshPhoneCallSettings() {
    post({ type: "phoneCallSettings", action: "get" }, function (res) {
      if (res && res.type === "phoneCallSettings") {
        phoneCallUi = {
          loaded: true,
          dialWithoutConfirmation: !!res.dialWithoutConfirmation,
        };
        if (typeof state !== "undefined" && state.page === "profile") safeRender(false);
      }
    });
  }
  function refreshControl() {
    post({ type: "phoneControl", action: "status" }, function (res) {
      if (res && res.type === "phoneControlStatus") {
        controlUi = Object.assign(controlUi, res, { loaded: true });
        if (typeof state !== "undefined" && state.page === "control") safeRender(false);
      }
    });
  }
  function renderControl() {
    if (!controlUi.loaded) setTimeout(refreshControl, 0);
    var running = ["awaiting_plan", "awaiting_step", "executing"].indexOf(controlUi.state) !== -1;
    var statusLine = !controlUi.enabled
      ? "尚未开启"
      : controlUi.paused ? "已暂停"
      : running ? "任务进行中" : "已开启，等待任务";
    var plan = (controlUi.plan || []).map(function (step, i) {
      var cls = i < controlUi.stepIndex ? "done" : i === controlUi.stepIndex && running ? "now" : "";
      return '<div class="q-controlstep ' + cls + '"><span>' + (i + 1) + '</span><p>' + esc(step) + "</p></div>";
    }).join("");
    var audit = (controlUi.audit || []).slice(0, 20).map(function (a) {
      return '<div class="q-listitem"><span class="q-liico">' + ic("list") + '</span><span><b>' +
        esc(a.action || "") + " · " + esc(a.result || "") + "</b><small>" +
        esc(String(a.ts || "").replace("T", " ").slice(0, 19)) + " · " + esc(a.detail || "") +
        "</small></span></div>";
    }).join("");
    return (
      qHead("PHONE CONTROL", "让 Lumi 替你操作。", "你提要求，它读屏、拆步骤、每一步经你确认后执行。") +
      '<div class="q-section"><div class="q-card q-controlhero">' +
      '<div class="q-controlorb" aria-hidden="true"></div><div><h3>' + esc(statusLine) + "</h3><p>" +
      esc(controlUi.message || "默认关闭。开启后也只在你提出任务时读屏，不在后台偷看。") + "</p></div></div></div>" +
      '<div class="q-section"><div class="q-card q-list">' +
      '<div class="q-listitem"><span class="q-liico">' + ic("shield") + '</span><span><b>无障碍服务</b><small>' +
      (controlUi.enabled ? "已在系统设置中开启" : "需要在系统无障碍设置里手动开启") + '</small></span><span class="q-tail">' +
      (controlUi.enabled ? "已开启" : "未开启") + "</span></div>" +
      '<div class="q-listitem"><span class="q-liico">' + ic("pause") + '</span><span><b>暂停操控</b><small>暂停后 Lumi 不再读屏或点击</small></span>' +
      '<button class="q-pill' + (controlUi.paused ? " active" : "") + '" data-u02="control-pause">' +
      (controlUi.paused ? "恢复" : "暂停") + "</button></div></div>" +
      '<button class="q-button q-full" data-u02="control-settings" style="margin-top:12px">' +
      (controlUi.enabled ? "去系统设置管理" : "去开启无障碍服务") + "</button>" +
      (running ? '<button class="q-button q-controlstop q-full" data-u02="control-stop" style="margin-top:10px">停止当前任务</button>' : "") +
      "</div>" +
      (plan ? '<div class="q-section">' + qSec("当前任务计划") + '<div class="q-card">' + plan + "</div></div>" : "") +
      '<div class="q-section">' + qSec("安全边界") + '<div class="q-card q-list">' +
      '<div class="q-listitem"><span class="q-liico">' + ic("shield") + '</span><span><b>每一步都要你确认</b><small>计划先确认，之后每一步再确认；拒绝或停止立即终止</small></span></div>' +
      '<div class="q-listitem"><span class="q-liico">' + ic("lock") + '</span><span><b>密码与支付不碰</b><small>密码、验证码不读不填；支付确认不点；银行与支付应用只看不操作</small></span></div>' +
      '<div class="q-listitem"><span class="q-liico">' + ic("shield") + '</span><span><b>读屏不出设备</b><small>界面文字只在本机理解，手机号等先打码；不截屏、不读通知</small></span></div>' +
      "</div></div>" +
      '<div class="q-section">' + qSec("试试这样说") + '<div class="q-card">' +
      '<p class="q-controlsample">「打开设置，然后点击 Wi-Fi」</p>' +
      '<p class="q-controlsample">「打开微信，给妈妈发消息说我晚点回」</p>' +
      '<p class="q-micro">在助手页说或打字都可以。看不懂的界面它会停下来问你，不会乱点。</p>' +
      '<button class="q-button secondary q-full" data-go="assistant" style="margin-top:12px">去助手页提要求</button></div></div>' +
      '<div class="q-section">' + qSec("操作记录") + '<div class="q-card q-list">' +
      (audit || '<div class="q-empty"><h3>还没有记录</h3><p>每次操控的每一步都会记在这里，只存在本机。</p></div>') +
      "</div>" +
      (audit ? '<button class="q-button secondary q-full" data-u02="control-clear-audit" style="margin-top:12px">清空操作记录</button>' : "") +
      '<button class="q-button secondary q-full" data-u02="control-refresh" style="margin-top:10px">刷新状态</button></div>'
    );
  }
  function installRenderers() {
    if (typeof renderers === "undefined") return false;
    renderers.today = renderToday;
    renderers.life = renderLife;
    renderers.atlas = function () { return '<travel-atlas></travel-atlas>'; };
    window.atlasRequest = function (action, fields) { return new Promise(function(resolve) { post(Object.assign({type:'travelAtlas', action:action}, fields),resolve); }); };
    renderers.assistant = renderAssistant;
    renderers.memory = renderMemory;
    renderers.profile = renderProfile;
    renderers.voice = qVoice;
    renderers.schedule = qSchedule;
    renderers.journal = qJournal;
    renderers.module = qModule;
    renderers.appearance = qAppearance;
    renderers.layout = qLayout;
    renderers.privacy = qPrivacy;
    renderers.welcome = qWelcome;
    renderers.modelCenter = renderModelCenter;
    renderers.control = renderControl;
    return true;
  }

  function renderAudioDiag() {
    var d = audioDiagUi;
    var rmsPct = Math.round((Number(d.rms) || 0) * 100);
    return (
      '<div class="eyebrow">INTERNAL · AUDIO DIAG</div><h1>音频诊断</h1>' +
      '<p class="muted">仅测试用。不默认录音、不保存原始 PCM、不展示凭证。与 Visual Lab 模拟隔离。</p>' +
      '<div class="card" style="margin:12px 0">' +
      "<div><strong>麦克风授权</strong> · " +
      esc(String(d.micPermission)) +
      "</div><div class=\"muted\">采集=" +
      esc(d.captureStatus || "") +
      " · " +
      esc(String(d.sampleRate || 0)) +
      "Hz · ch=" +
      esc(String(d.channelCount || 0)) +
      " · pcmValid=" +
      esc(String(!!d.pcmValid)) +
      " · frames=" +
      esc(String(d.frames || 0)) +
      '</div><div style="height:10px;border-radius:999px;background:rgba(0,0,0,.08);margin:10px 0;overflow:hidden">' +
      '<div id="diagRmsBar" style="height:100%;width:' +
      rmsPct +
      '%;background:linear-gradient(90deg,#6db39a,#3d7a64)"></div></div>' +
      "<div>RMS " +
      rmsPct +
      "%</div></div>" +
      '<div class="card" style="margin:12px 0"><div><strong>ASR</strong> available=' +
      esc(String(d.asrAvailable)) +
      " · " +
      esc(d.asrStatus || "") +
      '</div><div class="muted">partial: ' +
      esc(d.asrPartial || "—") +
      "</div><div>final: " +
      esc(d.asrFinal || "—") +
      "</div></div>" +
      '<div class="card" style="margin:12px 0"><div><strong>TTS</strong> ready=' +
      esc(String(d.ttsReady)) +
      " · " +
      esc(d.ttsStatus || "") +
      '</div><div class="muted">focus=' +
      esc(d.audioFocus || "") +
      "</div></div>" +
      (d.lastError
        ? '<div class="note" style="color:#a33">最近错误：' + esc(d.lastError) + "</div>"
        : "") +
      '<div class="prompt-actions" style="flex-wrap:wrap;gap:8px;margin-top:12px">' +
      '<button class="primary" data-u02="adiag-capture">1. 采集 PCM</button>' +
      '<button class="secondary" data-u02="adiag-stop-capture">停止采集</button>' +
      '<button class="primary" data-u02="adiag-asr">2. ASR</button>' +
      '<button class="secondary" data-u02="adiag-stop-asr">停止 ASR</button>' +
      '<button class="primary" data-u02="adiag-tts">3. TTS</button>' +
      '<button class="secondary" data-u02="adiag-stop-tts">停止 TTS</button>' +
      '<button class="secondary" data-u02="adiag-refresh">刷新</button>' +
      '<button class="secondary" data-u02="adiag-release">释放</button>' +
      "</div>" +
      '<p class="note">分类提示：A 宿主麦路由 · B 权限 · C AudioRecord 能量 · D SpeechRecognizer · E ASR 网络 · F TTS 引擎 · G 应用代码</p>' +
      '<button class="secondary" style="width:100%;margin-top:10px" data-go="profile">返回我的</button>'
    );
  }

  function applyAudioDiag(res) {
    if (!res) return;
    [
      "micPermission",
      "captureStatus",
      "sampleRate",
      "channelCount",
      "pcmValid",
      "frames",
      "rms",
      "asrAvailable",
      "asrStatus",
      "asrPartial",
      "asrFinal",
      "ttsReady",
      "ttsStatus",
      "audioFocus",
      "lastError",
      "classificationHints",
    ].forEach(function (k) {
      if (res[k] !== undefined && res[k] !== null) audioDiagUi[k] = res[k];
    });
    if (typeof res.audioLevel === "number") audioDiagUi.rms = res.audioLevel;
    var bar = document.getElementById("diagRmsBar");
    if (bar) bar.style.width = Math.round((Number(audioDiagUi.rms) || 0) * 100) + "%";
    if (audioDiagUi.captureStatus === "recording" || audioDiagUi.asrStatus === "listening") {
      publishLumiVoice("LISTENING", audioDiagUi.rms);
    }
  }

  function renderModelCenter() {
    var body = "";
    if (modelCenter.loading) {
      body = '<div class="muted">' + uxStatus("busy", "加载中") + " 正在读取可用的 AI 服务…</div>";
    } else if (modelCenter.error) {
      body =
        emptyState(
          "暂时无法打开模型服务",
          friendlyError(modelCenter.error, modelCenter.error) + " 密钥不会出现在本页。",
        );
    } else if (!modelCenter.data) {
      body = emptyState(
        "还没有加载 AI 服务列表",
        "点击下方刷新。需要有效登录；密钥只保存在安全区域，不会显示在这里。",
      );
    } else {
      var d = modelCenter.data;
      var rows = "";
      if (d.system) {
        rows += providerRow(d.system, true);
      }
      var list = d.providers || [];
      for (var i = 0; i < list.length; i++) rows += providerRow(list[i], false);
      if (!rows) {
        rows = emptyState(
          "还没有可选择的 AI 服务",
          "请先在服务端完成配置。这里只显示是否已配置密钥，不会显示密钥内容。",
        );
      } else {
        rows = '<div class="q-card q-list">' + rows + "</div>";
      }
      body = rows;
    }
    return (
      qHead("LUMI / MODEL SERVICE", "选择你的智能。", "你可以使用自己的模型服务。") +
      '<div class="q-section">' +
      body +
      '<div style="margin-top:14px;display:flex;gap:8px">' +
      '<button class="primary" data-u02="model-refresh" style="flex:1">刷新服务列表</button>' +
      '<button class="secondary" data-go="profile">返回</button></div></div>' +
      '<div class="q-section">' + qSec("连接新服务") + '<div class="q-card"><label class="q-field">服务商<select disabled><option>以服务端已配置为准</option></select></label>' +
      '<label class="q-field">API Key</label><button class="q-button secondary q-full" data-u02="native-model-settings">' + ic("shield") + ' 打开安全录入</button>' +
      '<p class="q-micro" style="margin-top:10px">真实 API Key 只走原生安全界面，不进入 Web 层。</p></div></div>' +
      (uxMode.advanced
        ? '<p class="note">开发者：只读代理 /v1/ai/center/* · hasApiKey 布尔值</p>'
        : "")
    );
  }

  function providerRow(p, isSystem) {
    var route = modelCenter.route;
    var active = !!(route && route.ok && route.providerId === p.id);
    var badge = active ? "✓ 使用中" : (p.hasApiKey ? "已连接" : "未连接");
    var sub = esc(p.kind || "模型服务") + (isSystem ? " · 系统默认" : "") +
      (active && route.model ? " · " + esc(route.model) : "") +
      (p.enabled === false ? " · disabled" : "");
    return (
      '<div class="q-listitem"><span class="q-liico">' + ic("chat") + '</span><span><b>' +
      esc(p.label || p.id || "provider") +
      "</b><small>" + sub +
      '</small></span><span class="q-tail"><span class="q-badge' + ((p.hasApiKey || active) ? "" : " warm") + '">' + badge + "</span></span></div>"
    );
  }

  function safeRender(scrollTop) {
    // The assistant input may contain the next message while a stream finishes.
    // A render replaces the screen DOM, so carry the unsent text across it.
    var oldChatbox = document.getElementById("chatbox");
    var draft = oldChatbox ? {
      value: oldChatbox.value,
      start: oldChatbox.selectionStart,
      end: oldChatbox.selectionEnd,
      direction: oldChatbox.selectionDirection,
      focused: document.activeElement === oldChatbox,
      scrollTop: oldChatbox.scrollTop,
    } : null;
    saveScroll();
    if (typeof render === "function") {
      try {
        render(!!scrollTop);
      } catch (e) { try{var el=document.getElementById("screen"); el.textContent="页面暂时无法显示，请切换标签后重试。";}catch(_){} }
    }
    restoreScroll();
    wireDom();
    var newChatbox = draft && document.getElementById("chatbox");
    if (newChatbox) {
      newChatbox.value = draft.value;
      newChatbox.style.height = "auto";
      newChatbox.style.height = Math.min(140, newChatbox.scrollHeight) + "px";
      if (draft.focused) newChatbox.focus({ preventScroll: true });
      if (typeof draft.start === "number" && typeof draft.end === "number") {
        newChatbox.setSelectionRange(draft.start, draft.end, draft.direction || "none");
      }
      newChatbox.scrollTop = draft.scrollTop;
    }
    mountUiPlans();
    if (typeof startCanvas === "function") {
      try {
        startCanvas();
      } catch (e) {}
    }
  }

  var UI_PLAN_TYPES = {
    TextBlock: "Text",
    Text: "Text",
    ListBlock: "List",
    List: "List",
    TableBlock: "Table",
    Table: "Table",
    BudgetTable: "Budget",
    Budget: "Budget",
    TimelineBlock: "Timeline",
    Timeline: "Timeline",
    StatCard: "Stat",
    Stat: "Stat",
    ButtonBlock: "Button",
    Button: "Button",
  };

  function hasRenderablePlan(plan) {
    return plan && Array.isArray(plan.components) && plan.components.some(function (node) {
      return node && Object.prototype.hasOwnProperty.call(UI_PLAN_TYPES, node.type);
    });
  }

  function mountUiPlans() {
    document.querySelectorAll("[data-uiplan-idx]").forEach(function (host) {
      if (host.__u02plan) return;
      host.__u02plan = true;
      var idx = Number(host.getAttribute("data-uiplan-idx"));
      var msg = chat[idx];
      if (!msg || !msg.uiPlan) return;
      renderUiPlanSafe(host, msg.uiPlan);
    });
  }

  /** Safe uiPlan render: createElement/textContent only — never model HTML via innerHTML. */
  function renderUiPlanSafe(host, plan) {
    while (host.firstChild) host.removeChild(host.firstChild);
    var comps = (plan && plan.components) || [];
    for (var i = 0; i < comps.length; i++) {
      var c = comps[i] || {};
      var kind = Object.prototype.hasOwnProperty.call(UI_PLAN_TYPES, c.type) && UI_PLAN_TYPES[c.type];
      if (!kind) continue;
      var props = c.props || {};
      var card = document.createElement("div");
      card.className = "block";
      card.style.marginTop = "10px";
      var title = document.createElement("div");
      title.className = "muted";
      title.textContent = kind;
      card.appendChild(title);
      if (kind === "Text") {
        var p = document.createElement("p");
        p.textContent = String(props.text || "");
        card.appendChild(p);
      } else if (kind === "List") {
        var ul = document.createElement("ul");
        var items = props.items || [];
        for (var j = 0; j < items.length; j++) {
          var li = document.createElement("li");
          li.textContent = typeof items[j] === "string" ? items[j] : String((items[j] && items[j].title) || items[j] || "");
          ul.appendChild(li);
        }
        card.appendChild(ul);
      } else if (kind === "Table" || kind === "Budget") {
        var table = document.createElement("div");
        var rows = props.rows || props.items || [];
        if (props.currency || props.totalEstimate != null) {
          var head = document.createElement("div");
          head.textContent =
            "预算估算 " +
            (props.currency || "") +
            (props.totalEstimate != null ? " · 合计 " + props.totalEstimate : "");
          table.appendChild(head);
        }
        for (var r = 0; r < rows.length; r++) {
          var row = rows[r] || {};
          var line = document.createElement("div");
          line.className = "muted";
          if (typeof row === "string") {
            line.textContent = row;
          } else {
            line.textContent =
              String(row.item || row.label || row.title || "") +
              (row.amount != null ? " · " + row.amount : "") +
              (row.confidence ? " (" + row.confidence + ")" : "");
          }
          table.appendChild(line);
        }
        card.appendChild(table);
      } else if (kind === "Timeline") {
        var tl = document.createElement("div");
        var titems = props.items || [];
        for (var t = 0; t < titems.length; t++) {
          var it = titems[t] || {};
          var tlRow = document.createElement("div");
          tlRow.className = "row";
          var grow = document.createElement("div");
          grow.className = "grow";
          var strong = document.createElement("strong");
          strong.textContent = String(it.title || "");
          var muted = document.createElement("div");
          muted.className = "muted";
          muted.textContent = String(it.time || it.when || "");
          grow.appendChild(strong);
          grow.appendChild(muted);
          tlRow.appendChild(grow);
          tl.appendChild(tlRow);
        }
        card.appendChild(tl);
      } else if (kind === "Stat") {
        var stat = document.createElement("div");
        var lab = document.createElement("div");
        lab.className = "muted";
        lab.textContent = String(props.label || "统计");
        var val = document.createElement("strong");
        val.style.fontSize = "22px";
        val.textContent = String(props.value != null ? props.value : "—");
        var note = document.createElement("div");
        note.className = "muted";
        note.textContent = String(props.note || "");
        stat.appendChild(lab);
        stat.appendChild(val);
        if (props.note) stat.appendChild(note);
        card.appendChild(stat);
      } else if (kind === "Button") {
        var btn = document.createElement("button");
        btn.className = "secondary";
        btn.type = "button";
        btn.textContent = String(props.label || "操作");
        var action = c.action || {};
        var cap = action.capabilityId || action.actionId || "";
        if (cap) {
          btn.setAttribute("data-u02", "uiplan-action");
          btn.setAttribute("data-capability", String(cap).slice(0, 96));
          btn.setAttribute("data-params", JSON.stringify(action.params || {}));
        } else {
          btn.disabled = true;
        }
        card.appendChild(btn);
      }
      host.appendChild(card);
    }
  }

  // Drafts live only for this shell/session. Never send private tasks on navigation.
  function planToday() {
    var items = todayItems().filter(function (x) { return !x.done; });
    if (!items.length) { goTo("assistant"); return; }
    if (chatPending || chatStreaming || assistantDraft.trim()) {
      goTo("assistant");
      toast("请先处理当前对话或草稿，再安排今天");
      return;
    }
    var wrap = sheetWrap("dayPicker", "今天想安排哪些事？",
      '<p class="sheet-note">只把勾选的标题和时间放入草稿。点发送后，内容才会交给模型。</p>' +
      '<div class="day-options">' + items.map(function (x,i) {
        return '<label><input type="checkbox" value="' + i + '"><span>' +
          esc((x.time ? x.time + "  " : "") + x.title) + '</span></label>';
      }).join("") + '</div>');
    var ok = wrap.querySelector('[data-u02-prompt="ok"]');
    ok.textContent = "生成草稿";
    ok.disabled = true;
    wrap.onchange = function () { ok.disabled = !wrap.querySelector("input:checked"); };
    wrap.onclick = function (event) {
      var action = event.target.dataset.u02Prompt;
      if (action === "cancel" || event.target === wrap) return LiquidSheets.close(wrap);
      if (action !== "ok") return;
      var selected = Array.from(wrap.querySelectorAll("input:checked"));
      if (!selected.length) return;
      planningDraft = true;
      assistantDraft = "请按优先级安排今天，保留固定时间，给出第一步。以下仅是事项名称：\n" +
        selected.map(function (el) {
          var x = items[Number(el.value)];
          return "• " + (x.time ? x.time + " " : "") + x.title;
        }).join("\n");
      wrap.remove();
      goTo("assistant");
      var box = document.getElementById("chatbox");
      if (box) {
        var screen = document.getElementById("screen");
        requestAnimationFrame(function () {
          if (!box.isConnected) return;
          screen.scrollTop = chat.length ? screen.scrollHeight : 0;
        });
      }
    };
  }
  function submitLife(id, params) {
    post({ type:"capabilityIntent", capabilityId:id, params:params }, function (res) {
      if (!res || res.status !== "pending_approval") toast("未确认提交结果，请先检查记录和连接");
    });
  }
  function taskEditor(todo, reply) {
    var lines = String(reply || "").split(/\r?\n/).map(function (s) {
      return s.replace(/^\s*(?:[-*•] |\d+[.)、]\s*)/, "").trim();
    }).filter(Boolean);
    var wrap = sheetWrap("u02prompt", todo ? "编辑待办" : "新建待办",
      '<label class="sheet-label" for="u02promptInput">待办标题</label>' +
      '<textarea id="u02promptInput" class="input" rows="2" placeholder="例如：下班后去取快递"></textarea>' +
      (lines.length > 1 ? '<p class="sheet-note">从回答里选一句，也可以直接修改。</p><div class="day-options">' +
      lines.slice(0,30).map(function (line,i) {
        return '<button data-line="' + i + '">' + esc(line) + '</button>';
      }).join("") + '</div>' : '') +
      (todo ? '<button class="q-textbtn" data-u02-prompt="delete" style="color:#b3261e">删除这条待办</button>' : ''));
    var input = wrap.querySelector("textarea");
    input.defaultValue = input.value = todo ? todo.title : lines[0] || "";
    wrap.querySelector('[data-u02-prompt="ok"]').textContent = "提交确认";
    var sent = false;
    wrap.onclick = function (e) {
      if (sent) return;
      var act = e.target.dataset.u02Prompt;
      if (e.target.dataset.line != null) input.value = lines[Number(e.target.dataset.line)];
      if (act === "cancel" || e.target === wrap) return LiquidSheets.close(wrap);
      if (act === "delete" && todo) {
        sent = true;
        LiquidSheets.close(wrap);
        submitLife("todo.delete", {id:todo.id});
        return;
      }
      if (act !== "ok") return;
      var title = input.value.trim();
      if (!title || title.length > 200) { toast("标题请填写 1 到 200 个字"); input.focus(); return; }
      sent = true;
      LiquidSheets.close(wrap);
      if (todo && title === todo.title) return;
      submitLife(todo ? "todo.update" : "todo.create", todo ? {id:todo.id,title:title} : {title:title});
    };
    if (!reply) input.focus();
  }
  function openFinder() {
    const modal = document.createElement("div");
    modal.className = "modal";
    modal.id = "finder";
    modal.innerHTML = '<section class="sheet" role="dialog" aria-label="搜索生活记录" aria-modal="true">' +
      '<div class="find-line"><input data-find-query type="search" autocomplete="off" aria-label="搜索生活记录" placeholder="搜待办、日记正文或工具"><button>取消</button></div>' +
      '<div class="find-tabs"></div><small role="status"></small><div class="find-items"></div></section>';
    mountInPhone(modal);
    const input = modal.querySelector("input");
    const list = modal.querySelector(".find-items");
    const tabs = modal.querySelector(".find-tabs");
    const status = modal.querySelector("small");
    let category = "全部", limit = 20;
    function close() {
      modal.remove();
      document.querySelector('[data-u02="find"]')?.focus({preventScroll:true});
    }
    modal.querySelector("button").onclick = close;
    modal.onclick = e => { if (e.target === modal) close(); };
    const norm = s => String(s || "").normalize("NFKC").toLowerCase().trim();
    function refresh() {
      const terms = norm(input.value).split(/\s+/);
      const hits = [];
      function add(kind, title, extra, hint, open) {
        if (category !== "全部" && category !== kind) return;
        const text = norm(title + " " + (extra || ""));
        if (terms.every(t => text.includes(t))) hits.push({kind,title,hint,open});
      }
      for (const t of proj.today?.todos || [])
        add("待办", t.title, t.note, t.done ? "已完成" : "待完成", () => taskEditor(t));
      for (const d of proj.memory?.diaries || []) {
        const when = d.createdAt ? new Date(d.createdAt) : null;
        add("日记", d.title, d.body, when && !isNaN(when) ? when.getFullYear() + "-" + String(when.getMonth()+1).padStart(2,"0") + "-" + String(when.getDate()).padStart(2,"0") : "", () => {
          ll4.journal = String(d.id); goTo("journal");
        });
      }
      for (const m of proj.life?.modules || []) {
        if (m.availability !== "available") continue;
        add("工具", m.title, [m.displayConfig?.subtitle].concat(((studioUi.records||{})[m.moduleId]||[]).flatMap(r=>Object.values(r.values||{}))).join(" "), "", () => {
          if (m.moduleId === "calendar") return goTo("schedule");
          if (m.moduleId === "studio") return goTo("studio");
          if (m.moduleId === "travel-atlas") return goTo("atlas");
          ll4.module = m.moduleId; loadModuleRecords(m.moduleId); goTo("module");
        });
      }
      hits.sort((a,b) => Number(norm(b.title).startsWith(terms[0])) - Number(norm(a.title).startsWith(terms[0])));
      status.textContent = hits.length ? "已载入的记录中找到 " + hits.length + " 项" : "当前记录中没有匹配项，试试其他关键词";
      list.replaceChildren();
      for (const hit of hits.slice(0,limit)) {
        const button = document.createElement("button");
        button.innerHTML = "<span>" + hit.kind + "</span><b>" + esc(hit.title) + "</b><small>" + esc(hit.hint) + "</small>" + ic("arrow");
        button.onclick = () => { close(); hit.open(); };
        list.append(button);
      }
      if (hits.length > limit) {
        const more = document.createElement("button");
        more.textContent = "再显示 20 项";
        more.onclick = () => { limit += 20; refresh(); };
        list.append(more);
      }
    }
    modal.refreshResults = refresh;
    for (const name of ["全部","待办","日记","工具"]) {
      const tab = document.createElement("button");
      tab.textContent = name;
      tab.setAttribute("aria-pressed", name === category);
      tab.onclick = () => {
        category = name;
        for (const b of tabs.children) b.setAttribute("aria-pressed", b === tab);
        input.oninput();
      };
      tabs.append(tab);
    }
    input.oninput = () => { limit = 20; refresh(); list.scrollTop = 0; };
    refresh();
    input.focus();
  }

  function wireDom() {
    toolPaint();
    document.querySelectorAll("[data-u02]").forEach(function (el) {
      if (el.__u02) return;
      el.__u02 = true;
      el.addEventListener("click", function (ev) {
        if (["history","new-chat","chat-new"].includes(el.dataset.u02)) {
          ev.preventDefault();
          if (chatPending || chatStreaming) return;
          var history = el.dataset.u02 === "history";
          post({ type: "chatHistory", action: history ? "list" : "new" }, function (res) {
            if (!res || !res.ok) { toast("请先连接服务端访客空间"); return; }
            if (!history) {
              chat.length = 0; planningDraft = false; assistantDraft = ""; pendingPhoneTarget = false;
              var newChatbox = document.getElementById("chatbox");
              if (newChatbox) newChatbox.value = "";
              safeRender(false);
              return;
            }
            var items = res.items || [];
            if (!items.length) { toast("还没有对话历史"); return; }
            var modal = document.createElement("div");
            modal.className = "modal";
            var panel = document.createElement("div");
            panel.className = "sheet";
            panel.setAttribute("role", "dialog");
            panel.setAttribute("aria-modal", "true");
            panel.setAttribute("aria-label", "对话历史");
            panel.innerHTML =
              '<div class="sheet-grab" aria-hidden="true"></div><h2>对话历史</h2>';
            modal.appendChild(panel);
            var close = document.createElement("button");
            close.className = "secondary sheet-close";
            close.textContent = "关闭";
            close.onclick = function () { modal.remove(); };
            items.forEach(function (item) {
              var button = document.createElement("button");
              button.className = "secondary sheet-listitem";
              button.textContent = (item.title || "对话") + " " + (item.updatedAt || "").replace("T", " ");
              button.onclick = function () {
                post({ type: "chatHistory", action: "open", id: item.id }, function (result) {
                  if (!result || !result.ok) { toast("无法打开对话"); return; }
                  chat.length = 0; planningDraft = false; assistantDraft = ""; pendingPhoneTarget = false;
                  (result.messages || []).forEach(function (message) { chat.push(message); });
                  var openedChatbox = document.getElementById("chatbox");
                  if (openedChatbox) openedChatbox.value = "";
                  modal.remove();
                  safeRender(false);
                });
              };
              panel.appendChild(button);
            });
            panel.appendChild(close);
            modal.addEventListener("click", function (ev) {
              if (ev.target === modal) modal.remove();
            });
            mountInPhone(modal);
          });
          return;
        }
        if (el.dataset.u02 === "connection-settings" || el.dataset.u02 === "native-model-settings") {
          ev.preventDefault();
          post({ type: el.dataset.u02 === "connection-settings" ? "openConnectionSettings" : "openModelSettings" });
          return;
        }
        var act = el.getAttribute("data-u02");
        if (act === "find") return openFinder();
        if (act === "phone-dial-noconfirm") {
          var setDialNoConfirm = function (enabled) {
            post(
              { type: "phoneCallSettings", action: "set", enabled: enabled },
              function (res) {
                if (res && res.type === "phoneCallSettings") {
                  phoneCallUi = {
                    loaded: true,
                    dialWithoutConfirmation: !!res.dialWithoutConfirmation,
                  };
                  toast(
                    phoneCallUi.dialWithoutConfirmation
                      ? "已开启免确认拨打"
                      : "已关闭免确认，拨打前会弹确认框",
                  );
                  safeRender(false);
                } else {
                  toast("设置没有保存，请重试");
                }
              },
            );
          };
          if (phoneCallUi.dialWithoutConfirmation) {
            setDialNoConfirm(false);
          } else {
            var wrap = sheetWrap(
              "u02phoneNoConfirm",
              "开启免确认拨打？",
              '<p class="sheet-note">开启后，说「给妈妈打电话」会直接拨出，不再弹确认框。' +
                "如果名字说错、语音识别错误，或通讯录里存错了号码，电话会直接打给别人，" +
                "也可能产生通话费用。紧急和付费号码仍会被拦截，同名多个号码仍会让你选。" +
                "随时可以回来关闭。</p>",
            );
            var okBtn = wrap.querySelector('[data-u02-prompt="ok"]');
            if (okBtn) okBtn.textContent = "开启免确认";
            var doneSheet = false;
            wrap.addEventListener("click", function (ev2) {
              var t2 = ev2.target.getAttribute("data-u02-prompt");
              if (doneSheet) return;
              if (t2 === "ok") { doneSheet = true; wrap.remove(); setDialNoConfirm(true); }
              else if (t2 === "cancel" || ev2.target === wrap) { doneSheet = true; wrap.remove(); }
            });
          }
        } else if (act === "control-settings") {
          post({ type: "phoneControl", action: "openSettings" }, function (res) {
            toast((res && res.message) || "在系统设置里找到「Lumi 手机操控」并开启");
          });
        } else if (act === "control-pause") {
          post({ type: "phoneControl", action: controlUi.paused ? "resume" : "pause" }, function (res) {
            if (res && res.type === "phoneControlStatus") {
              controlUi = Object.assign(controlUi, res, { loaded: true });
              toast(controlUi.paused ? "手机操控已暂停" : "手机操控已恢复");
              safeRender(false);
            }
          });
        } else if (act === "control-stop") {
          post({ type: "phoneControl", action: "stop" }, function () { toast("已停止任务"); refreshControl(); });
        } else if (act === "control-refresh") {
          refreshControl(); toast("正在刷新");
        } else if (act === "control-clear-audit") {
          post({ type: "phoneControl", action: "clearAudit" }, function (res) {
            if (res && res.type === "phoneControlStatus") {
              controlUi = Object.assign(controlUi, res, { loaded: true }); safeRender(false);
            }
            toast("操作记录已清空");
          });
        } else if (act === "intent-answer") {
          var draftBox = document.getElementById("chatbox");
          if (draftBox && draftBox.value.trim()) { toast("请先处理输入框中的草稿"); return; }
          if (el.disabled) return;
          var card = el.closest ? el.closest(".q-card") : null;
          if (card) card.querySelectorAll('[data-u02="intent-answer"]').forEach(function (b) { b.disabled = true; b.style.opacity = b === el ? "1" : ".45"; });
          el.disabled = true; el.textContent = "✓ " + el.textContent;
          var ans = el.getAttribute("data-answer") || "";
          var ta2 = document.getElementById("chatbox");
          if (ta2 && ans) { ta2.value = ans; sendChat(); }
        } else if (act === "studio-create-confirm") {
          post(
            {
              type: "capabilityIntent",
              capabilityId: "module.publish",
              params: {
                moduleId: el.getAttribute("data-module") || "",
                candidateId: el.getAttribute("data-candidate") || "",
                displayName: el.getAttribute("data-name") || "",
              },
            },
            function (res) {
              if (res && res.ok === false) toast("创建请求未通过校验");
              else toast("请在确认弹窗中批准创建模块");
            },
          );
        } else if (act === "studio-create-reject") {
          post({ type: "studio", action: "reject", candidateId: el.getAttribute("data-candidate") || "" }, function () {
            chat.forEach(function (m) { if (m.studioProposal) m.studioProposal.done = true; });
            toast("已取消创建");
            safeRender(false);
          });
        } else if (act === "checkin-toggle") {
          var mid2 = el.getAttribute("data-module") || "";
          var rid = el.getAttribute("data-record") || "";
          var nextDone = el.getAttribute("data-done") !== "1";
          post(
            { type: "modules", action: "updateRecord", moduleId: mid2, recordId: rid, values: { done: nextDone, date: new Date().toISOString().slice(0, 10) } },
            function (res) {
              if (res && res.ok === false) { toast(res.message || "打卡失败"); return; }
              var recs = (studioUi.records && studioUi.records[mid2]) || [];
              recs.forEach(function (r) { if (String(r.id) === rid) { r.values = r.values || {}; r.values.done = nextDone; } });
              toast(nextDone ? "打卡成功 ⭐" : "已取消打卡");
              safeRender(false);
            },
          );
        } else if (act === "module-delete") {
          var delId = el.getAttribute("data-module") || "";
          var delName = el.getAttribute("data-name") || "这个模块";
          var wrap2 = sheetWrap("u02moduleDelete", "删除「" + delName + "」？",
            '<p class="sheet-note">模块和它的全部记录都会被删除，无法恢复。其他模块和数据不受影响。</p>');
          var okBtn2 = wrap2.querySelector('[data-u02-prompt="ok"]');
          if (okBtn2) okBtn2.textContent = "确认删除";
          var doneDel = false;
          wrap2.addEventListener("click", function (ev3) {
            var t3 = ev3.target.getAttribute("data-u02-prompt");
            if (doneDel) return;
            if (t3 === "ok") {
              doneDel = true; wrap2.remove();
              post({ type: "modules", action: "uninstall", moduleId: delId, deleteData: true }, function (res) {
                if (res && res.ok === false) { toast("删除失败，请重试"); return; }
                if (proj.life && proj.life.modules) proj.life.modules = proj.life.modules.filter(function (x) { return x.moduleId !== delId; });
                if (studioUi.records) delete studioUi.records[delId];
                toast("模块已删除");
                requestProjection("life");
                if (typeof goTo === "function") goTo("life"); else safeRender(false);
              });
            } else if (t3 === "cancel" || ev3.target === wrap2) { doneDel = true; wrap2.remove(); }
          });
        } else if (act === "module-record-add") {
          var addId = el.getAttribute("data-module") || "";
          promptSheet("新建记录", "例如：杭州 · 西湖", function (title) {
            if (!title) return;
            var values = { title: title, date: new Date().toISOString().slice(0, 10) };
            post({ type: "modules", action: "createRecord", moduleId: addId, values: values }, function (res) {
              if (res && res.ok === false) { toast(res.message || "新增失败，请重试"); return; }
              toast("记录已新增");
              loadModuleRecords(addId);
            });
          });
        } else if (act === "plan-detail") {
          var planBox = document.getElementById("chatbox");
          if (planBox && !planBox.value.includes(el.textContent)) {
            planBox.value += "\n" + el.textContent + "。";
            planBox.dispatchEvent(new Event("input"));
            planBox.scrollTop = planBox.scrollHeight;
          }
        } else if (act === "next-skip") {
          const cur = window.LumiNext ? (LumiNext.pick(proj.today?.todos||[], proj.today?.dayKey, window.__h04Skip||[])||{}).todo : null;
          if (cur) { window.__h04Skip = (window.__h04Skip||[]).concat([cur.id]); safeRender(false); }
        } else if (["focus","focus-answer","focus-journal","focus-next"].includes(act) && editableLife()) {
          var source = {};
          if (act === "focus-next") {
            const next = (window.LumiNext ? (LumiNext.pick(proj.today?.todos||[], proj.today?.dayKey, window.__h04Skip||[])||{}).todo : null) || proj.today?.todos?.find(x => !x.done);
            if (!next) return;
            source = {title:next.title,body:next.note || ""};
          }
          if (act === "focus-journal") source = proj.memory.diaries.find(function(d){return String(d.id) === String(ll4.journal);}) || {};
          if (act === "focus-answer") {
            var at = Number(el.closest("[data-chat-idx]").dataset.chatIdx);
            var request = String(chat[at-1] && chat[at-1].text || "");
            source = {body:chat[at].text, minutes:Number((request.match(/\n可用时间：(\d+) 分钟/)||[])[1]), title:request.split("\n")[0].replace(/^【行动规划】目标：/,"").slice(0,80)};
          }
          LumiFocus.open({wrap:sheetWrap,close:LiquidSheets.close,toast:toast,submit:submitLife,
            minutes:source.minutes,title:source.title,text:source.body,draft:function(prompt){
              if (chatPending || chatStreaming || assistantDraft.trim() || state.page === "assistant") {
                toast("请先处理当前草稿，或从今天页创建新计划"); return false;
              }
              assistantDraft = prompt;
              planningDraft = true;
              goTo("assistant");
              return true;
            }});
        } else if (act === "tool-retry") {
          loadModuleRecords(ll4.module);
        } else if (act === "plan-day") {
          planToday();
        } else if (act === "agenda-filter") {
          agendaFilter = el.textContent;
          safeRender(false);
        } else if (act === "reply-task" || act === "reply-diary") {
          var index = Number(el.closest("[data-chat-idx]").dataset.chatIdx);
          var text = chat[index].text;
          if (act === "reply-task") taskEditor(null, text);
          else diarySheet(function (entry) {
            if (entry) submitLife("diary.create", entry);
          }, { title: String(chat[index-1] && chat[index-1].text || "与 Lumi 的对话").slice(0,60), body:text });
        } else if (act === "todo-toggle" || act === "todo-edit") {
          var row = el.closest("[data-todo-id]");
          var todo = row && (proj.today.todos || []).find(function (x) { return String(x.id) === row.dataset.todoId; });
          if (!todo) return;
          if (act === "todo-edit") taskEditor(todo);
          else submitLife("todo.update", {id:todo.id, done:!todo.done});
        } else if (act === "todo-del") {
          var row2 = el.closest("[data-todo-id]");
          if (!row2) return;
          post(
            {
              type: "capabilityIntent",
              capabilityId: "todo.delete",
              params: { id: row2.getAttribute("data-todo-id") },
            },
            function () {
              toast("已提交审批：删除待办");
            },
          );
        } else if (act === "todo-add") {
          taskEditor(null);
        } else if (act === "life-filter") {
          lifeFilter = el.getAttribute("data-filter") || "全部";
          safeRender(false);
        } else if (act === "module") {
          var avail = el.getAttribute("data-available") === "1";
          var mid = el.getAttribute("data-module");
          if (mid === "travel-atlas" && avail) { goTo("atlas"); return; }
          if (avail) { ll4.module = mid; loadModuleRecords(mid); if (typeof goTo === "function") goTo("module"); }
          else {
            var mm = ((proj.life && proj.life.modules) || []).filter(function (x) { return x.moduleId === mid; })[0];
            toast((mm && mm.unavailableReason) || ("模块尚未实现：" + mid));
          }
        } else if (act === "memory-tab") {
          memoryTab = el.getAttribute("data-tab") || "日记";
          safeRender(false);
        } else if (act === "album-upload") {
          post({ type: "album", action: "pick" }, function (res) {
            if (!res || res.ok === false) toast("未打开相册选择器");
          });
        } else if (act === "album-open") {
          var albumItems = (proj.memory && proj.memory.album) || [];
          var photo = null;
          for (var ai = 0; ai < albumItems.length; ai++) {
            if (albumItems[ai].id === el.getAttribute("data-id")) photo = albumItems[ai];
          }
          if (photo) albumPreview(photo);
        } else if (act === "diary-new") {
          diarySheet(function (entry) { if (entry) submitLife("diary.create", entry); });
        } else if (act === "diary-edit" || act === "diary-delete") {
          var diary = ((proj.memory && proj.memory.diaries) || []).find(function (x) { return String(x.id) === el.getAttribute("data-id"); });
          if (!diary) { toast("这篇日记已不在当前记录中"); return; }
          if (act === "diary-delete") submitLife("diary.delete", {id: diary.id});
          else diarySheet(function (entry) {
            if (entry && (entry.title !== diary.title || entry.body !== diary.body))
              submitLife("diary.update", {id: diary.id, title: entry.title, body: entry.body});
          }, {title: diary.title, body: diary.body}, "编辑日记");
        } else if (act === "open-identity") {
          post({ type: "openIdentity" });
        } else if (act === "open-identity-devices") {
          post({ type: "openIdentity" });
        } else if (act === "brief") {
          const box = document.getElementById("chatbox");
          const sheet = sheetWrap("brief","一起理清需求",["想完成什么？","时间、预算或其他限制","希望得到什么形式的结果？"].map((label,i) =>
            '<label class="sheet-label">'+label+'<input class="input" maxlength="400" placeholder="'+["例如，安排周末亲子活动","例如，半天内，预算 300 元","例如，两套行程和费用对比"][i]+'"></label>').join(""));
          sheet.querySelector('[data-u02-prompt=ok]').textContent = "加入草稿";
          sheet.onclick = e => {
            if (e.target.dataset.u02Prompt === "cancel") return LiquidSheets.close(sheet);
            if (e.target.dataset.u02Prompt !== "ok") return;
            const fields = Array.from(sheet.querySelectorAll("input"));
            if (!fields[0].value.trim()) return fields[0].focus();
            const target = document.getElementById("chatbox");
            if (!target) return;
            target.value = [target.value,...fields.map((f,i) => f.value.trim() && ["目标：","限制：","输出："][i]+f.value.trim())].filter(Boolean).join("\n");
            target.dispatchEvent(new Event("input"));
            LiquidSheets.close(sheet);
            target.focus();
          };
        } else if (act === "suggest") {
          var box = document.getElementById("chatbox");
          if (box && !box.value.trim()) {
            box.value = el.textContent || "";
            box.dispatchEvent(new Event("input"));
            box.focus();
          } else toast("已保留当前草稿");
        } else if (act === "attach") {
          toast("选择附件前请确认：文件将进入你配置的模型服务商处理范围");
          post({ type: "pickAttachment", mime: "image/*" }, function (res) {
            if (!res || res.ok === false) {
              toast((res && res.code) || "未打开附件选择器");
            }
          });
        } else if (act === "send") {
          sendChat();
        } else if (act === "stream-stop") {
          stopStream();
        } else if (act === "continue-gen") {
          var cbox = document.getElementById("chatbox");
          if (cbox && cbox.value.trim()) { toast("请先处理输入框中的草稿"); return; }
          if (cbox) { cbox.value = "请从刚才中断处继续，不要重复已写内容"; sendChat(); }
        } else if (act === "voice-start") {
          toast("将请求麦克风权限：仅用于本会话听写，不保存原始音频");
          var vAction = voiceUi.state === "paused" ? "resume" : "start";
          post({ type: "voiceSession", action: vAction }, function (res) {
            applyVoiceState(res);
            toast((res && res.caption) || (res && res.state) || "语音会话");
            if (typeof state !== "undefined" && state.page === "voice") safeRender(false);
          });
        } else if (act === "voice-stop") {
          post({ type: "voiceSession", action: "stop" }, function (res) {
            applyVoiceState(res);
            if (typeof state !== "undefined" && state.page === "voice") safeRender(false);
          });
        } else if (act === "voice-finish") {
          post({ type: "voiceSession", action: "finish" }, function (res) {
            applyVoiceState(res);
            if (typeof state !== "undefined" && state.page === "voice") safeRender(false);
          });
        } else if (act === "voice-pause") {
          post({ type: "voiceSession", action: "pause" }, function (res) {
            applyVoiceState(res);
            if (typeof state !== "undefined" && state.page === "voice") safeRender(false);
          });
        } else if (act === "model-refresh") {
          refreshModelCenter();
        } else if (act === "adiag-capture") {
          toast("将请求麦克风权限：仅用于诊断采集，不保存原始音频");
          post({ type: "audioDiag", action: "startCapture" }, function (res) {
            applyAudioDiag(res);
            if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
          });
        } else if (act === "adiag-stop-capture") {
          post({ type: "audioDiag", action: "stopCapture" }, function (res) {
            applyAudioDiag(res);
            publishLumiVoice("IDLE", 0);
            if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
          });
        } else if (act === "adiag-asr") {
          toast("ASR 诊断：依赖系统识别服务");
          post({ type: "audioDiag", action: "startAsr" }, function (res) {
            applyAudioDiag(res);
            if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
          });
        } else if (act === "adiag-stop-asr") {
          post({ type: "audioDiag", action: "stopAsr" }, function (res) {
            applyAudioDiag(res);
            if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
          });
        } else if (act === "adiag-tts") {
          post(
            { type: "audioDiag", action: "speak", text: "这是 Lumivance 中文语音合成诊断。" },
            function (res) {
              applyAudioDiag(res);
              if (res && res.ttsStatus === "speaking") publishLumiVoice("SPEAKING", 0);
              if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
            },
          );
        } else if (act === "adiag-stop-tts") {
          post({ type: "audioDiag", action: "stopTts" }, function (res) {
            applyAudioDiag(res);
            publishLumiVoice("IDLE", 0);
            if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
          });
        } else if (act === "adiag-refresh") {
          post({ type: "audioDiag", action: "query" }, function (res) {
            applyAudioDiag(res);
            if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
          });
        } else if (act === "adiag-release") {
          post({ type: "audioDiag", action: "release" }, function (res) {
            applyAudioDiag(res);
            publishLumiVoice("IDLE", 0);
            if (typeof state !== "undefined" && state.page === "audioDiag") safeRender(false);
          });
        } else if (act === "chat-new") {
          chat = [];
          safeRender(false);
          toast("已开始新对话");
        } else if (act === "journal-open") {
          ll4.journal = el.getAttribute("data-id");
          if (typeof goTo === "function") goTo("journal");
        } else if (act === "ll4-theme") {
          ll4.theme = el.getAttribute("data-theme") || "light";
          var phoneEl = document.getElementById("phone");
          if (phoneEl) {
            if (ll4.theme === "light") phoneEl.removeAttribute("data-ll4-theme");
            else phoneEl.setAttribute("data-ll4-theme", ll4.theme);
          }
          if (typeof state !== "undefined") state.theme = ll4.theme === "night" ? "dark" : "light";
          if (window.LumiEngine && LumiEngine.applyPreset) {
            LumiEngine.applyPreset({ light: "livingLight", ocean: "deepOcean", night: "obsidian", gold: "goldenHour" }[ll4.theme] || "livingLight");
          }
          safeRender(false);
        } else if (act === "ll4-motion") {
          if (typeof state !== "undefined") state.motion = !state.motion;
          document.body.classList.toggle("u02-reduce", typeof state !== "undefined" && !state.motion);
          if (window.LumiEngine && LumiEngine.setConfig) LumiEngine.setConfig({ reduceMotion: typeof state !== "undefined" && !state.motion }, false);
          safeRender(false);
        } else if (act === "ll4-intensity") {
          /* handled via input listener below */
        } else if (act === "module-open") {
          ll4.module = el.getAttribute("data-module");
          loadModuleRecords(ll4.module);
          if (typeof goTo === "function") goTo("module");
        } else if (act === "uiplan-action") {
          var capId = el.getAttribute("data-capability") || "";
          var params = {};
          try {
            params = JSON.parse(el.getAttribute("data-params") || "{}");
          } catch (e) {}
          if (!capId) return;
          post(
            { type: "capabilityIntent", capabilityId: capId, params: params },
            function () {
              toast("已提交审批：" + capId);
            },
          );
        } else if (act === "lumi-preset") {
          if (window.LumiEngine) LumiEngine.applyPreset(el.getAttribute("data-preset"));
          toast("已应用预设（本地预览）");
          safeRender(false);
        } else if (act === "lumi-sim-state") {
          var st = el.getAttribute("data-state") || "IDLE";
          if (window.LumiEngine) {
            if (["LISTENING", "SPEAKING", "THINKING", "PAUSED", "IDLE", "OFFLINE"].indexOf(st) >= 0) {
              LumiEngine.simVoice(st, st === "LISTENING" || st === "SPEAKING" ? 0.55 : null);
            } else {
              LumiEngine.simTask(st);
            }
          }
          toast("SIMULATION · " + st);
        } else if (act === "lumi-quality") {
          if (window.LumiEngine) LumiEngine.setConfig({ quality: el.getAttribute("data-q") }, true);
          toast("质量 · " + el.getAttribute("data-q"));
          safeRender(false);
        } else if (act === "lumi-reset") {
          if (window.LumiEngine) LumiEngine.resetDefaults();
          toast("已恢复默认视觉参数");
          safeRender(false);
        } else if (act === "lumi-audio") {
          /* handled via input listener */
        }
      });
    });
    var audio = document.getElementById("lumiAudio");
    if (audio && !audio.__u02) {
      audio.__u02 = true;
      audio.addEventListener("input", function () {
        var v = Number(audio.value || 0) / 100;
        var out = document.getElementById("lumiAudioOut");
        if (out) out.textContent = Math.round(v * 100) + "%";
        if (window.LumiEngine) {
          LumiEngine.setConfig({ _simAudio: v }, false);
          LumiEngine.simVoice("LISTENING", v);
        }
      });
    }
    var ta = document.getElementById("chatbox");
    if (ta && !ta.__u02) {
      ta.__u02 = true;
      if (assistantDraft) {
        ta.value = assistantDraft;
        assistantDraft = "";
        ta.style.height = Math.min(140, ta.scrollHeight) + "px";
      }
      ta.addEventListener("input", function () {
        if (!ta.value.trim()) planningDraft = false;
        ta.style.height = "auto";
        ta.style.height = Math.min(140, ta.scrollHeight) + "px";
      });
    }
    var inten = document.getElementById("ll4Intensity");
    if (inten && !inten.__ll4) {
      inten.__ll4 = true;
      inten.addEventListener("input", function () {
        ll4.intensity = Number(inten.value || 65);
        var out = document.getElementById("ll4IntensityOut");
        if (out) out.textContent = ll4.intensity + "%";
        if (typeof state !== "undefined") state.strength = ll4.intensity;
        if (window.LumiEngine && LumiEngine.setConfig) LumiEngine.setConfig({ intensity: ll4.intensity / 65 }, false);
      });
    }
    wireU05();
    wireU06();
    wireU07();
  }

  function wireU07() {
    document.querySelectorAll("[data-u07]").forEach(function (el) {
      if (el.__u07) return;
      el.__u07 = true;
      el.addEventListener("click", function () {
        var act = el.getAttribute("data-u07");
        if (act === "toggle-advanced") {
          uxMode.advanced = !uxMode.advanced;
          toast(uxMode.advanced ? "已显示高级功能" : "已回到简洁模式", "ok");
          safeRender(false);
        }
      });
    });
  }

  function wireU06() {
    document.querySelectorAll("[data-u06]").forEach(function (el) {
      if (el.__u06) return;
      el.__u06 = true;
      el.addEventListener("click", function () {
        var act = el.getAttribute("data-u06");
        var id = el.getAttribute("data-id");
        if (act === "load") return pcLoad();
        if (act === "mode") {
          pcUi.mode = el.getAttribute("data-mode") || "simple";
          safeRender(false);
          return;
        }
        if (act === "preset") {
          pcUi.busy = true;
          safeRender(false);
          post(
            { type: "personalConfig", action: "preset", presetId: id },
            function (res) {
              pcUi.busy = false;
              if (res && res.applied) {
                pcUi.applied = res.applied;
                pcUi.draft = null;
                toast("已应用官方预设 · " + id);
                applyExperienceFlags();
              } else toast((res && (res.message || res.code)) || "预设失败");
              safeRender(false);
            },
          );
          return;
        }
        if (act === "draft-color") {
          var key = el.getAttribute("data-key");
          var val = el.getAttribute("data-val");
          var base = JSON.parse(JSON.stringify(activeConfig() || {}));
          base.colors = base.colors || {};
          base.colors[key] = val;
          pcUi.undo.push(pcUi.draft);
          pcUi.busy = true;
          post({ type: "personalConfig", action: "saveDraft", patch: { colors: base.colors, themePresetId: null } }, function (res) {
            pcUi.busy = false;
            if (res && res.draft) {
              pcUi.draft = res.draft;
              applyExperienceFlags();
              toast("预览色已更新（未应用）");
            }
            safeRender(false);
          });
          return;
        }
        if (act === "apply") {
          pcUi.busy = true;
          post({ type: "personalConfig", action: "apply", name: "u06-apply" }, function (res) {
            pcUi.busy = false;
            if (res && res.applied) {
              pcUi.applied = res.applied;
              pcUi.draft = null;
              pcUi.design = null;
              toast("配置已应用 · v" + res.applied.version);
              applyExperienceFlags();
            } else toast((res && (res.message || res.code)) || "应用失败");
            safeRender(false);
          });
          return;
        }
        if (act === "cancel") {
          post({ type: "personalConfig", action: "cancelDraft" }, function (res) {
            pcUi.draft = null;
            pcUi.design = null;
            if (res && res.applied) pcUi.applied = res.applied;
            applyExperienceFlags();
            toast("已取消预览");
            safeRender(false);
          });
          return;
        }
        if (act === "reset") {
          post({ type: "personalConfig", action: "reset" }, function (res) {
            if (res && res.applied) {
              pcUi.applied = res.applied;
              pcUi.draft = null;
              applyExperienceFlags();
              toast("已恢复官方默认");
            }
            safeRender(false);
          });
          return;
        }
        if (act === "design") {
          var req = (document.getElementById("pcDesignReq") || {}).value || pcUi.requirement;
          pcUi.requirement = String(req || "").trim();
          if (!pcUi.requirement) return toast("请描述设计需求");
          pcUi.busy = true;
          safeRender(false);
          post(
            { type: "personalConfig", action: "design", requirement: pcUi.requirement },
            function (res) {
              pcUi.busy = false;
              if (!res || res.ok === false) {
                pcUi.error = (res && (res.message || res.code)) || "设计失败";
                toast(pcUi.error);
              } else {
                pcUi.design = res;
                pcUi.draft = res.preview || res.draft || pcUi.draft;
                applyExperienceFlags();
                toast("设计方案 · " + (res.generationSource || "heuristic"));
              }
              safeRender(false);
            },
          );
          return;
        }
        if (act === "history") {
          post({ type: "personalConfig", action: "history" }, function (res) {
            pcUi.history = (res && res.items) || [];
            safeRender(false);
          });
          return;
        }
        if (act === "restore") {
          post({ type: "personalConfig", action: "restore", snapshotId: id }, function (res) {
            if (res && res.applied) {
              pcUi.applied = res.applied;
              pcUi.draft = null;
              applyExperienceFlags();
              toast("已回滚历史版本");
            } else toast("回滚失败");
            safeRender(false);
          });
          return;
        }
        if (act === "export") {
          post({ type: "personalConfig", action: "exportPack", name: "U06 Theme" }, function (res) {
            pcUi.pack = res && res.pack;
            toast(pcUi.pack ? "主题包已导出（无密钥）" : "导出失败");
            safeRender(false);
          });
          return;
        }
        if (act === "import") {
          if (!pcUi.pack) return toast("先导出或粘贴主题包");
          post(
            { type: "personalConfig", action: "importPack", pack: pcUi.pack, apply: false },
            function (res) {
              if (res && res.config) {
                pcUi.draft = res.config;
                applyExperienceFlags();
                toast("主题包已进入预览");
              } else toast((res && (res.message || res.code)) || "导入拒绝");
              safeRender(false);
            },
          );
          return;
        }
        if (act === "save-theme") {
          promptSheet("私人主题名称", "我的主题", function (name) {
            if (!name) return;
            post({ type: "personalConfig", action: "saveTheme", name: name }, function (res) {
              toast(res && res.id ? "已保存私人主题" : "保存失败");
              post({ type: "personalConfig", action: "themes" }, function (t) {
                pcUi.themes = (t && t.items) || [];
                safeRender(false);
              });
            });
          });
          return;
        }
        if (act === "layout-hide") {
          var cfg = JSON.parse(JSON.stringify(activeConfig() || {}));
          var page = pcUi.editPage || "today";
          cfg.layouts = (cfg.layouts || []).map(function (l) {
            if (l.page !== page) return l;
            return {
              page: l.page,
              components: (l.components || []).map(function (c) {
                return c.id === id ? Object.assign({}, c, { hidden: true }) : c;
              }),
            };
          });
          post({ type: "personalConfig", action: "saveDraft", patch: { layouts: cfg.layouts } }, function (res) {
            if (res && res.draft) pcUi.draft = res.draft;
            toast("组件已隐藏（预览）");
            safeRender(false);
          });
          return;
        }
        if (act === "layout-up" || act === "layout-down") {
          var cfg2 = JSON.parse(JSON.stringify(activeConfig() || {}));
          var page2 = pcUi.editPage || "today";
          cfg2.layouts = (cfg2.layouts || []).map(function (l) {
            if (l.page !== page2) return l;
            var comps = (l.components || []).slice();
            var ix = comps.findIndex(function (c) {
              return c.id === id;
            });
            if (ix < 0) return l;
            var j = act === "layout-up" ? ix - 1 : ix + 1;
            if (j < 0 || j >= comps.length) return l;
            var tmp = comps[ix];
            comps[ix] = comps[j];
            comps[j] = tmp;
            return { page: l.page, components: comps };
          });
          post({ type: "personalConfig", action: "saveDraft", patch: { layouts: cfg2.layouts } }, function (res) {
            if (res && res.draft) pcUi.draft = res.draft;
            safeRender(false);
          });
          return;
        }
        if (act === "module-pin") {
          var cur = activeConfig() || { modulePreferences: { pinned: [], hidden: [], favorites: [], order: [] } };
          var pinned = (cur.modulePreferences && cur.modulePreferences.pinned) || [];
          if (pinned.indexOf(id) < 0) pinned = pinned.concat([id]);
          post(
            {
              type: "personalConfig",
              action: "saveDraft",
              patch: { modulePreferences: Object.assign({}, cur.modulePreferences, { pinned: pinned }) },
            },
            function (res) {
              if (res && res.draft) pcUi.draft = res.draft;
              toast("已固定模块（预览）");
              safeRender(false);
            },
          );
          return;
        }
        if (act === "module-hide") {
          var cur2 = activeConfig() || { modulePreferences: { hidden: [] } };
          var hidden = ((cur2.modulePreferences && cur2.modulePreferences.hidden) || []).concat([id]);
          post(
            {
              type: "personalConfig",
              action: "saveDraft",
              patch: { modulePreferences: Object.assign({}, cur2.modulePreferences, { hidden: hidden }) },
            },
            function (res) {
              if (res && res.draft) pcUi.draft = res.draft;
              toast("已隐藏模块（非删除）");
              safeRender(false);
            },
          );
        }
      });
    });
    document.querySelectorAll("[data-u06-range]").forEach(function (el) {
      if (el.__u06r) return;
      el.__u06r = true;
      el.addEventListener("change", function () {
        var path = el.getAttribute("data-u06-range");
        var v = Number(el.value);
        var patch = {};
        if (path === "orb.sizeScale") patch = { orb: Object.assign({}, (activeConfig() || {}).orb, { sizeScale: v / 100 }) };
        if (path === "orb.aurora") patch = { orb: Object.assign({}, (activeConfig() || {}).orb, { aurora: v / 100 }) };
        if (path === "orb.breath") patch = { orb: Object.assign({}, (activeConfig() || {}).orb, { breath: v / 100 }) };
        if (path === "material.glassOpacity")
          patch = { material: Object.assign({}, (activeConfig() || {}).material, { glassOpacity: v / 100 }) };
        if (path === "typography.fontScale")
          patch = { typography: Object.assign({}, (activeConfig() || {}).typography, { fontScale: v / 100 }) };
        if (path === "motion.speed")
          patch = { motion: Object.assign({}, (activeConfig() || {}).motion, { speed: v / 100 }) };
        post({ type: "personalConfig", action: "saveDraft", patch: patch }, function (res) {
          if (res && res.draft) {
            pcUi.draft = res.draft;
            applyExperienceFlags();
          }
          safeRender(false);
        });
      });
    });
  }

  function wireU05() {
    document.querySelectorAll("[data-u05]").forEach(function (el) {
      if (el.__u05) return;
      el.__u05 = true;
      el.addEventListener("click", function () {
        var act = el.getAttribute("data-u05");
        var id = el.getAttribute("data-id");
        if (act === "agent-plan") {
          var g = (document.getElementById("agentGoal") || {}).value || agentUi.goal;
          agentUi.goal = String(g || "").trim();
          if (!agentUi.goal) return toast("请输入目标");
          agentUi.busy = true;
          safeRender(false);
          post({ type: "agent", action: "plan", goal: agentUi.goal }, function (res) {
            agentUi.busy = false;
            if (!res || res.ok === false) {
              agentUi.error = (res && res.message) || "计划失败";
            } else {
              agentUi.plan = res;
              agentUi.error = "";
            }
            safeRender(false);
          });
        } else if (act === "agent-create") {
          var g2 = (document.getElementById("agentGoal") || {}).value || agentUi.goal;
          agentUi.goal = String(g2 || "").trim();
          if (!agentUi.goal) return toast("请输入目标");
          agentUi.busy = true;
          safeRender(false);
          post(
            {
              type: "agent",
              action: "createFromGoal",
              goal: agentUi.goal,
              includeWrite: true,
            },
            function (res) {
              agentUi.busy = false;
              if (!res || res.ok === false || res.code) {
                agentUi.error = (res && (res.message || res.code)) || "创建失败";
                safeRender(false);
                return;
              }
              agentUi.selectedRun = res;
              agentUi.error = "";
              toast("任务已创建 · " + (res.status || ""));
              post({ type: "agent", action: "tick", runId: res.id }, function (ticked) {
                if (ticked && ticked.id) agentUi.selectedRun = ticked;
                requestAll();
                safeRender(false);
              });
            },
          );
        } else if (act === "agent-open") {
          post({ type: "agent", action: "get", runId: id }, function (res) {
            if (res && res.id) agentUi.selectedRun = res;
            safeRender(false);
          });
        } else if (act === "agent-tick" || act === "agent-pause" || act === "agent-resume" || act === "agent-cancel") {
          var action =
            act === "agent-tick"
              ? "tick"
              : act === "agent-pause"
                ? "pause"
                : act === "agent-resume"
                  ? "resume"
                  : "cancel";
          post({ type: "agent", action: action, runId: id }, function (res) {
            if (res && res.id) agentUi.selectedRun = res;
            if (res && res.status === "AWAITING_APPROVAL") {
              toast("等待审批 · 请在审批中心确认参数");
            }
            requestAll();
            safeRender(false);
          });
        } else if (act === "approval-deny") {
          post({ type: "approvals", action: "deny", approvalId: id, reason: "user_denied" }, function () {
            toast("已拒绝");
            requestAll();
            safeRender(false);
          });
        } else if (act === "studio-ai") {
          var req = (document.getElementById("studioReq") || {}).value || studioUi.requirement;
          studioUi.requirement = String(req || "").trim();
          if (!studioUi.requirement) return toast("请描述需求");
          studioUi.busy = true;
          safeRender(false);
          post(
            { type: "studio", action: "proposeAi", requirement: studioUi.requirement },
            function (res) {
              studioUi.busy = false;
              if (!res || res.ok === false) {
                studioUi.error = (res && res.message) || "生成失败";
              } else {
                studioUi.candidate = res;
                studioUi.generationSource = res.generationSource || "model";
                studioUi.step = 1;
                studioUi.error = "";
                toast("已生成候选 · " + studioUi.generationSource);
              }
              requestAll();
              safeRender(false);
            },
          );
        } else if (act === "studio-template") {
          var req2 = (document.getElementById("studioReq") || {}).value || studioUi.requirement;
          studioUi.requirement = String(req2 || "").trim();
          if (!studioUi.requirement) return toast("请描述需求");
          studioUi.busy = true;
          post(
            { type: "studio", action: "propose", requirement: studioUi.requirement },
            function (res) {
              studioUi.busy = false;
              studioUi.candidate = res;
              studioUi.generationSource = res.generationSource || "template";
              studioUi.step = 1;
              safeRender(false);
            },
          );
        } else if (act === "studio-install") {
          var cid =
            (studioUi.candidate && studioUi.candidate.candidateId) ||
            (studioUi.candidate && studioUi.candidate.id);
          if (!cid) return toast("无候选");
          post({ type: "studio", action: "installTest", candidateId: cid }, function (res) {
            if (res && res.ok === false) toast(res.message || "安装失败");
            else {
              studioUi.step = 2;
              toast("已 Test 安装 · 出现在 Life 需刷新模块列表");
              post({ type: "modules", action: "list" }, function () {
                requestAll();
                safeRender(false);
              });
            }
            safeRender(false);
          });
        } else if (act === "studio-reject") {
          var cid2 =
            (studioUi.candidate && studioUi.candidate.candidateId) ||
            (studioUi.candidate && studioUi.candidate.id);
          if (!cid2) return;
          post({ type: "studio", action: "reject", candidateId: cid2 }, function () {
            studioUi.candidate = null;
            studioUi.step = 0;
            toast("已拒绝 · 官方核心未改动");
            requestAll();
            safeRender(false);
          });
        }
      });
    });
  }

  function currentAssistantMsg() {
    for (var i = chat.length - 1; i >= 0; i--) {
      if (chat[i].role === "assistant" && (chat[i].streaming || chat[i].pending)) return chat[i];
    }
    return null;
  }

  function publishLumiTask(stateName, extra) {
    if (!window.LumiState) return;
    try {
      LumiState.publishTask(
        Object.assign(
          {
            state: stateName,
            source: "assistant_stream",
            preview: false,
            mode: "LIVE",
            timestamp: Date.now(),
          },
          extra || {},
        ),
      );
    } catch (e) {}
  }

  function publishLumiVoice(stateName, level) {
    if (!window.LumiState) return;
    try {
      LumiState.publishVoice({
        state: stateName,
        source: "voice_session",
        audioLevel: typeof level === "number" ? level : null,
        preview: !!voiceUi.preview,
        mode: voiceUi.preview ? "SIMULATION" : "LIVE",
        timestamp: Date.now(),
      });
    } catch (e) {}
  }

  function applyVoiceState(res) {
    if (!res || res.type === "error") return;
    voiceUi.state = res.state || voiceUi.state;
    voiceUi.caption = res.caption || voiceUi.caption;
    voiceUi.asr = !!res.asr;
    voiceUi.tts = !!res.tts;
    voiceUi.preview = !!res.preview || res.stub === true;
    voiceUi.mode = res.mode || (voiceUi.preview ? "PREVIEW" : "LIVE");
    if (typeof res.audioLevel === "number") {
      voiceUi.audioLevel = res.audioLevel;
      // Low-pass: raw mic level jitter must not reach the orb shader / wave.
      var prevLvl = typeof voiceUi.displayLevel === "number" ? voiceUi.displayLevel : res.audioLevel;
      voiceUi.displayLevel = prevLvl + (res.audioLevel - prevLvl) * 0.35;
    }
    if (typeof res.asrAvailable === "boolean") voiceUi.asrAvailable = res.asrAvailable;
    if (typeof res.ttsAvailable === "boolean") voiceUi.ttsAvailable = res.ttsAvailable;
    if (typeof res.cloudAsr === "boolean") voiceUi.cloudAsr = res.cloudAsr;
    if (typeof res.ttsDiag === "string") { voiceUi.ttsDiag = res.ttsDiag; var dg = document.getElementById("voiceTtsDiag"); if (dg && dg.textContent !== res.ttsDiag) dg.textContent = res.ttsDiag; }
    var map = {
      idle: "IDLE",
      listening: "LISTENING",
      thinking: "THINKING",
      speaking: "SPEAKING",
      paused: "PAUSED",
    };
    publishLumiVoice(map[voiceUi.state] || "IDLE", voiceUi.displayLevel);
    var bar = document.getElementById("voiceLevelBar");
    if (bar) bar.style.transform = "scaleX(" + (voiceUi.displayLevel || 0) + ")";
    var pct = document.getElementById("voiceLevelPct");
    if (pct) pct.textContent = String(Math.round((voiceUi.displayLevel || 0) * 100));
    var wave = document.getElementById("voiceWave");
    if (wave) wave.style.transform = "scaleY(" + (0.55 + (voiceUi.displayLevel || 0) * 0.9).toFixed(3) + ")";
    var cap = document.getElementById("voiceCaption");
    if (cap && cap.textContent !== (voiceUi.caption || "")) cap.textContent = voiceUi.caption || "";
  }


  /* phone.call: deterministic on-device intent. "给妈妈打电话" never goes
     to the server/model — it becomes a capabilityIntent and the native
     layer resolves contacts, shows the approval popup, then dials. */
  function parsePhoneIntent(text) {
    var t = String(text || "").trim();
    if (!t || t.length > 60) return null;
    if (/不要|别给|不用|取消|没有|昨天|刚才|上次|了吗|有没有|是否|怎么/.test(t)) return null;
    var patterns = [
      /^(?:请|帮我|麻烦)?\s*给\s*(.+?)\s*打(?:个)?电话[吧。！!？?\s]*$/,
      /^(?:请|帮我|麻烦)?\s*打电话给\s*(.+?)[吧。！!？?\s]*$/,
      /^(?:请|帮我|麻烦)?\s*拨打\s*(.+?)[吧。！!？?\s]*$/,
      /^(?:请|帮我|麻烦)?\s*打给\s*(.+?)[吧。！!？?\s]*$/,
      /^call\s+(.+?)[.!?\s]*$/i,
    ];
    for (var i = 0; i < patterns.length; i++) {
      var m = t.match(patterns[i]);
      if (!m) continue;
      var target = m[1].trim().replace(/^[的\s，,]+|[的\s，,]+$/g, "");
      if (!target) return null;
      var digits = target.replace(/[\s\-+]/g, "");
      if (/^\d+$/.test(digits) && digits.length >= 3) {
        return { number: target.replace(/[\s\-()（）]/g, "") };
      }
      if (target.length > 20) return null;
      return { name: target };
    }
    return null;
  }

  function isBareCallRequest(text) {
    var t = String(text || "").trim();
    return /^(?:请|帮我|麻烦)?\s*(?:直接)?\s*(?:打(?:个)?电话|拨打电话|打电话吧|拨号)[吧。！!？?\s]*$/.test(t);
  }

  function proposePhoneCall(params, label) {
    post(
      { type: "capabilityIntent", capabilityId: "phone.call", params: params },
      function (res) {
        if (res && res.type === "error") {
          chat.push({
            role: "assistant",
            text: "这个号码我不能直接拨打。紧急或付费号码请你自己拨打，普通号码检查一下再告诉我。",
          });
          safeRender(false);
        }
      },
    );
    chat.push({
      role: "assistant",
      text: phoneCallUi.dialWithoutConfirmation
        ? "好的，正在为你拨打" + label + "（已开启免确认拨打）。"
        : "好的，我来准备拨打" + label + "。号码确认弹窗出现后，你批准了我才会拨出。",
    });
    safeRender(false);
  }

  /* Multiple numbers for one name: native sends masked candidates with
     opaque tokens. The user picks; the real number never reaches Web. */
  function phoneCandidateSheet(evt) {
    var candidates = evt.candidates || [];
    if (!candidates.length) return;
    var existing = document.getElementById("u02phoneCandidates");
    if (existing) existing.remove();
    var wrap = document.createElement("div");
    wrap.id = "u02phoneCandidates";
    wrap.className = "modal";
    var rows = candidates
      .map(function (c) {
        return (
          '<button class="q-phonecandidate" data-phone-token="' + esc(c.token) +
          '" data-phone-name="' + esc(c.name) + '">' +
          "<span><b>" + esc(c.name) + "</b><small>" + esc(c.label || "") + "</small></span>" +
          "<span>" + esc(c.maskedNumber) + "</span></button>"
        );
      })
      .join("");
    wrap.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="选择要拨打的号码">' +
      '<div class="sheet-grab" aria-hidden="true"></div>' +
      "<h2>打给哪一个？</h2>" +
      '<p class="sheet-note">「' + esc(evt.name || "") + '」有多个号码，我不替你猜，选一个我再拨。</p>' +
      '<div class="q-phonecandidates">' + rows + "</div>" +
      '<div class="actions"><button class="secondary" data-phone-cancel="1">取消</button></div></div>';
    mountInPhone(wrap);
    wrap.addEventListener("click", function (ev) {
      var btn = ev.target.closest ? ev.target.closest("[data-phone-token]") : null;
      if (btn) {
        wrap.remove();
        proposePhoneCall(
          { name: btn.getAttribute("data-phone-name"), candidateToken: btn.getAttribute("data-phone-token") },
          "「" + btn.getAttribute("data-phone-name") + "」",
        );
        return;
      }
      if (ev.target === wrap || (ev.target.getAttribute && ev.target.getAttribute("data-phone-cancel"))) {
        wrap.remove();
        toast("已取消拨打");
      }
    });
  }


  /* phone control: deterministic on-device task interception, same shape
     as phone.call. The task text goes to the native planner only; screen
     content never reaches Web/server/model, and every step needs the
     native overlay approval. */
  function parseControlIntent(text) {
    var t = String(text || "").trim();
    if (!t || t.length > 200) return null;
    if (/^(停止操控|停下|停止任务|别点了|取消操控)[吧。！!\s]*$/.test(t)) return { stop: true };
    if (/不要|别帮|不用|取消|没有|昨天|刚才|上次|了吗|有没有|是否|怎么|为什么/.test(t)) return null;
    var hit =
      /^(?:帮我|请|麻烦)?\s*(?:打开|启动|进入).{1,30}$/.test(t) ||
      /^(?:帮我|请)?\s*(?:点击|点一下|点按|长按).{1,40}$/.test(t) ||
      /发(?:消息|微信)给.+说.+/.test(t) ||
      /给.+发(?:消息|微信)(?:说|：|:).+/.test(t) ||
      /^(?:帮我)?\s*(?:下滑|上滑|向下滚动|向上滚动)[吧。！!\s]*$/.test(t) ||
      /操控手机|操作手机/.test(t);
    return hit ? { task: t } : null;
  }
  function proposeControlTask(task) {
    publishLumiTask("THINKING");
    post({ type: "phoneControl", action: "start", task: task }, function (res) {
      if (res && res.ok === false && res.message) {
        chat.push({ role: "assistant", text: String(res.message) });
        publishLumiTask("IDLE");
        safeRender(false);
      } else if (res && res.plan && res.plan.length) {
        chat.push({
          role: "assistant",
          text: "我拆成了 " + res.plan.length + " 步：\n" +
            res.plan.map(function (s, i) { return (i + 1) + ". " + s; }).join("\n") +
            "\n请在弹窗里确认计划，之后每一步我都会再请你确认。",
        });
        safeRender(false);
      }
    });
  }

  function sendChat() {
    var ta = document.getElementById("chatbox");
    var text = ta ? String(ta.value || "").trim() : "";
    if (!text || chatPending || chatStreaming) return;
    chat.push({ role: "user", text: text });
    // A task title can itself contain commands. A planning prompt never
    // doubles as an instruction to call a contact or control the device.
    var planning = planningDraft;
    planningDraft = false;
    if (planning) pendingPhoneTarget = false;
    var controlIntent = planning ? null : parseControlIntent(text);
    if (controlIntent && controlIntent.stop) {
      if (ta) ta.value = "";
      post({ type: "phoneControl", action: "stop" }, function () {});
      chat.push({ role: "assistant", text: "好，已经停止操控。" });
      publishLumiTask("IDLE");
      safeRender(false);
      return;
    }
    if (pendingPhoneTarget) {
      pendingPhoneTarget = false;
      var follow = parsePhoneIntent(text) ||
        (/^[\d\s\-+()（）]{3,}$/.test(text.trim())
          ? { number: text.trim().replace(/[\s\-()（）]/g, "") }
          : text.trim().length <= 20 && !/取消|不用|算了/.test(text)
            ? { name: text.trim() }
            : null);
      if (follow) {
        if (ta) ta.value = "";
        proposePhoneCall(follow, follow.name ? "「" + follow.name + "」" : "这个号码");
        return;
      }
    }
    if (!planning && isBareCallRequest(text)) {
      pendingPhoneTarget = true;
      if (ta) ta.value = "";
      chat.push({ role: "assistant", text: "好，打给谁？告诉我联系人名字或号码，我确认后帮你拨。" });
      safeRender(false);
      return;
    }
    var phoneIntent = planning ? null : parsePhoneIntent(text);
    if (phoneIntent) {
      if (ta) ta.value = "";
      proposePhoneCall(
        phoneIntent,
        phoneIntent.name ? "「" + phoneIntent.name + "」" : "这个号码",
      );
      return;
    }
    if (controlIntent && controlIntent.task) {
      if (ta) ta.value = "";
      proposeControlTask(controlIntent.task);
      return;
    }
    chat.push({ role: "assistant", text: "", pending: true, streaming: true, ok: true });
    chatPending = true;
    chatStreaming = true;
    const requestId = crypto.randomUUID();
    chatRequestId = requestId;
    if (ta) ta.value = "";
    publishLumiTask("THINKING");
    safeRender(false);
    requestAnimationFrame(function () {
      var view = document.getElementById("screen");
      if (state.page === "assistant" && view && chatRequestId === requestId) view.scrollTop = view.scrollHeight;
    });
    post({ type: "assistantStream", text: text, requestId: requestId, mode: (function(){try{return localStorage.getItem("lumiIntentMode")||"balanced"}catch(e){return "balanced"}})() }, function (res) {
      if (chatRequestId !== requestId) return;
      if (chatStreaming && res && (res.ok === false || res.type === "error")) {
        finishStreamError(res.message, res.code);
      }
      chatPending = false;
    });
  }

  function stopStream() {
    if (!chatStreaming) return;
    post(
      { type: "assistantStream", action: "cancel", requestId: chatRequestId || undefined },
      function () {
        toast("已请求停止生成");
      },
    );
  }

  function finishStreamError(message, code) {
    chatStreaming = false;
    chatPending = false;
    var msg = currentAssistantMsg();
    if (msg) {
      msg.pending = false;
      msg.streaming = false;
      msg.ok = false;
      msg.error = /EMPTY_REPLY|空内容/.test(message || '') ? '模型返回了空内容，可以重新发送一次。' : /NO_ELIGIBLE_MODEL|AI_NOT_CONFIGURED/.test(message || '') ? '服务端没有可用的模型路由。打开「模型服务」刷新列表，确认内置模型显示已连接。' :
        /API_KEY_REQUIRED/.test(message || '') ? '你选的模型服务缺少密钥。打开「模型服务」在安全录入中补上，或改用内置模型。' :
        /REQUESTED_MODEL_UNAVAILABLE/.test(message || '') ? '这个对话选的模型现在不可用。新开一个对话会改用系统默认模型。' :
        /quota|额度|余额|429/i.test(message || '') ? '模型额度暂时不足，请检查服务配置。' :
        /key|凭证|401/i.test(message || '') ? '模型凭证未通过验证，请在安全录入中检查。' :
        /timeout|超时/i.test(message || '') ? '等待回复超时，可以检查连接后重新发起。' :
        '本次回答未完成。已保留收到的内容，请检查连接或模型服务。';
      if (code === 'STREAM_INTERRUPTED') { msg.error = '连接提前中断。已收到的内容已保留。'; msg.truncated = !!msg.text; }
      const knownErrors = {
        MODEL_AUTH_FAILED:'模型密钥未通过验证，请打开模型服务更新密钥。',
        MODEL_RATE_LIMITED:'模型服务暂时限制请求频率，请稍后再发送。',
        MODEL_QUOTA_EXCEEDED:'模型额度已用完，请检查当前服务的额度。',
        MODEL_TIMEOUT:'模型响应超时。请检查连接后重新发送。',
        PROVIDER_PROTOCOL_ERROR:'模型返回了无法读取的响应，请检查所选服务与模型。',
        CHAT_PROCESSING_FAILED:'本次对话未能完成，请检查历史记录后再重试。'
      };
      if (knownErrors[code]) msg.error = knownErrors[code];
      msg.diagnostic = chatRequestId;
      msg.recovery = /auth_required|session_expired/i.test(code || '') ? 'connection-settings' : 'native-model-settings';
      if (/connection_failed|connection_timeout/i.test(code || '')) {
        msg.recovery = 'connection-settings';
        msg.error = '暂时无法连接服务。请检查服务地址与网络，恢复连接后再次发送。';
      } else if (msg.recovery === 'connection-settings') msg.error = '当前访客尚未连接到有效的服务端空间。打开连接设置，连接为访客后再次发送。';
      if (!msg.text) msg.text = '本次请求未完成。';
    }
    publishLumiTask("ERROR");
    if (typeof state === "undefined" || state.page === "assistant") safeRender(false);
  }

  function renderIntentBlocks(m) {
    var blocks = m.intent && m.intent.blocks;
    if (!blocks || !blocks.length) return "";
    return blocks.map(function (b) {
      if (b.type === "CLARIFICATION" && b.question) {
        var q = b.question;
        return '<div class="q-card" style="margin-top:12px;padding:16px"><h3 style="margin:0 0 6px">' + esc(q.title) + '</h3>' +
          (q.description ? '<p class="q-sub" style="margin:0 0 12px">' + esc(q.description) + '</p>' : '') +
          (q.options || []).map(function (o) {
            return '<button class="q-button secondary" data-u02="intent-answer" data-answer="' + esc(o.label) + '" style="display:block;width:100%;min-height:52px;margin-bottom:8px;text-align:left">' +
              esc(o.label) + (o.recommended ? ' · 推荐' : '') + (o.description ? '<br><small>' + esc(o.description) + '</small>' : '') + '</button>';
          }).join("") +
          (q.allowSkip ? '<button class="q-button secondary" data-u02="intent-answer" data-answer="你来推荐" style="min-height:48px">跳过，你来推荐</button>' : '') + '</div>';
      }
      if (b.type === "MODULE_PROPOSAL" && b.proposal) {
        var pr = b.proposal;
        return '<div class="q-card" style="margin-top:12px;padding:16px"><h3 style="margin:0 0 6px">' + esc(pr.title) + '</h3>' +
          '<p class="q-sub" style="margin:0 0 12px">' + esc(pr.positioning) + '</p>' +
          (pr.features || []).map(function (f) {
            return '<p style="margin:6px 0">' + (f.selected ? '✓ ' : '— ') + esc(f.label) +
              (f.support === "unsupported" ? '（当前不支持）' : '') + '</p>';
          }).join("") +
          (pr.purpose ? '<p style="margin:8px 0">' + esc(pr.purpose) + '</p>' : '') +
          ((pr.coreOps || []).length ? '<p class="q-sub">核心操作：' + esc(pr.coreOps.join(' · ')) + '</p>' : '') +
          ((pr.pages || []).length ? '<p class="q-sub">页面：' + esc(pr.pages.join(' · ')) + '</p>' : '') +
          ((pr.limitations || []).length ? '<p class="q-sub">限制：' + esc(pr.limitations.join('；')) + '</p>' : '') +
          (b.genui && window.LumiGenUi ? window.LumiGenUi.render(b.genui) : '') +
          '<div style="display:flex;gap:8px;margin-top:12px"><button class="q-button" data-u02="intent-answer" data-answer="确认" style="flex:1;min-height:52px">确认方案</button>' +
          '<button class="q-button secondary" data-u02="intent-answer" data-answer="取消" style="min-height:52px">取消</button></div></div>';
      }
      return "";
    }).join("");
  }

  function finishStreamDone(reply, uiPlan, truncated, studioProposal, intent) {
    chatStreaming = false;
    chatPending = false;
    var msg = currentAssistantMsg();
    if (msg) {
      msg.pending = false;
      msg.streaming = false;
      if (typeof reply === "string" && reply.trim()) msg.text = reply;
      uiPlan = hasRenderablePlan(uiPlan) ? uiPlan : (hasRenderablePlan(msg.uiPlan) ? msg.uiPlan : null);
      msg.uiPlan = uiPlan;
      if (!String(msg.text || "").trim() && !uiPlan) {
        msg.ok = false;
        msg.text = "这次没有收到回复。";
        msg.error = "模型返回了空内容，可以重新发送一次。";
      } else msg.ok = true;
      msg.truncated = !!truncated;
      if (truncated) msg.error = "回复已达长度上限或中途中断，已保留生成的内容。";
      if (studioProposal) msg.studioProposal = studioProposal;
      if (intent) msg.intent = intent;
    }
    publishLumiTask("IDLE");
    if (typeof state === "undefined" || state.page === "assistant") safeRender(false);
  }

  function appendStreamDelta(delta) {
    if (!delta) return;
    var msg = currentAssistantMsg();
    if (!msg) {
      msg = { role: "assistant", text: "", pending: true, streaming: true, ok: true };
      chat.push(msg);
    }
    var wasStreaming = !!msg.streaming;
    var cur = msg.text || "";
    // Cumulative-text servers resend the whole reply each frame; replace
    // instead of appending so captions never duplicate/interleave.
    if (cur && delta.length > cur.length && delta.indexOf(cur) === 0) msg.text = delta;
    else if (cur && delta === cur) msg.text = cur;
    else msg.text = cur + delta;
    msg.streaming = true;
    msg.pending = true;
    if (!wasStreaming) publishLumiTask("THINKING");
    // Prefer in-place text update to avoid full re-render flicker during deltas.
    var panel = document.querySelector('[data-chat-idx="' + chat.indexOf(msg) + '"]');
    var last = panel && panel.querySelector('[data-stream-text]');
    if (last) {
      var scroller = document.getElementById('screen');
      var follow = scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
      last.textContent = msg.text;
      var loading = panel.querySelector('[data-stream-status]'); if (loading) loading.remove();
      if (follow) scroller.scrollTop = scroller.scrollHeight;
    } else if (typeof state !== "undefined" && state.page === "assistant") {
      safeRender(false);
    }
  }

  function refreshModelCenter() {
    modelCenter.loading = true;
    modelCenter.error = null;
    if (typeof state !== "undefined" && state.page === "modelCenter") safeRender(false);
    post({ type: "modelCenter", action: "listProviders" }, function (res) {
      modelCenter.loading = false;
      if (!res || !res.ok) {
        modelCenter.error = (res && res.message) || "模型中心不可用";
        modelCenter.data = null;
      } else {
        modelCenter.data = res.data || null;
        modelCenter.error = null;
      }
      if (typeof state !== "undefined" && state.page === "modelCenter") safeRender(false);
    });
    post({ type: "modelCenter", action: "route" }, function (res) {
      modelCenter.route = res && res.ok ? res.data : null;
      if (typeof state !== "undefined" && state.page === "modelCenter") safeRender(false);
    });
  }

  window.__lumivanceOnHostEvent = function (evt) {
    if (!evt) return;
    if (evt.type === "projection" && evt.resource) {
      ingestProjection(evt);
    }
    if (evt.type === "projectionDirty" && evt.resource) {
      requestProjection(evt.resource);
    }
    if (evt.type === "capabilityResult" && !evt.executed && /^(todo|diary)\./.test(evt.capabilityId)) {
      toast(evt.status === "denied" ? "已取消，记录未修改" : "未能保存，请检查记录后再试");
    }
    if (evt.type==="capabilityResult" && evt.capabilityId==="module.publish" && PrivateTools.resolved(evt)) {
      if(evt.executed){ requestProjection("life"); goTo("life");toast("创建成功，在私人分类打开工具"); }
      else if(state.page==="studio")safeRender(false);
      return;
    }
    if (evt.type === "capabilityResult" && evt.executed) {
      requestAll();
      var labels = {"todo.create":"待办已添加", "todo.update":"待办已更新", "todo.delete":"待办已删除", "diary.create":"日记已保存", "diary.update":"日记已更新", "diary.delete":"日记已删除"};
      toast(labels[evt.capabilityId] || evt.message || "已更新");
      if (evt.capabilityId === "diary.delete" && typeof state !== "undefined" && state.page === "journal") goTo("memory");
      if (evt.capabilityId === "module.publish") {
        chat.forEach(function (m) { if (m.studioProposal) m.studioProposal.done = true; });
        if (evt.message) chat.push({ role: "assistant", text: String(evt.message) });
        if (typeof state !== "undefined" && state.page === "assistant") safeRender(false);
      }
      if (evt.capabilityId === "phone.call" && evt.message) {
        chat.push({ role: "assistant", text: String(evt.message) });
        if (typeof state !== "undefined" && state.page === "assistant") safeRender(false);
      }
    }
    if (evt.type === "phoneCandidates") {
      phoneCandidateSheet(evt);
    }
    if (evt.type === "phoneControl" && evt.message) {
      controlUi.state = evt.state || controlUi.state;
      controlUi.task = evt.task || controlUi.task;
      controlUi.stepIndex = typeof evt.stepIndex === "number" ? evt.stepIndex : controlUi.stepIndex;
      controlUi.stepCount = evt.stepCount || controlUi.stepCount;
      controlUi.plan = evt.plan || controlUi.plan;
      controlUi.message = String(evt.message);
      var live = ["awaiting_plan", "awaiting_step", "executing"].indexOf(controlUi.state) !== -1;
      publishLumiTask(live ? "THINKING" : "IDLE");
      if (["done", "stopped", "blocked", "failed", "step_done"].indexOf(evt.status) !== -1) {
        chat.push({ role: "assistant", text: String(evt.message) });
        toast(String(evt.message).slice(0, 60));
      }
      if (typeof state !== "undefined" && (state.page === "assistant" || state.page === "control")) {
        safeRender(false);
      }
      if (!live) refreshControl();
    }
    if (
      evt.type === "capabilityResult" &&
      evt.capabilityId === "phone.call" &&
      !evt.executed &&
      evt.message
    ) {
      chat.push({ role: "assistant", text: String(evt.message) });
      toast(String(evt.message));
      if (typeof state !== "undefined" && state.page === "assistant") safeRender(false);
    }
    if (evt.type === "agentRun" && evt.run) {
      agentUi.selectedRun = evt.run;
      if (typeof state !== "undefined" && state.page === "agent") safeRender(false);
      if (window.LumiState) {
        try {
          var st = String(evt.run.status || "");
          var live =
            st === "RUNNING" || st === "AWAITING_APPROVAL" || st === "RETRYING";
          LumiState.publishTask({
            state: live ? "THINKING" : st === "SUCCEEDED" ? "IDLE" : "IDLE",
            source: "agent_run",
            preview: false,
            mode: "LIVE",
            timestamp: Date.now(),
          });
        } catch (e) {}
      }
    }
    if (evt.type === "uiCacheCleared") {
      chat = [];
      chatPending = false;
      chatStreaming = false;
      chatRequestId = null;
      toast("已清除页面缓存");
      requestAll();
      safeRender(true);
    }
    if (evt.type === "voiceState") {
      var prevVoiceState = voiceUi.state;
      var prevCloudAsr = voiceUi.cloudAsr;
      applyVoiceState(evt);
      if (typeof state !== "undefined" && state.page === "voice") {
        // Level/caption updates are in-place (applyVoiceState). Full render
        // ONLY on state transition: it rebuilds screen.innerHTML and remounts
        // the WebGL orb, which flickered at the 120ms cloud_level cadence.
        if (voiceUi.state !== prevVoiceState || voiceUi.cloudAsr !== prevCloudAsr) {
          safeRender(false);
        }
      }
    }
    if (evt.type === "voiceTranscript" && evt.text) {
      chat.push({ role: "user", text: String(evt.text) });
      if (typeof state !== "undefined" && state.page === "assistant") safeRender(false);
    }
    if (evt.type === "aiState") {
      publishLumiTask(String(evt.state || "IDLE").toUpperCase(), { reason: evt.reason });
    }
    if (evt.type === "audioDiag") {
      applyAudioDiag(evt);
      if (typeof state !== "undefined" && state.page === "audioDiag") {
        if (evt.reason === "rms" || evt.reason === "asr_rms") {
          var bar2 = document.getElementById("diagRmsBar");
          if (bar2) bar2.style.width = Math.round((Number(audioDiagUi.rms) || 0) * 100) + "%";
        } else {
          safeRender(false);
        }
      }
    }
    if (evt.type === "travelAtlas") document.querySelector("travel-atlas")?.afterPick(evt);
    if (evt.type === "album") {
      if (evt.status === "imported") {
        var errs = evt.errors || [];
        if (evt.imported > 0) {
          toast("已添加 " + evt.imported + " 张照片到相册" +
            (evt.skipped ? "（一次最多 9 张，其余未导入）" : ""));
        }
        if (errs.length) toast(errs[0].message || "有照片未能导入");
        if (!evt.imported && !errs.length) toast("没有导入照片");
      } else if (evt.code === "cancelled") {
        toast("已取消选择照片");
      }
    }
    if (evt.type === "attachment") {
      if (evt.ok && evt.status === "selected" && evt.attachment) {
        pendingAttachment = evt.attachment;
        toast(
          "已选择 " +
            (evt.attachment.name || "附件") +
            "（视觉上游 BLOCKED，不会假装看图）",
        );
      } else if (evt.code === "cancelled") {
        toast("已取消附件");
      }
    }
    if (evt.type === "assistantStream") {
      if (evt.requestId && (evt.requestId !== chatRequestId || !chatStreaming)) return;
      if (evt.phase === "started") {
        chatStreaming = true;
        publishLumiTask("THINKING");
      } else if (evt.phase === "delta") {
        appendStreamDelta(evt.delta || "");
      } else if (evt.phase === "artifact" && evt.uiPlan) {
        var mArt = currentAssistantMsg();
        if (mArt && hasRenderablePlan(evt.uiPlan)) mArt.uiPlan = evt.uiPlan;
      } else if (evt.phase === "done") {
        finishStreamDone(evt.reply || null, evt.uiPlan || null, !!evt.truncated, evt.studioProposal || null, evt.intent || null);
      } else if (evt.phase === "cancelled") {
        chatStreaming = false;
        chatPending = false;
        var mCancel = currentAssistantMsg();
        if (mCancel) {
          mCancel.pending = false;
          mCancel.streaming = false;
          if (!mCancel.text) mCancel.text = "（已停止）";
          mCancel.error = '你已停止生成，已保留收到的内容。';
        }
        publishLumiTask("IDLE");
        safeRender(false);
      } else if (evt.phase === "error") {
        finishStreamError(evt.message, evt.code);
      }
    }
  };

  // Wrap boot-owned navigation for scroll persistence + host notification.
  // The history stack itself lives in ll4-boot.js (single stack for top-bar
  // back and system back); do NOT keep a second stack here.
  function patchNav() {
    if (typeof window.goTo !== "function" || window.__ll4NavPatched) return;
    window.__ll4NavPatched = true;
    var origGoTo = window.goTo;
    var origBack = window.lumiBack;
    window.lumiBack = function () {
      if (document.querySelector('travel-atlas')?.handleBack?.()) return true;
      if (window.LiquidSheets && LiquidSheets.guard(function () { window.lumiBack(); })) return true;
      saveScroll();
      var change = function () { return typeof origBack === "function" ? origBack() : false; };
      var handled = window.LiquidMotion ? LiquidMotion.navigate(change, true) : change();
      if (handled) {
        post({ type: "pageChanged", page: state.page });
        restoreScroll();
        wireDom();
      }
      return handled;
    };
    window.goTo = function (page) {
      if (!renderers[page] || page === state.page) return;
      var box = document.getElementById("chatbox");
      if (box) assistantDraft = box.value;
      if (page === "schedule") agendaFilter = "全部";
      saveScroll();
      var change = function () { return origGoTo(page); };
      if (window.LiquidMotion ? LiquidMotion.navigate(change, false) : change()) {
        post({ type: "pageChanged", page: String(page || "") });
        restoreScroll();
        wireDom();
      }
    };
  }

  function visualLabPage() {
    var cfg = (window.LumiEngine && LumiEngine.getConfig()) || {};
    var caps = (window.LumiEngine && LumiEngine.caps()) || {};
    var presets = (window.LumiPresets && LumiPresets.ids) || [];
    return (
      '<div class="lumi-lab">' +
      '<section class="q-card li-component-lab" aria-label="Liquid Interaction 内部组件实验室"><div class="q-overline">LI43 / COMPONENT LAB</div><h2>材质与交互。</h2>' +
      '<p class="q-sub">内部视觉样本，不创建任务、不发送模型请求。</p><div class="q-bento"><button class="q-tile" data-go="appearance"><h3>触点聚光</h3><p>按压或键盘聚焦，进入真实外观设置</p></button>' +
      '<button class="q-tile dark" data-go="layout"><h3>卡片展开</h3><p>进入真实布局编辑后返回</p></button></div><p class="li-refresh">静态反馈样本 · 未执行任何业务操作</p></section>' +
      '<div class="lumi-sim-badge">PREVIEW / SIMULATION · 不发真实 AI · 不开麦克风</div>' +
      '<div class="eyebrow">LUMI VISUAL LAB</div><h1>视觉实验室。</h1>' +
      '<div class="muted">WebGL2=' +
      (caps.webgl2 ? "yes" : "no") +
      " · RAF调度采样≈" +
      (caps.fps || "—") +
      " · quality=" +
      esc(cfg.quality || "") +
      "</div>" +
      '<div style="height:180px;margin:12px 0;position:relative" class="block">' +
      '<div class="orbbutton" style="width:160px;height:160px;margin:auto;position:relative">' +
      '<canvas class="orbcanvas" width="220" height="220"></canvas></div></div>' +
      '<div class="block energy" data-lumi-energy="decor" data-lumi-sim="1" style="min-height:90px;margin:10px 0;padding:16px"><strong>Electric Border</strong><div class="muted">装饰预览 · 非业务执行态</div></div>' +
      section("视觉预设") +
      '<div class="lab-grid">' +
      presets
        .map(function (id) {
          return (
            '<button class="secondary" data-u02="lumi-preset" data-preset="' +
            esc(id) +
            '">' +
            esc((LumiPresets.all[id] && LumiPresets.all[id].label) || id) +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      section("AI 状态（模拟）") +
      '<div class="lab-grid">' +
      ["IDLE", "LISTENING", "THINKING", "SPEAKING", "EXECUTING", "AWAITING_APPROVAL", "SUCCESS", "ERROR", "PAUSED", "OFFLINE"]
        .map(function (st) {
          return '<button class="secondary" data-u02="lumi-sim-state" data-state="' + st + '">' + st + "</button>";
        })
        .join("") +
      "</div>" +
      '<div class="controlrow"><label>模拟音频强度</label><span id="lumiAudioOut">' +
      Math.round((cfg._simAudio || 0) * 100) +
      "%</span></div>" +
      '<input class="range" id="lumiAudio" type="range" min="0" max="100" value="' +
      Math.round((cfg._simAudio || 0) * 100) +
      '" data-u02="lumi-audio" />' +
      section("质量等级") +
      '<div class="segments">' +
      ["Ultra", "High", "Balanced", "Eco", "Static"]
        .map(function (q) {
          return (
            '<button class="' +
            (cfg.quality === q ? "selected" : "") +
            '" data-u02="lumi-quality" data-q="' +
            q +
            '">' +
            q +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      '<div style="display:flex;gap:8px;margin-top:14px">' +
      '<button class="secondary" data-u02="lumi-reset">恢复默认</button>' +
      '<button class="primary" data-go="appearance">外观设置</button></div>' +
      '<p class="note">真实麦克风与 AI 请求不在本页触发。业务态边框仅在真实任务事件时点亮。</p></div>'
    );
  }

  function statusMark(status) {
    var color =
      status === "SUCCEEDED" || status === "completed"
        ? "var(--accent)"
        : status === "FAILED" || status === "failed"
          ? "#c45"
          : status === "AWAITING_APPROVAL" || status === "paused"
            ? "var(--gold,#c9a227)"
            : "var(--muted,#73827b)";
    return (
      '<span class="tag" style="border-color:' +
      color +
      ';color:' +
      color +
      '">' +
      esc(status || "—") +
      "</span>"
    );
  }

  function renderAgentWorkbench() {
    var items = (proj.agent && proj.agent.items) || [];
    var pending = (proj.approvals && proj.approvals.items) || [];
    var live = items.filter(function (r) {
      return ["RUNNING", "AWAITING_APPROVAL", "RETRYING", "READY"].indexOf(r.status) >= 0;
    });
    var done = items.filter(function (r) {
      return ["SUCCEEDED", "completed"].indexOf(r.status) >= 0;
    });
    var failed = items.filter(function (r) {
      return ["FAILED", "CANCELLED", "failed", "cancelled"].indexOf(r.status) >= 0;
    });
    var selected = agentUi.selectedRun;
    var energy = !!(
      selected &&
      ["RUNNING", "AWAITING_APPROVAL", "RETRYING"].indexOf(selected.status) >= 0
    );
    var step =
      selected &&
      (selected.steps || []).find(function (s) {
        return s.status === "running" || s.status === "needs_approval" || s.status === "pending";
      });

    var html =
      '<div class="eyebrow">AGENT / WORKBENCH</div><h1>让事情有序发生。</h1>' +
      '<div class="muted">真实任务经 HostBridge → /v1/agent · 无伪造百分比</div>' +
      section("创建任务") +
      '<div class="block"><textarea class="input" id="agentGoal" rows="3" placeholder="例如：帮我制定未来七天的学习计划…">' +
      esc(agentUi.goal) +
      "</textarea>" +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button class="secondary" data-u05="agent-plan">预览计划</button>' +
      '<button class="primary" data-u05="agent-create">创建并执行</button></div>' +
      (agentUi.plan
        ? '<div class="note" style="margin-top:10px">计划草案（' +
          esc((agentUi.plan.plan || []).length) +
          " 步）· " +
          esc(agentUi.plan.note || "") +
          "</div>"
        : "") +
      (agentUi.error ? '<p class="note" style="color:#c45">' + esc(agentUi.error) + "</p>" : "") +
      (agentUi.busy ? '<div class="taskstatus"><span class="statusdot"></span> 处理中…</div>' : "") +
      "</div>";

    html +=
      section("正在执行") +
      '<div class="block ' +
      (energy ? "energy" : "") +
      '">' +
      (energy ? '<canvas class="energycanvas"></canvas>' : "") +
      (live.length
        ? live
            .map(function (r) {
              return (
                '<button class="row" style="width:100%;text-align:left" data-u05="agent-open" data-id="' +
                esc(r.id) +
                '"><div class="grow"><strong>' +
                esc(r.title) +
                "</strong><div class=\"muted\">" +
                esc(r.status) +
                (step && selected && selected.id === r.id
                  ? " · " + esc(step.capabilityId)
                  : "") +
                "</div></div>" +
                statusMark(r.status) +
                "</button>"
              );
            })
            .join("")
        : '<div class="muted">暂无运行中任务</div>') +
      "</div>";

    html +=
      section("待审批") +
      '<div class="block" style="border-color:var(--gold,#c9a227)">' +
      (pending.length
        ? pending
            .slice(0, 8)
            .map(function (a) {
              return (
                '<div class="q-listitem"><span class="q-liico">' + ic("chat") + '</span><span><b>' +
                esc(a.capabilityId) +
                "</strong><div class=\"muted\">" +
                esc(JSON.stringify(a.params || {}).slice(0, 120)) +
                '</div></div><button class="secondary" data-u05="approval-deny" data-id="' +
                esc(a.approvalId) +
                '">拒绝</button></div>'
              );
            })
            .join("")
        : '<div class="muted">无待审批项 · 写入需确认后经 Gateway</div>') +
      "</div>";

    if (selected) {
      html +=
        section("任务详情") +
        '<div class="block">' +
        statusMark(selected.status) +
        "<h3 style=\"margin:8px 0\">" +
        esc(selected.title) +
        "</h3>" +
        '<div class="muted">' +
        esc(selected.goal || "") +
        "</div>" +
        ((selected.steps || [])
          .map(function (s, i) {
            return (
              '<div class="row"><span class="muted">' +
              (i + 1) +
              "</span><div class=\"grow\"><strong>" +
              esc(s.capabilityId) +
              '</strong><div class="muted">' +
              esc(s.status) +
              (s.reason ? " · " + esc(s.reason) : "") +
              "</div></div></div>"
            );
          })
          .join("") || "") +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
        '<button class="primary" data-u05="agent-tick" data-id="' +
        esc(selected.id) +
        '">推进 / Tick</button>' +
        '<button class="secondary" data-u05="agent-pause" data-id="' +
        esc(selected.id) +
        '">暂停</button>' +
        '<button class="secondary" data-u05="agent-resume" data-id="' +
        esc(selected.id) +
        '">恢复</button>' +
        '<button class="secondary" data-u05="agent-cancel" data-id="' +
        esc(selected.id) +
        '">取消</button></div>' +
        (selected.status === "FAILED"
          ? '<p class="note">失败原因见步骤 reason；可重新创建任务重试。</p>'
          : "") +
        "</div>";
    }

    html +=
      section("已完成") +
      (done.length
        ? done
            .slice(0, 6)
            .map(function (r) {
              return (
                '<div class="q-listitem"><span class="q-liico">' + ic("chat") + '</span><span><b>' +
                esc(r.title) +
                '</strong></div>' +
                statusMark(r.status) +
                "</div>"
              );
            })
            .join("")
        : '<div class="muted">暂无</div>');
    html +=
      section("失败 / 取消") +
      (failed.length
        ? failed
            .slice(0, 6)
            .map(function (r) {
              return (
                '<div class="q-listitem"><span class="q-liico">' + ic("chat") + '</span><span><b>' +
                esc(r.title) +
                '</strong></div>' +
                statusMark(r.status) +
                "</div>"
              );
            })
            .join("")
        : '<div class="muted">暂无</div>');
    return html;
  }

  function renderStudioWorkbench() {
    var items = (proj.studio && proj.studio.items) || [];
    var html =
      '<div class="eyebrow">STUDIO / CREATION</div><h1>把想法，变成功能。</h1>' +
      '<div class="steps">' +
      ["描述需求", "AI 方案", "预览安装", "使用"]
        .map(function (x, i) {
          return (
            '<div class="step ' +
            (studioUi.step === i ? "current" : "") +
            '"><b>' +
            (i < studioUi.step ? "✓" : i + 1) +
            "</b>" +
            x +
            "</div>"
          );
        })
        .join("") +
      "</div>";

    html +=
      section("自然语言创造") +
      '<div class="block ' +
      (studioUi.busy ? "energy" : "") +
      '">' +
      (studioUi.busy ? '<canvas class="energycanvas"></canvas>' : "") +
      '<textarea class="input" id="studioReq" rows="4" placeholder="描述你想创造的私人模块…">' +
      esc(studioUi.requirement) +
      "</textarea>" +
      '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">' +
      '<button class="primary" data-u05="studio-ai">真实 AI 生成</button>' +
      '<button class="secondary" data-u05="studio-template">模板路径（标注）</button></div>' +
      (studioUi.generationSource
        ? '<div class="note">generationSource=' + esc(studioUi.generationSource) + "</div>"
        : "") +
      (studioUi.error ? '<p class="note" style="color:#c45">' + esc(studioUi.error) + "</p>" : "") +
      "</div>";

    if (studioUi.candidate) {
      var m = studioUi.candidate.candidate || studioUi.candidate.manifest || studioUi.candidate;
      var fields = (m && m.fields) || [];
      html +=
        section("模块设计方案") +
        '<div class="block"><h3>' +
        esc((m && m.displayName) || "候选模块") +
        "</h3>" +
        '<div class="muted">' +
        esc((m && m.id) || "") +
        " · v" +
        esc((m && m.version) || "") +
        "</div>" +
        section("数据字段") +
        fields
          .map(function (f) {
            return (
              '<div class="row"><strong>' +
              esc(f.id) +
              '</strong><span class="muted">' +
              esc(f.type) +
              (f.required ? " · 必填" : "") +
              "</span></div>"
            );
          })
          .join("") +
        '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">' +
        '<button class="primary" data-u05="studio-install">确认安装（Test）</button>' +
        '<button class="secondary" data-u05="studio-reject">拒绝</button></div></div>';
    }

    html +=
      section("我的私人模块候选") +
      (items.length
        ? items
            .slice(0, 10)
            .map(function (c) {
              return (
                '<div class="q-listitem"><span class="q-liico">' + ic("chat") + '</span><span><b>' +
                esc((c.manifest && c.manifest.displayName) || c.id) +
                '</strong><div class="muted">' +
                esc(c.status) +
                "</div></div></div>"
              );
            })
            .join("")
        : '<div class="muted">尚无候选 · 先描述需求</div>');
    html +=
      '<p class="note">预览/Test 与正式数据隔离；发布需审批。禁止注入任意 HTML/JS。</p>';
    return html;
  }

  function renderDesignStudio() {
    var cfg = activeConfig() || {};
    var colors = cfg.colors || {};
    var presets = [
      "Living Light",
      "Deep Ocean",
      "Aurora",
      "Golden Hour",
      "Obsidian",
      "Minimal",
    ];
    var html =
      '<div class="eyebrow">U06 · VISUAL DESIGN STUDIO</div><h1>视觉设计工作室。</h1>' +
      '<div class="muted">预览与正式配置隔离 · 确认后才持久化 · 非云同步</div>' +
      '<div class="segments">' +
      '<button class="' +
      (pcUi.mode === "simple" ? "selected" : "") +
      '" data-u06="mode" data-mode="simple">简单</button>' +
      '<button class="' +
      (pcUi.mode === "advanced" ? "selected" : "") +
      '" data-u06="mode" data-mode="advanced">高级</button></div>' +
      section("官方预设（不可被私人覆盖）") +
      '<div class="lab-grid">' +
      presets
        .map(function (p) {
          return (
            '<button class="secondary" data-u06="preset" data-id="' +
            esc(p) +
            '">' +
            esc(p) +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      section("颜色（实时预览）") +
      '<div class="swatches">' +
      [
        ["background", colors.background || "#0b1c28"],
        ["primary", colors.primary || "#3d7ea6"],
        ["secondary", colors.secondary || "#1e4d6b"],
        ["card", colors.card || "#132836"],
        ["text", colors.text || "#e6f2f8"],
      ]
        .map(function (pair) {
          return (
            '<button class="swatch" style="background:' +
            esc(pair[1]) +
            '" data-u06="draft-color" data-key="' +
            pair[0] +
            '" data-val="' +
            esc(pair[1]) +
            '" title="' +
            pair[0] +
            '"></button>'
          );
        })
        .join("") +
      '<button class="secondary" data-u06="draft-color" data-key="background" data-val="#0b1c28">深海蓝底</button>' +
      '<button class="secondary" data-u06="draft-color" data-key="primary" data-val="#3d7ea6">主色</button>' +
      '<button class="secondary" data-u06="draft-color" data-key="text" data-val="#e6f2f8">文字</button></div>' +
      section("材质 / 生命球 / 字号") +
      '<div class="controlrow"><label>玻璃透明度</label></div>' +
      '<input class="range" type="range" min="10" max="95" value="' +
      Math.round(((cfg.material && cfg.material.glassOpacity) || 0.7) * 100) +
      '" data-u06-range="material.glassOpacity" />' +
      '<div class="controlrow"><label>生命球尺寸</label></div>' +
      '<input class="range" type="range" min="50" max="150" value="' +
      Math.round(((cfg.orb && cfg.orb.sizeScale) || 1) * 100) +
      '" data-u06-range="orb.sizeScale" />' +
      '<div class="controlrow"><label>极光强度</label></div>' +
      '<input class="range" type="range" min="0" max="100" value="' +
      Math.round(((cfg.orb && cfg.orb.aurora) || 0.3) * 100) +
      '" data-u06-range="orb.aurora" />' +
      '<div class="controlrow"><label>呼吸幅度</label></div>' +
      '<input class="range" type="range" min="0" max="100" value="' +
      Math.round(((cfg.orb && cfg.orb.breath) || 0.4) * 100) +
      '" data-u06-range="orb.breath" />' +
      '<div class="controlrow"><label>字号缩放</label></div>' +
      '<input class="range" type="range" min="85" max="140" value="' +
      Math.round(((cfg.typography && cfg.typography.fontScale) || 1) * 100) +
      '" data-u06-range="typography.fontScale" />' +
      '<div class="controlrow"><label>动效速度</label></div>' +
      '<input class="range" type="range" min="25" max="150" value="' +
      Math.round(((cfg.motion && cfg.motion.speed) || 1) * 100) +
      '" data-u06-range="motion.speed" />' +
      '<div class="block" style="margin-top:12px"><div style="height:120px;position:relative" class="orbbutton">' +
      '<canvas class="orbcanvas" width="180" height="180"></canvas></div>' +
      '<div class="muted">生命球预览 · 参数已夹紧安全范围</div></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px">' +
      '<button class="primary" data-u06="apply"' +
      (pcUi.busy ? " disabled" : "") +
      ">应用并保存</button>" +
      '<button class="secondary" data-u06="cancel">取消预览</button>' +
      '<button class="secondary" data-u06="save-theme">存为私人主题</button>' +
      '<button class="secondary" data-u06="reset">恢复默认</button>' +
      '<button class="secondary" data-go="layoutStudio">布局编辑</button>' +
      '<button class="secondary" data-go="aiDesigner">AI 设计</button></div>' +
      '<p class="note">官方预设只读克隆；私人主题不可覆盖官方。安全页结构不可改。</p>';
    return html;
  }

  function renderLayoutStudio() {
    var cfg = activeConfig() || {};
    var page = pcUi.editPage || "today";
    var layout = (cfg.layouts || []).find(function (l) {
      return l.page === page;
    }) || { components: [] };
    var mods = cfg.modulePreferences || { pinned: [], hidden: [] };
    var html =
      '<div class="eyebrow">U06 · PERSONAL LAYOUT STUDIO</div><h1>页面布局工作室。</h1>' +
      '<div class="muted">受控 Bento · 声明式 Schema · 上移/下移可访问替代</div>' +
      '<div class="segments">' +
      ["today", "life", "assistant", "memory", "me"]
        .map(function (p) {
          return (
            '<button class="' +
            (page === p ? "selected" : "") +
            '" data-go="layoutStudio" data-u06-page="' +
            p +
            '">' +
            p +
            "</button>"
          );
        })
        .join("") +
      "</div>" +
      section("组件顺序") +
      (layout.components || [])
        .map(function (c) {
          return (
            '<div class="q-listitem"><span class="q-liico">' + ic("chat") + '</span><span><b>' +
            esc(c.type) +
            "</strong><div class=\"muted\">" +
            esc(c.id) +
            " · " +
            esc(c.size || "m") +
            (c.hidden ? " · 已隐藏" : "") +
            '</div></div><button class="secondary" data-u06="layout-up" data-id="' +
            esc(c.id) +
            '">上移</button><button class="secondary" data-u06="layout-down" data-id="' +
            esc(c.id) +
            '">下移</button><button class="secondary" data-u06="layout-hide" data-id="' +
            esc(c.id) +
            '">隐藏</button></div>'
          );
        })
        .join("") +
      section("Life 模块偏好") +
      '<div class="row"><div class="grow"><strong>财务</strong></div><button class="secondary" data-u06="module-pin" data-id="wallet">固定</button><button class="secondary" data-u06="module-hide" data-id="wallet">隐藏</button></div>' +
      '<div class="row"><div class="grow"><strong>家庭</strong></div><button class="secondary" data-u06="module-pin" data-id="family">固定</button><button class="secondary" data-u06="module-hide" data-id="family">隐藏</button></div>' +
      '<div class="row"><div class="grow"><strong>钓鱼</strong></div><button class="secondary" data-u06="module-pin" data-id="personal.fishing_log">固定</button></div>' +
      '<div class="muted">已固定: ' +
      esc((mods.pinned || []).join(", ") || "无") +
      " · 已隐藏: " +
      esc((mods.hidden || []).join(", ") || "无") +
      "</div>" +
      '<div style="display:flex;gap:8px;margin-top:14px">' +
      '<button class="primary" data-u06="apply">保存布局</button>' +
      '<button class="secondary" data-u06="cancel">取消</button>' +
      '<button class="secondary" data-u06="reset">恢复默认布局</button></div>' +
      '<p class="note">禁止永久隐藏全部设置/恢复/安全入口。隐藏 ≠ 删除业务数据。</p>';
    return html;
  }

  function renderAiDesigner() {
    var d = pcUi.design;
    var html =
      '<div class="eyebrow">U06 · AI PERSONAL DESIGNER</div><h1>自然语言界面设计。</h1>' +
      '<div class="muted">真实模型生成结构化补丁 → Schema 校验 → 预览 → 你确认后应用</div>' +
      '<div class="block"><textarea class="input" id="pcDesignReq" rows="4" placeholder="例如：让首页更简洁，减小生命球…">' +
      esc(pcUi.requirement) +
      "</textarea>" +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      '<button class="primary" data-u06="design"' +
      (pcUi.busy ? " disabled" : "") +
      ">生成设计方案</button>" +
      '<button class="secondary" data-u06="load">刷新配置</button></div></div>';
    if (d) {
      html +=
        section("变更影响") +
        '<div class="block"><div class="tag">' +
        esc(d.generationSource || "") +
        "</div>" +
        "<p class=\"muted\">修改数 " +
        ((d.changes && d.changes.length) || 0) +
        " · 隐藏入口 " +
        esc(((d.impact && d.impact.hidesEntries) || []).join(", ") || "无") +
        " · 无障碍 " +
        (d.impact && d.impact.touchesAccessibility ? "是" : "否") +
        "</p>" +
        "<p class=\"muted\">" +
        esc((d.impact && d.impact.restoreHint) || "") +
        "</p>" +
        (d.modelPreview
          ? '<pre style="white-space:pre-wrap;font-size:11px;max-height:120px;overflow:auto">' +
            esc(d.modelPreview) +
            "</pre>"
          : "") +
        '<p class="note">' +
        esc(d.disclaimer || "") +
        "</p>" +
        '<div style="display:flex;gap:8px">' +
        '<button class="primary" data-u06="apply">确认应用</button>' +
        '<button class="secondary" data-u06="cancel">放弃</button></div></div>';
    }
    html +=
      section("版本 / 主题包") +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
      '<button class="secondary" data-u06="history">加载历史</button>' +
      '<button class="secondary" data-u06="export">导出主题包</button>' +
      '<button class="secondary" data-u06="import">导入预览</button></div>';
    if (pcUi.history && pcUi.history.length) {
      html += pcUi.history
        .slice(0, 8)
        .map(function (h) {
          return (
            '<div class="q-listitem"><span class="q-liico">' + ic("chat") + '</span><span><b>' +
            esc(h.name) +
            '</strong><div class="muted">' +
            esc(h.createdAt) +
            '</div></div><button class="secondary" data-u06="restore" data-id="' +
            esc(h.id) +
            '">回滚</button></div>'
          );
        })
        .join("");
    }
    if (pcUi.pack) {
      html +=
        '<div class="note">已缓存主题包 ' +
        esc(pcUi.pack.displayName) +
        " · format " +
        esc(pcUi.pack.format) +
        " · 无 token</div>";
    }
    return html;
  }

  function installVisualLab() {
    if (typeof pages === "undefined" || typeof renderers === "undefined") return;
    if (!pages.some(function (p) {
      return p[0] === "visualLab";
    })) {
      pages.push([
        "visualLab",
        "视觉实验室",
        "spark",
        "Strands · Electric Border · Aurora",
        "开发/外观预览入口；明确 SIMULATION。",
      ]);
    }
    if (!pages.some(function (p) {
      return p[0] === "modelCenter";
    })) {
      pages.push([
        "modelCenter",
        "模型中心",
        "spark",
        "Provider · 路由 · 用量",
        "密钥永不回传 Web；仅 hasApiKey。",
      ]);
    }
    if (!pages.some(function (p) {
      return p[0] === "audioDiag";
    })) {
      pages.push([
        "audioDiag",
        "音频诊断",
        "mic",
        "PCM · ASR · TTS",
        "内部测试；不存原始音频。",
      ]);
    }
    [
      ["designStudio", "视觉设计", "settings", "Tokens · Presets · Preview", "U06 Visual Design Studio"],
      ["layoutStudio", "布局编辑", "grid", "Bento · Schema · A11y", "U06 Personal Layout Studio"],
      ["aiDesigner", "AI 设计", "spark", "NL → Patch → Preview", "U06 AI Personal Designer"],
    ].forEach(function (row) {
      if (!pages.some(function (p) {
        return p[0] === row[0];
      })) {
        pages.push(row);
      }
    });
    renderers.visualLab = function () { return qWrap("LUMI VISUAL LAB", "视觉实验室。", "生命球预设、质量与动效；六个主题预设全部保留。", visualLabPage()); };
    renderers.modelCenter = renderModelCenter;
    renderers.audioDiag = renderAudioDiag;
    renderers.agent = function () { return qWrap("LUMI AT WORK", "把想法，变成行动。", "每一步都由你掌握。", renderAgentWorkbench()); };
    renderers.studio = function () {
      if (editableLife()) return PrivateTools.designer() +
        '<details><summary class="q-textbtn">更多创建方式与历史候选</summary>'+renderStudioWorkbench()+'</details>';
      return (
        qHead("STUDIO / CREATE", "想要的功能，<br>自己创造。", "你描述生活，Lumi 帮你把想法变成工具。") +
        '<div class="q-hero q-studiohero"><div class="q-tag"><span class="q-dot"></span>LUMI STUDIO / 01</div><h2>从一个小想法，<br>开始。</h2><p>记录、统计、管理。<br>为你自己的生活设计。</p><div class="q-orbwrap">' + qOrb() + "</div></div>" +
        '<div class="q-section">' + String(renderStudioWorkbench()).replace(/<div class="eyebrow">[^<]*<\/div>/,"").replace(/<h1[^>]*>[\s\S]*?<\/h1>/,"") + "</div>"
      );
    };
    renderers.designStudio = function () { return qWrap("PERSONAL DESIGN", "界面设计。", "颜色、主题与预览；确认后才应用。", renderDesignStudio()); };
    renderers.layoutStudio = function () { return qWrap("PERSONAL DESIGN / 02", "布局编辑。", "调整组件顺序与显隐，预览与正式配置隔离。", renderLayoutStudio()); };
    renderers.aiDesigner = function () { return qWrap("AI DESIGNER", "让 Lumi 帮你设计。", "描述需求，预览方案，确认后应用。", renderAiDesigner()); };
  }

  function boot() {
    if (!installRenderers()) {
      setTimeout(boot, 50);
      return;
    }
    installVisualLab();
    if (window.LiquidAsync) {
      [['today','today'],['schedule','today'],['life','life'],['memory','memory'],['profile','me'],['agent','agent'],['studio','studio']].forEach(function (pair) {
        renderers[pair[0]] = LiquidAsync.decorate(pair[1], renderers[pair[0]]);
      });
      document.addEventListener('li:async-timeout', function () { safeRender(false); });
      document.addEventListener('li:retry', function (event) {
        if (Object.prototype.hasOwnProperty.call(proj, event.detail)) {
          requestProjection(event.detail); safeRender(false);
        }
      });
    }
    patchNav();
    applyExperienceFlags();
    requestCore();
    post({ type: "ready", page: (window.state && state.page) || "today" });
    safeRender(false);
    // Defer heavy projections + personal config (U07 cold-start)
    setTimeout(requestHeavy, 1000);
    setTimeout(function () {
      pcLoad();
    }, 1600);
    if (window.LumiEngine && typeof LumiEngine.bootstrap === "function") {
      try {
        LumiEngine.bootstrap();
      } catch (e) {}
    }
    document.addEventListener("click", function (ev) {
      var t = ev.target.closest && ev.target.closest("[data-u06-page]");
      if (t) {
        pcUi.editPage = t.getAttribute("data-u06-page") || "today";
        if (typeof state !== "undefined") state.page = "layoutStudio";
        safeRender(false);
      }
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        try {
          if (window.LumiEngine && LumiEngine.setConfig) {
            LumiEngine.setConfig({ reduceMotion: true, _paused: true }, false);
          }
        } catch (e) {}
      } else {
        applyExperienceFlags();
      }
    });
  }

  if (document.readyState === "complete" || document.readyState === "interactive") {
    setTimeout(boot, 0);
  } else {
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(boot, 0);
    });
  }
})();
