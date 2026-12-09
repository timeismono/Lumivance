/* Lumivance Hybrid P2 overlay — bind Today .list to LocalLifeStore projection. */
(function () {
  if (window.__lumivanceHybridOverlay) return;
  window.__lumivanceHybridOverlay = true;

  var lastProj = null;
  var applying = false;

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
      } else if (cb) {
        cb({ type: "ack", mode: "fire_and_forget" });
      }
    } catch (e) {
      if (cb) cb({ type: "error", code: "post_exception" });
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isTodayVisible() {
    if (window.state && state.page === "today") return true;
    var active = document.querySelector(".nav button.active");
    if (active && (active.textContent || "").indexOf("今天") >= 0) return true;
    return !!document.querySelector(".screen") && !document.querySelector(".bento");
  }

  function findTodayList() {
    var screen = document.querySelector(".screen");
    if (!screen) return null;
    var lists = screen.querySelectorAll(".list");
    return lists.length ? lists[0] : null;
  }

  function listLooksPatched(list) {
    return !!(list && (list.querySelector("#lumiAddTodo") || list.querySelector("[data-todo-id]")));
  }

  function renderProjection(proj) {
    if (!proj || proj.type !== "projection" || proj.resource !== "today") return;
    if (!isTodayVisible()) return;
    lastProj = proj;
    var list = findTodayList();
    if (!list) return;
    applying = true;
    var todos = proj.todos || [];
    var schedules = proj.schedules || [];
    var html = "";
    if (!todos.length && !schedules.length) {
      html =
        '<div class="muted" style="padding:12px 0">还没有今日事项（本机 LocalLifeStore）。</div>';
    } else {
      for (var i = 0; i < todos.length; i++) {
        var t = todos[i];
        html +=
          '<div class="row" data-todo-id="' +
          escapeHtml(t.id) +
          '"><button type="button" class="check ' +
          (t.done ? "on" : "") +
          '" data-lumi="toggle" aria-label="' +
          escapeHtml(t.title) +
          '">' +
          (t.done ? "✓" : "") +
          '</button><span class="grow ' +
          (t.done ? "done" : "") +
          '"><strong>' +
          escapeHtml(t.title) +
          '</strong></span><button type="button" class="secondary" data-lumi="del" style="min-height:36px;padding:6px 10px">删除</button></div>';
      }
      for (var j = 0; j < schedules.length; j++) {
        var s = schedules[j];
        html +=
          '<div class="row"><span class="grow"><strong>' +
          escapeHtml(s.title) +
          '</strong></span><span class="time">' +
          escapeHtml(s.time || "") +
          "</span></div>";
      }
    }
    html +=
      '<button type="button" class="secondary" id="lumiAddTodo" style="margin:10px 0;width:100%">添加本机待办</button>' +
      '<div class="fine" style="margin-top:4px">写入需原生审批 · bridge v2 · 已接 LocalLifeStore</div>';
    list.innerHTML = html;
    applying = false;

    var add = document.getElementById("lumiAddTodo");
    if (add) {
      add.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        var title = window.prompt("新待办标题", "");
        if (!title || !String(title).trim()) return;
        post({
          type: "capabilityIntent",
          capabilityId: "todo.create",
          requiresApproval: true,
          params: { title: String(title).trim() },
        });
      };
    }
    var toggles = list.querySelectorAll('[data-lumi="toggle"]');
    for (var k = 0; k < toggles.length; k++) {
      toggles[k].onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        var btn = e.currentTarget;
        var row = btn.closest("[data-todo-id]");
        if (!row) return;
        post({
          type: "capabilityIntent",
          capabilityId: "todo.update",
          requiresApproval: true,
          params: {
            id: row.getAttribute("data-todo-id"),
            done: !btn.classList.contains("on"),
          },
        });
      };
    }
    var dels = list.querySelectorAll('[data-lumi="del"]');
    for (var d = 0; d < dels.length; d++) {
      dels[d].onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        var row = e.currentTarget.closest("[data-todo-id]");
        if (!row) return;
        post({
          type: "capabilityIntent",
          capabilityId: "todo.delete",
          requiresApproval: true,
          params: { id: row.getAttribute("data-todo-id") },
        });
      };
    }
  }

  function refreshToday() {
    post({ type: "queryProjection", resource: "today" }, function (proj) {
      if (proj && proj.type === "projection") renderProjection(proj);
      else if (lastProj) renderProjection(lastProj);
    });
  }

  window.__lumivanceOnHostEvent = function (evt) {
    try {
      var e = typeof evt === "string" ? JSON.parse(evt) : evt;
      if (!e) return;
      if (e.type === "projection") {
        renderProjection(e);
        return;
      }
      if (e.type === "capabilityResult" || e.type === "projectionDirty") {
        refreshToday();
      }
    } catch (err) {}
  };

  if (window.__lumiPendingProjection) {
    renderProjection(window.__lumiPendingProjection);
    window.__lumiPendingProjection = null;
  }

  var _render = window.render;
  if (typeof _render === "function") {
    window.render = function () {
      var r = _render.apply(this, arguments);
      setTimeout(function () {
        if (lastProj) renderProjection(lastProj);
        else refreshToday();
      }, 50);
      return r;
    };
  }

  var screen = document.querySelector(".screen");
  if (screen && window.MutationObserver) {
    new MutationObserver(function () {
      if (applying || !lastProj || !isTodayVisible()) return;
      var list = findTodayList();
      if (list && !listLooksPatched(list)) renderProjection(lastProj);
    }).observe(screen, { childList: true, subtree: true });
  }

  post({ type: "ready", page: (window.state && state.page) || "today" });
  setTimeout(refreshToday, 60);
  setTimeout(refreshToday, 400);
  setTimeout(refreshToday, 1200);
})();
