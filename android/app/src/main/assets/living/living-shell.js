/* Lumivance U02 Living Light App Shell — trusted overlay (no tokens). */
(function () {
  if (window.__lumivanceU02Shell) return;
  window.__lumivanceU02Shell = true;

  var proj = { today: null, life: null, memory: null, me: null, experience: null };
  var scrollMap = {};
  var chat = [];
  var chatPending = false;
  var chatStreaming = false;
  var chatRequestId = null;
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
  };
  var modelCenter = { loading: false, error: null, data: null };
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

  function post(payload, cb) {
    var h = host();
    if (!h || typeof h.postMessage !== "function") {
      if (cb) cb({ type: "error", code: "host_unavailable" });
      return;
    }
    try {
      var ret = h.postMessage(JSON.stringify(payload));
      if (ret && typeof ret.then === "function") {
        ret
          .then(function (raw) {
            var parsed = raw;
            try {
              parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
            } catch (e) {}
            if (cb) cb(parsed);
          })
          .catch(function () {
            if (cb) cb({ type: "error", code: "post_failed" });
          });
      } else if (cb) cb({ type: "ack", mode: "fire_and_forget" });
    } catch (e) {
      if (cb) cb({ type: "error", code: "post_exception" });
    }
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function toast(msg) {
    var el = document.getElementById("u02toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "u02toast";
      el.setAttribute(
        "style",
        "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9999;max-width:86%;padding:12px 16px;border-radius:16px;background:rgba(24,44,40,.92);color:#f4fff8;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.25);opacity:0;transition:opacity .2s",
      );
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.style.opacity = "0";
    }, 2600);
  }

  function applyExperienceFlags() {
    var ex = proj.experience || (proj.me && proj.me.experience) || {};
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

  function promptSheet(title, placeholder, cb) {
    var existing = document.getElementById("u02prompt");
    if (existing) existing.remove();
    var wrap = document.createElement("div");
    wrap.id = "u02prompt";
    wrap.className = "modal";
    wrap.innerHTML =
      '<div class="sheet" role="dialog" aria-modal="true">' +
      "<h2>" +
      esc(title || "输入") +
      "</h2>" +
      '<input class="input" id="u02promptInput" type="text" placeholder="' +
      esc(placeholder || "") +
      '" autocomplete="off" />' +
      '<div class="actions">' +
      '<button class="secondary" data-u02-prompt="cancel">取消</button>' +
      '<button class="primary" data-u02-prompt="ok">确定</button>' +
      "</div></div>";
    document.body.appendChild(wrap);
    var input = document.getElementById("u02promptInput");
    var finish = function (val) {
      wrap.remove();
      cb(val);
    };
    wrap.addEventListener("click", function (ev) {
      var t = ev.target.getAttribute("data-u02-prompt");
      if (t === "cancel") finish(null);
      else if (t === "ok") finish((input && input.value ? String(input.value).trim() : "") || null);
      else if (ev.target === wrap) finish(null);
    });
    setTimeout(function () {
      if (input) input.focus();
    }, 50);
  }

  function requestAll() {
    ["today", "life", "memory", "me", "experience"].forEach(function (r) {
      post({ type: "queryProjection", resource: r }, function (res) {
        if (res && res.resource) {
          proj[res.resource] = res;
          if (res.resource === "experience" || res.resource === "me") applyExperienceFlags();
          if (typeof state !== "undefined" && state.page === mapPage(res.resource)) {
            safeRender(false);
          }
        }
      });
    });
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

  function emptyState(title, body) {
    return (
      '<div class="block" style="text-align:center;padding:28px 16px">' +
      '<div class="art" style="height:72px;margin:0 auto 12px;width:96px">' +
      art("tea") +
      "</div><h3>" +
      esc(title) +
      '</h3><div class="muted">' +
      esc(body) +
      "</div></div>"
    );
  }

  function renderToday() {
    var t = proj.today || {};
    var name = t.displayName ? "，" + t.displayName : "";
    var greet = t.greeting || "你好";
    var dateLabel = t.dateLabel || "";
    var todos = t.todos || [];
    var schedules = t.schedules || [];
    var suggestions = t.suggestions || [];
    var listHtml = "";
    if (!todos.length && !schedules.length) {
      listHtml = emptyState("今天还很清静", "没有示例待办。添加真实事项后会出现在这里。");
    } else {
      listHtml = '<div class="list">';
      for (var i = 0; i < schedules.length; i++) {
        var s = schedules[i];
        listHtml +=
          '<div class="row"><span class="grow"><strong>' +
          esc(s.title) +
          '</strong></span><span class="time">' +
          esc(s.time || "") +
          "</span></div>";
      }
      for (var j = 0; j < todos.length; j++) {
        var x = todos[j];
        listHtml +=
          '<div class="row" data-todo-id="' +
          esc(x.id) +
          '"><button class="check ' +
          (x.done ? "on" : "") +
          '" data-u02="todo-toggle" aria-label="' +
          esc(x.title) +
          '">' +
          (x.done ? "✓" : "") +
          '</button><span class="grow ' +
          (x.done ? "done" : "") +
          '"><strong>' +
          esc(x.title) +
          '</strong></span><button class="secondary" data-u02="todo-del" style="min-height:36px;padding:6px 10px">删除</button></div>';
      }
      listHtml += "</div>";
    }
    var sug =
      suggestions.length > 0
        ? suggestions
            .map(function (s) {
              return (
                '<div class="block" style="margin-top:10px"><h3>' +
                esc(s.title) +
                '</h3><div class="muted">' +
                esc(s.reason) +
                " · 本地规则建议</div></div>"
              );
            })
            .join("")
        : '<div class="muted" style="padding:8px 0">暂无基于本机数据的生活建议。</div>';

    return (
      '<div class="eyebrow">' +
      esc(dateLabel) +
      "</div><h1>" +
      esc(greet) +
      name +
      "。<br>今天慢慢来。</h1><div class=\"hero\"><div class=\"eyebrow\" style=\"color:#42634f\">YOUR LUMI</div><div class=\"hero-title\">生活有光，<br>我在身旁。</div><p>点一下，和我聊聊。</p>" +
      orb() +
      '<button class="primary" data-go="assistant"><span>' +
      ic("spark") +
      " &nbsp;和 Lumi 说说话</span>" +
      ic("mic") +
      "</button><div class=\"muted\" style=\"margin-top:8px\">" +
      esc(t.voiceNote || "语音需主动开始；无麦时诚实降级") +
      "</div></div>" +
      section("今天的安排", "全部", "life") +
      listHtml +
      '<div style="margin:10px 0 6px"><button class="secondary" data-u02="todo-add" style="width:100%">添加待办（需审批）</button></div>' +
      section("留一点时间给自己", "记忆", "memory") +
      sug
    );
  }

  function renderLife() {
    var L = proj.life || {};
    var modules = L.modules || [];
    var filters = L.filters || ["全部", "家庭", "健康", "兴趣", "私人"];
    var segs = filters
      .map(function (x) {
        return (
          '<button class="' +
          (lifeFilter === x ? "selected" : "") +
          '" data-u02="life-filter" data-filter="' +
          esc(x) +
          '">' +
          esc(x) +
          "</button>"
        );
      })
      .join("");
    var tiles = modules
      .filter(function (m) {
        var cat = (m.displayConfig && m.displayConfig.category) || "";
        return lifeFilter === "全部" || cat === lifeFilter;
      })
      .map(function (m) {
        var avail = m.availability === "available";
        var sub = (m.displayConfig && m.displayConfig.subtitle) || "";
        return (
          '<button class="tile" data-u02="module" data-module="' +
          esc(m.moduleId) +
          '" data-available="' +
          (avail ? "1" : "0") +
          '">' +
          ic(m.icon || "grid") +
          "<h3>" +
          esc(m.title) +
          "</h3><small>" +
          esc(sub) +
          (avail ? "" : " · 未实现") +
          "</small></button>"
        );
      })
      .join("");
    return (
      '<div class="eyebrow">MY LIFE / SPACE</div><h1>我的生活。</h1><div class="muted">模块可用性来自可信业务层，不会把设计卡片伪装成已实现。</div><div class="segments">' +
      segs +
      '</div><div class="bento">' +
      tiles +
      '<button class="tile wide" data-go="studio">' +
      ic("plus") +
      "<h3>创造属于你的功能</h3><small>Studio 完整生成属后续阶段；此处为扩展入口。</small></button></div>" +
      section("本月生活概览") +
      '<div class="block"><div class="muted">不展示演示预算金额</div><div class="muted" style="margin-top:8px">' +
      esc((L.overview && L.overview.note) || "") +
      "</div></div>"
    );
  }

  function renderAssistant() {
    var body = "";
    if (!chat.length) {
      body =
        '<div class="assistant-hero">' +
        orb() +
        '<div class="eyebrow">LUMI / YOUR PERSONAL AI</div><h1>今天想聊点什么？</h1><div class="muted">真实 SSE 流式对话；失败时诚实提示，不伪造回答、不用假计时器。</div></div><div class="chips" style="justify-content:center;margin:12px 0">' +
        ["周末家庭计划", "整理今日待办", "创造私人模块"]
          .map(function (x) {
            return '<button class="chip" data-u02="suggest">' + esc(x) + "</button>";
          })
          .join("") +
        "</div>";
    } else {
      body = chat
        .map(function (m, idx) {
          if (m.role === "user") return '<div class="chatbubble">' + esc(m.text) + "</div>";
          return (
            '<div class="answer" data-chat-idx="' +
            idx +
            '"><div class="taskstatus">' +
            ic("spark") +
            " Lumi · " +
            (m.streaming ? "流式生成中" : m.pending ? "正在请求真实模型" : m.ok === false ? "未能完成" : "回复") +
            "</div>" +
            (m.pending && !m.text
              ? '<div class="statusdot" style="margin:12px"></div>'
              : "<p data-stream-text=\"1\">" + esc(m.text || "") + "</p>") +
            (m.uiPlan ? '<div class="uiplan-mount" data-uiplan-idx="' + idx + '"></div>' : "") +
            "</div>"
          );
        })
        .join("");
    }
    var stopBtn = chatStreaming
      ? '<button class="secondary" data-u02="stream-stop">停止</button>'
      : "";
    return (
      '<div class="segments"><button class="selected" data-go="assistant">对话</button><button data-go="agent">任务</button><button data-go="studio">创造</button></div>' +
      body +
      '<div class="prompt ' +
      (chatPending || chatStreaming ? "energy" : "") +
      '"><textarea id="chatbox" rows="1" placeholder="跟 Lumi 说点什么…" aria-label="助手输入"></textarea><div class="prompt-actions"><button class="iconbtn" data-u02="attach" aria-label="附件（后续）">' +
      ic("plus") +
      '</button><button class="iconbtn" data-go="voice" aria-label="语音入口">' +
      ic("mic") +
      "</button>" +
      stopBtn +
      '<button class="primary" data-u02="send" ' +
      (chatPending || chatStreaming ? "disabled" : "") +
      ">发送</button></div></div>"
    );
  }

  function renderMemory() {
    var M = proj.memory || {};
    var segs = ["日记", "相册", "时间轴"]
      .map(function (x) {
        return (
          '<button class="' +
          (memoryTab === x ? "selected" : "") +
          '" data-u02="memory-tab" data-tab="' +
          esc(x) +
          '">' +
          esc(x) +
          "</button>"
        );
      })
      .join("");
    var content = "";
    if (memoryTab === "相册") {
      var album = M.album || [];
      if (!album.length) {
        content = emptyState("还没有相册元数据", "原型插画不会冒充你的真实照片。");
      } else {
        content =
          '<div class="gallery">' +
          album
            .map(function (a) {
              return (
                '<div class="photo small"><span>' +
                esc(a.caption || a.localUriHint || "条目") +
                "</span></div>"
              );
            })
            .join("") +
          "</div>";
      }
    } else if (memoryTab === "时间轴") {
      var longTerm = M.longTerm || [];
      content =
        '<div class="muted" style="margin-bottom:10px">时间轴区分用户日记与（可选）长期记忆；默认不混合。</div>' +
        (M.longTermEnabled
          ? longTerm.length
            ? longTerm
                .map(function (m) {
                  return (
                    '<div class="row"><div class="grow"><strong>长期记忆</strong><div class="muted">' +
                    esc(m.content) +
                    "</div></div></div>"
                  );
                })
                .join("")
            : emptyState("长期记忆已开启", "尚无条目")
          : emptyState("长期记忆关闭", "跨会话 AI 记忆需显式开启（默认关）"));
    } else {
      var diaries = M.diaries || [];
      if (!diaries.length) {
        content = emptyState("还没有日记", "写下真实的一天，而不是示例文案。");
      } else {
        content = diaries
          .map(function (d) {
            return (
              '<div class="row"><div class="grow"><strong>' +
              esc(d.title) +
              '</strong><div class="muted">' +
              esc(d.body) +
              "</div></div></div>"
            );
          })
          .join("");
      }
    }
    return (
      '<div class="eyebrow">YOUR LITTLE MOMENTS</div><h1>把时光留下。</h1><div class="segments">' +
      segs +
      "</div>" +
      content +
      section("新的记忆") +
      '<button class="primary" data-u02="diary-new" style="width:100%">写一条日记（需审批）</button>'
    );
  }

  function renderProfile() {
    var me = proj.me || {};
    var kind = me.kind || "none";
    var label =
      kind === "registered" ? "正式账户" : kind === "guest" ? "访客体验" : "尚未建立会话";
    var name =
      kind === "registered" ? "你好" : kind === "guest" ? "你好，访客" : "尚未登录";
    return (
      '<div class="eyebrow">YOUR SPACE</div><div style="display:flex;gap:15px;align-items:center;margin:13px 0 23px"><div class="photo" style="width:66px;height:66px;border-radius:50%;flex-shrink:0">' +
      art("forest") +
      "</div><div><h1 style=\"margin:0;font-size:25px\">" +
      esc(name) +
      '</h1><div class="muted">' +
      esc(label) +
      " · 身份由 Identity 3.1 管理</div></div></div>" +
      section("身份与安全") +
      '<div class="list">' +
      '<button class="row" data-u02="open-identity"><div class="grow"><strong>身份中心</strong><div class="muted">资料 · 会话 · 迁移 · 本机锁</div></div>' +
      ic("arrow") +
      "</button>" +
      '<button class="row" data-u02="open-identity-devices"><div class="grow"><strong>设备与会话</strong><div class="muted">查看与撤销</div></div>' +
      ic("arrow") +
      "</button></div>" +
      section("我的 Lumivance") +
      '<div class="list">' +
      rowGo("settings", "外观与个性化", "主题 · 动效 · 高对比度", "appearance") +
      rowGo("spark", "模型中心", "Provider · 路由 · 用量（密钥不回传）", "modelCenter") +
      rowGo("spark", "音频诊断", "内部测试 · PCM/ASR/TTS · 不存原始音频", "audioDiag") +
      rowGo("layers", "Agent 任务", "执行 · 审批 · 记录", "agent") +
      rowGo("grid", "Studio 创造", "私人模块 · 版本管理", "studio") +
      "</div>" +
      section("数据与安全") +
      '<div class="list">' +
      rowGo("shield", "隐私与数据", "授权 · 导出 · 清除", "privacy") +
      rowGo("info", "关于与合规", "paymentsEnabled=false · NO_GO_PUBLIC", "about") +
      "</div>" +
      '<div class="muted" style="margin-top:14px">localLock=' +
      esc(String(!!me.localLockEnabled)) +
      " · auth=" +
      esc(me.auth || "") +
      "</div>"
    );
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

  function installRenderers() {
    if (typeof renderers === "undefined") return false;
    renderers.today = renderToday;
    renderers.life = renderLife;
    renderers.assistant = renderAssistant;
    renderers.memory = renderMemory;
    renderers.profile = renderProfile;
    renderers.voice = function () {
      var levelPct = Math.round((Number(voiceUi.audioLevel) || 0) * 100);
      var live = !voiceUi.preview && voiceUi.mode !== "SIMULATION" && voiceUi.mode !== "PREVIEW";
      var badge = live
        ? '<div class="lumi-sim-badge" style="background:rgba(36,110,80,.9)">LIVE · 真实会话</div>'
        : '<div class="lumi-sim-badge">PREVIEW / SIMULATION · 非真实麦</div>';
      var busy = voiceUi.state === "listening" || voiceUi.state === "thinking" || voiceUi.state === "speaking";
      return (
        '<div class="voicepanel">' +
        badge +
        '<div class="eyebrow">LUMI / VOICE SESSION</div>' +
        orb() +
        "<h1>语音交流</h1>" +
        '<div class="muted">需你主动开始。将说明并申请麦克风权限；MuMu/无麦设备会诚实降级。不保存原始音频。</div>' +
        '<div class="block" style="margin:12px 0"><strong>状态 · ' +
        esc(String(voiceUi.state || "idle").toUpperCase()) +
        '</strong><div class="muted" id="voiceCaption">' +
        esc(voiceUi.caption || "") +
        '</div><div class="muted" style="margin-top:8px">电平 ' +
        levelPct +
        "% · asr=" +
        (voiceUi.asr ? "on" : "off") +
        " · tts=" +
        (voiceUi.tts ? "on" : "off") +
        '</div><div style="height:8px;border-radius:999px;background:rgba(0,0,0,.08);margin-top:10px;overflow:hidden"><div id="voiceLevelBar" style="height:100%;width:' +
        levelPct +
        '%;background:#2f6b52;transition:width .08s linear"></div></div></div>' +
        '<div class="voicecontrols">' +
        '<button data-go="assistant"><span class="iconbtn">' +
        ic("keyboard") +
        "</span>返回文字</button>" +
        (busy
          ? '<button data-u02="voice-pause"><span class="iconbtn">' +
            ic("layers") +
            "</span>暂停</button><button data-u02=\"voice-stop\"><span class=\"iconbtn\">" +
            ic("info") +
            "</span>结束</button>"
          : '<button data-u02="voice-start"><span class="iconbtn main">' +
            ic("mic") +
            "</span>" +
            (voiceUi.state === "paused" ? "继续" : "开始语音") +
            "</button>") +
        "</div>" +
        '<p class="note">开始前会请求麦克风权限，仅用于本会话听写；原始音频不落盘。</p></div>'
      );
    };
    renderers.modelCenter = renderModelCenter;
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
      body = '<div class="muted">正在从服务端拉取 Provider 列表…</div>';
    } else if (modelCenter.error) {
      body =
        '<div class="block"><strong>无法加载模型中心</strong><div class="muted">' +
        esc(modelCenter.error) +
        "</div></div>";
    } else if (!modelCenter.data) {
      body =
        '<div class="muted">尚未加载。点击下方刷新（需有效服务端登录；密钥永不回传到 Web）。</div>';
    } else {
      var d = modelCenter.data;
      var rows = "";
      if (d.system) {
        rows += providerRow(d.system, true);
      }
      var list = d.providers || [];
      for (var i = 0; i < list.length; i++) rows += providerRow(list[i], false);
      if (!rows) {
        rows = emptyState("还没有用户 Provider", "可在服务端配置；此处只展示 hasApiKey 布尔值，不回显密钥。");
      } else {
        rows = '<div class="list">' + rows + "</div>";
      }
      body = rows;
    }
    return (
      '<div class="eyebrow">MODEL CENTER</div><h1>模型中心。</h1>' +
      '<div class="muted">只读代理 /v1/ai/center/* · API Key 永不出现在 Web。</div>' +
      body +
      '<div style="margin-top:14px;display:flex;gap:8px">' +
      '<button class="primary" data-u02="model-refresh" style="flex:1">刷新 Provider</button>' +
      '<button class="secondary" data-go="profile">返回</button></div>'
    );
  }

  function providerRow(p, isSystem) {
    return (
      '<div class="row"><div class="grow"><strong>' +
      esc(p.label || p.id || "provider") +
      "</strong><div class=\"muted\">" +
      esc(p.kind || "") +
      (isSystem ? " · system" : "") +
      " · " +
      esc(p.baseUrl || "") +
      " · hasApiKey=" +
      (p.hasApiKey ? "true" : "false") +
      (p.enabled === false ? " · disabled" : "") +
      "</div></div></div>"
    );
  }

  function safeRender(scrollTop) {
    saveScroll();
    if (typeof render === "function") {
      try {
        render(!!scrollTop);
      } catch (e) {}
    }
    restoreScroll();
    wireDom();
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
      var kind = UI_PLAN_TYPES[c.type];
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

  function wireDom() {
    document.querySelectorAll("[data-u02]").forEach(function (el) {
      if (el.__u02) return;
      el.__u02 = true;
      el.addEventListener("click", function (ev) {
        var act = el.getAttribute("data-u02");
        if (act === "todo-toggle") {
          var row = el.closest("[data-todo-id]");
          if (!row) return;
          post(
            {
              type: "capabilityIntent",
              capabilityId: "todo.update",
              params: { id: row.getAttribute("data-todo-id"), done: !el.classList.contains("on") },
            },
            function () {
              toast("已提交审批：更新待办");
            },
          );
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
          promptSheet("新待办标题", "例如：整理书桌", function (title) {
            if (!title) return;
            post(
              { type: "capabilityIntent", capabilityId: "todo.create", params: { title: title } },
              function () {
                toast("已提交审批：创建待办");
              },
            );
          });
        } else if (act === "life-filter") {
          lifeFilter = el.getAttribute("data-filter") || "全部";
          safeRender(false);
        } else if (act === "module") {
          var avail = el.getAttribute("data-available") === "1";
          var mid = el.getAttribute("data-module");
          toast(avail ? "打开模块契约：" + mid : "模块尚未实现：" + mid);
        } else if (act === "memory-tab") {
          memoryTab = el.getAttribute("data-tab") || "日记";
          safeRender(false);
        } else if (act === "diary-new") {
          promptSheet("日记标题", "给这段时光起个名字", function (t) {
            if (!t) return;
            promptSheet("日记内容", "写一点想留下的话", function (b) {
              if (!b) return;
              post(
                {
                  type: "capabilityIntent",
                  capabilityId: "diary.create",
                  params: { title: t, body: b },
                },
                function () {
                  toast("已提交审批：写日记");
                },
              );
            });
          });
        } else if (act === "open-identity") {
          post({ type: "openIdentity" });
        } else if (act === "open-identity-devices") {
          post({ type: "openIdentity" });
        } else if (act === "suggest") {
          var box = document.getElementById("chatbox");
          if (box) box.value = el.textContent || "";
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
      ta.addEventListener("input", function () {
        ta.style.height = "auto";
        ta.style.height = Math.min(140, ta.scrollHeight) + "px";
      });
    }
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
    if (typeof res.audioLevel === "number") voiceUi.audioLevel = res.audioLevel;
    if (typeof res.asrAvailable === "boolean") voiceUi.asrAvailable = res.asrAvailable;
    if (typeof res.ttsAvailable === "boolean") voiceUi.ttsAvailable = res.ttsAvailable;
    var map = {
      idle: "IDLE",
      listening: "LISTENING",
      thinking: "THINKING",
      speaking: "SPEAKING",
      paused: "PAUSED",
    };
    publishLumiVoice(map[voiceUi.state] || "IDLE", voiceUi.audioLevel);
    var bar = document.getElementById("voiceLevelBar");
    if (bar) bar.style.width = Math.round((voiceUi.audioLevel || 0) * 100) + "%";
    var cap = document.getElementById("voiceCaption");
    if (cap) cap.textContent = voiceUi.caption || "";
  }

  function sendChat() {
    var ta = document.getElementById("chatbox");
    var text = ta ? String(ta.value || "").trim() : "";
    if (!text || chatPending || chatStreaming) return;
    chat.push({ role: "user", text: text });
    chat.push({ role: "assistant", text: "", pending: true, streaming: true, ok: true });
    chatPending = true;
    chatStreaming = true;
    chatRequestId = null;
    if (ta) ta.value = "";
    publishLumiTask("THINKING");
    safeRender(false);
    // Prefer real SSE streaming path (no fake timers).
    post({ type: "assistantStream", text: text }, function (res) {
      if (res && res.requestId) chatRequestId = res.requestId;
      if (res && res.ok === false && !chatStreaming) {
        // Terminal error already handled via host events in most cases.
      }
      if (res && res.ok === false && res.code === "auth_required") {
        finishStreamError(res.message || "需要有效服务端会话");
      }
      // Ack only — deltas arrive via __lumivanceOnHostEvent.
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

  function finishStreamError(message) {
    chatStreaming = false;
    chatPending = false;
    var msg = currentAssistantMsg();
    if (msg) {
      msg.pending = false;
      msg.streaming = false;
      msg.ok = false;
      msg.text = message || msg.text || "无法获取真实回答";
    }
    publishLumiTask("ERROR");
    safeRender(false);
  }

  function finishStreamDone(reply, uiPlan) {
    chatStreaming = false;
    chatPending = false;
    var msg = currentAssistantMsg();
    if (msg) {
      msg.pending = false;
      msg.streaming = false;
      msg.ok = true;
      if (reply) msg.text = reply;
      if (uiPlan) msg.uiPlan = uiPlan;
    }
    publishLumiTask("IDLE");
    safeRender(false);
  }

  function appendStreamDelta(delta) {
    if (!delta) return;
    var msg = currentAssistantMsg();
    if (!msg) {
      msg = { role: "assistant", text: "", pending: true, streaming: true, ok: true };
      chat.push(msg);
    }
    msg.text = (msg.text || "") + delta;
    msg.streaming = true;
    msg.pending = true;
    publishLumiTask("THINKING");
    // Prefer in-place text update to avoid full re-render flicker during deltas.
    var nodes = document.querySelectorAll("[data-stream-text]");
    var last = nodes.length ? nodes[nodes.length - 1] : null;
    if (last) {
      last.textContent = msg.text;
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
  }

  window.__lumivanceOnHostEvent = function (evt) {
    if (!evt) return;
    if (evt.type === "projection" && evt.resource) {
      proj[evt.resource] = evt;
      if (evt.resource === "experience" || evt.resource === "me") applyExperienceFlags();
      if (typeof state !== "undefined" && state.page === mapPage(evt.resource)) safeRender(false);
    }
    if (evt.type === "projectionDirty" && evt.resource) {
      post({ type: "queryProjection", resource: evt.resource }, function (res) {
        if (res && res.resource) {
          proj[res.resource] = res;
          if (typeof state !== "undefined" && state.page === mapPage(res.resource)) safeRender(false);
        }
      });
    }
    if (evt.type === "capabilityResult" && evt.executed) {
      requestAll();
      toast(evt.message || "已更新");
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
      applyVoiceState(evt);
      if (typeof state !== "undefined" && state.page === "voice") {
        // Level-only updates skip full render
        if (evt.reason === "rms" || evt.reason === "pump") {
          var bar = document.getElementById("voiceLevelBar");
          if (bar) bar.style.width = Math.round((voiceUi.audioLevel || 0) * 100) + "%";
          var cap = document.getElementById("voiceCaption");
          if (cap) cap.textContent = voiceUi.caption || "";
        } else {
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
      if (evt.requestId) chatRequestId = evt.requestId;
      if (evt.phase === "started") {
        chatStreaming = true;
        publishLumiTask("THINKING");
      } else if (evt.phase === "delta") {
        appendStreamDelta(evt.delta || "");
      } else if (evt.phase === "artifact" && evt.uiPlan) {
        var mArt = currentAssistantMsg();
        if (mArt) mArt.uiPlan = evt.uiPlan;
      } else if (evt.phase === "done") {
        finishStreamDone(evt.reply || null, evt.uiPlan || null);
      } else if (evt.phase === "cancelled") {
        chatStreaming = false;
        chatPending = false;
        var mCancel = currentAssistantMsg();
        if (mCancel) {
          mCancel.pending = false;
          mCancel.streaming = false;
          if (!mCancel.text) mCancel.text = "（已停止）";
        }
        publishLumiTask("IDLE");
        safeRender(false);
      } else if (evt.phase === "error") {
        finishStreamError(evt.message || "流式对话失败");
      }
    }
  };

  // Patch goTo to persist scroll + notify host
  function patchNav() {
    if (typeof window.goTo !== "function") return;
    var orig = window.goTo;
    window.goTo = function (page) {
      saveScroll();
      orig(page);
      post({ type: "pageChanged", page: String(page || "") });
      restoreScroll();
      wireDom();
    };
  }

  function visualLabPage() {
    var cfg = (window.LumiEngine && LumiEngine.getConfig()) || {};
    var caps = (window.LumiEngine && LumiEngine.caps()) || {};
    var presets = (window.LumiPresets && LumiPresets.ids) || [];
    return (
      '<div class="lumi-lab">' +
      '<div class="lumi-sim-badge">PREVIEW / SIMULATION · 不发真实 AI · 不开麦克风</div>' +
      '<div class="eyebrow">LUMI VISUAL LAB</div><h1>视觉实验室。</h1>' +
      '<div class="muted">WebGL2=' +
      (caps.webgl2 ? "yes" : "no") +
      " · FPS≈" +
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
    renderers.visualLab = visualLabPage;
    renderers.modelCenter = renderModelCenter;
    renderers.audioDiag = renderAudioDiag;
    // Me → lab entry via settings patch
    var origProfile = renderers.profile;
    if (origProfile && !origProfile.__lumiPatched) {
      renderers.profile = function () {
        var html = origProfile();
        return (
          html +
          '<div style="margin-top:12px"><button class="secondary" style="width:100%" data-go="visualLab">打开 Lumi Visual Lab</button></div>'
        );
      };
      renderers.profile.__lumiPatched = true;
    }
  }

  function boot() {
    if (!installRenderers()) {
      setTimeout(boot, 50);
      return;
    }
    installVisualLab();
    patchNav();
    applyExperienceFlags();
    requestAll();
    post({ type: "ready", page: (window.state && state.page) || "today" });
    safeRender(false);
    if (window.LumiEngine && typeof LumiEngine.bootstrap === "function") {
      try {
        LumiEngine.bootstrap();
      } catch (e) {}
    }
    // Pause expensive orb when tab hidden
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && typeof cancelAnimationFrame === "function") {
        /* orb loops cancel inside preview when canvas missing */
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
