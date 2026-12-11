/* Orbit Cinematic 4.2 — cinematic splash + identity orbit scene.
 *
 * Components (Web asset layer; identity is a trusted local WebView with a
 * native bridge, and the Strands engine already lives in Web assets):
 *   CinematicSplash   — full-screen 3800ms brand animation, skippable
 *   SplashTimeline    — one monotonic clock, prototype place() maths
 *   LumiCore          — existing Strands WebGL2 orb (lumi-bundle), Canvas2D fallback
 *   OrbitSatellite x6 — glass life modules, staggered entry, slow revolution
 *   OrbitTrack x3     — elliptical tracks fading in
 *   AmbientLight      — arrival glow behind the core
 *   IdentityTransition— splash -> welcome / mini-orbit auth pages / lock,
 *                       same DOM + canvas throughout (no re-initialisation)
 *
 * Timeline (prototype / GPT-HANDOFF):
 *   0-400ms     distant core appears
 *   100-1550ms  core scale .055->1, blur 3->0, fluid band lights up
 *   1130ms+     three tracks fade in, 100ms apart, 850ms each
 *   1330ms+     six satellites enter, 150ms apart, 800ms easing each
 *   2450ms+     eyebrow, 2700-3380ms wordmark + 让智能，融入生活。
 *   3800ms      transition to the real identity state
 * Revolution continues at 0.12 rad/s after entry; text stays upright;
 * satellites behind the core get z-index below it (occlusion).
 */
(function () {
  "use strict";
  var SPLASH_MS = 3800;
  var MODULES = [
    ["日程", "calendar"], ["健康", "heart"], ["记忆", "book"],
    ["统计", "chart"], ["生活", "layers"], ["创造", "spark"],
  ];
  var ICONS = {
    calendar: '<rect x="4" y="6" width="16" height="15" rx="3"/><path d="M8 3v6m8-6v6M4 11h16m-12 4h3m3 0h3"/>',
    heart: '<path d="M12 20S3 15 3 8.8C3 4 9 3 12 7c3-4 9-3 9 1.8C21 15 12 20 12 20Z"/>',
    book: '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15"/>',
    chart: '<path d="M4 20V4m0 16h17M8 16v-4m5 4V8m5 8V5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    spark: '<path d="M12 2c0 6-4 10-10 10 6 0 10 4 10 10 0-6 4-10 10-10C16 12 12 8 12 2Z"/>',
  };
  var clamp = function (x) { return Math.max(0, Math.min(1, x)); };
  var ease = function (x) { x = clamp(x); return x * x * (3 - 2 * x); }; // smoothstep
  var mix = function (a, b, x) { return a + (b - a) * x; };

  var q = new URLSearchParams(location.search);
  var testMode = q.get("ocTest") === "1";
  var stage, scene, core, ambient, title, head, sats = [], rings = [];
  var mode = "hidden"; // splash | hero | mini | hidden
  var splashActive = false, splashFinished = false, resolved = false;
  var elapsed = 0, lastTs = 0, raf = 0, seekT = null;
  var phaseBase = Math.max(0, SPLASH_MS - 1200) / 1000 * 0.28; // angle offset at splash end
  var phase = phaseBase, phaseClock = 0;
  var frameEma = 16, eco = false, reduced = false, waitingTimer = 0, waitActionsTimer = 0;
  var coreScale = 0.055;
  var pendingRoute = null; // main script may route before DOMContentLoaded build

  function isReduced() {
    if (q.get("reduce") === "1") return true;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    try {
      var cfg = JSON.parse(localStorage.getItem("lumivance.lumiVisual.v1") || "null");
      if (cfg && cfg.reduceMotion) return true; // existing MotionPolicy config
    } catch (e) {}
    var phone = document.getElementById("phone");
    return !!(phone && phone.classList.contains("reduce"));
  }

  function build() {
    stage = document.getElementById("orbitStage");
    if (!stage) return false;
    scene = stage.querySelector(".oc-scene");
    core = stage.querySelector(".oc-core");
    ambient = stage.querySelector(".oc-ambient");
    title = stage.querySelector(".oc-title");
    head = stage.querySelector(".oc-head");
    rings = Array.prototype.slice.call(stage.querySelectorAll(".oc-ring"));
    sats = MODULES.map(function (m) {
      var el = document.createElement("div");
      el.className = "oc-sat";
      el.innerHTML = "<i></i><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\">" + ICONS[m[1]] +
        "</svg><span>" + m[0] + "</span>";
      scene.appendChild(el);
      return el;
    });
    var skip = stage.querySelector(".oc-skip");
    if (skip) skip.addEventListener("click", function (e) { e.stopPropagation(); finishSplash("skip"); });
    stage.addEventListener("click", function () {
      if (splashActive && !splashFinished && elapsed > 250) finishSplash("tap");
    });
    var retry = stage.querySelector(".oc-retry");
    if (retry) retry.addEventListener("click", function () {
      showWaiting(false);
      post({ type: "splashRetry" });
      armWaitingTimers();
    });
    var toWelcome = stage.querySelector(".oc-towelcome");
    if (toWelcome) toWelcome.addEventListener("click", function () {
      post({ type: "splashWelcome" });
      resolve("welcome");
    });
    return true;
  }

  function post(payload) {
    if (typeof window.__orbitPost === "function") window.__orbitPost(payload);
  }
  function hasHost() {
    return !!(window.LumivanceIdentityHost &&
      typeof window.LumivanceIdentityHost.postMessage === "function");
  }

  /* SplashTimeline.place — prototype orbit maths, verbatim constants. */
  function place(t) {
    if (!scene) return;
    var w = scene.clientWidth, h = scene.clientHeight;
    if (!w || !h) return;
    var intro = splashActive && !reduced;
    var tt = intro ? t : SPLASH_MS;
    if (splashActive) {
      var arrival = ease((tt - 100) / 1450);
      coreScale = mix(0.055, 1, arrival);
      core.style.transform = "translateY(-50%) scale(" + coreScale + ")";
      core.style.opacity = String(ease(tt / 420));
      core.style.filter = "blur(" + mix(3, 0, arrival) + "px)";
      ambient.style.opacity = String(ease((tt - 480) / 1350));
      rings.forEach(function (r, i) {
        var f = ease((tt - 1130 - i * 100) / 850);
        r.style.opacity = String(f * [0.8, 0.48, 0.3][i]);
        r.style.transform = "rotate(" + [-19, 19, -51][i] + "deg) scale(" + mix(0.55, 1, f) + ")";
      });
      var tf = ease((tt - 2700) / 680);
      title.style.opacity = String(tf);
      title.style.transform = "translateY(" + mix(12, 0, tf) + "px)";
      head.style.opacity = String(ease((tt - 2450) / 700));
    }
    sats.forEach(function (el, i) {
      var a = i * Math.PI / 3 + (intro ? Math.max(0, tt - 1200) / 1000 * 0.28 : phase) - 0.45;
      var y = Math.sin(a), x = Math.cos(a);
      var sc = 0.83 + 0.17 * (y + 1) / 2;
      var f = intro ? ease((tt - 1330 - i * 150) / 800) : 1;
      var r = mix(1.38, 1, f);
      el.style.left = (w / 2 + w * 0.365 * x * r) + "px";
      el.style.top = (h / 2 + h * 0.35 * y * r) + "px";
      el.style.transform = "translate(-50%,-50%) scale(" + (sc * mix(0.46, 1, f)) +
        ") rotate(" + (x * 5) + "deg)";
      el.style.opacity = String(f * (0.78 + 0.22 * (y + 1) / 2));
      el.style.zIndex = y > 0 ? "4" : "1"; // behind core (z3) when passing at back
    });
  }

  function drawFallbackCore(ms) {
    // Canvas2D degradation when WebGL2/Strands is unavailable: fluid band
    // inside the same glass shell — never a static image.
    var c = core.querySelector("canvas.orbcanvas");
    if (!c || c.style.opacity === "0") return;
    var ctx = c.getContext("2d");
    if (!ctx) return;
    var W = c.width, H = c.height, t = reduced ? 0 : ms / 2500;
    ctx.clearRect(0, 0, W, H);
    var g = ctx.createLinearGradient(0, H * 0.3, W, H * 0.7);
    g.addColorStop(0, "rgba(116,169,215,0)");
    g.addColorStop(0.25, "#8ce3c7");
    g.addColorStop(0.5, "#fff4c8");
    g.addColorStop(0.75, "#71c9b8");
    g.addColorStop(1, "rgba(105,182,212,0)");
    for (var i = 0; i < 21; i++) {
      ctx.beginPath();
      for (var x = 0; x <= W; x += 4) {
        var u = x / W, env = Math.sin(Math.PI * u);
        var y = H / 2 + Math.sin(u * 6.3 + t * 0.8) * H * 0.11 * env +
          Math.sin(u * 8.8 - t + i * 0.12) * H * 0.045 * env + (i - 10) * H * 0.008 * env;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = g;
      ctx.globalAlpha = 0.22 + (1 - Math.abs(i - 10) / 11) * 0.4;
      ctx.lineWidth = i === 10 ? 5 : 2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function applyEco() {
    if (eco) return;
    eco = true;
    stage.classList.add("oc-eco");
    try {
      if (window.LumiEngine) LumiEngine.setConfig({ quality: "Eco" }, false);
    } catch (e) {}
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (document.visibilityState !== "visible") { lastTs = ts; return; }
    var dt = lastTs ? Math.min(ts - lastTs, 100) : 16;
    lastTs = ts;
    frameEma = frameEma * 0.92 + dt * 0.08;
    if (seekT != null) { place(seekT); drawFallbackCore(seekT); return; }
    if (splashActive && !splashFinished) {
      elapsed += dt; // monotonic visible-time clock; background pauses it
      if (elapsed > 900 && frameEma > 26) applyEco();
      place(elapsed);
      drawFallbackCore(elapsed);
      if (elapsed >= (reduced ? 350 : SPLASH_MS)) finishSplash("complete");
      return;
    }
    if (mode !== "hidden" && !reduced) {
      phaseClock += dt / 1000;
      phase = phaseBase + phaseClock * 0.12; // ~52s per revolution
      place(SPLASH_MS);
      drawFallbackCore(ts);
    }
  }

  function setMode(next) {
    mode = next;
    stage.className = "oc-stage oc-" + next + (eco ? " oc-eco" : "");
    var phone = document.getElementById("phone");
    if (phone) phone.dataset.oc = next;
    if (next !== "splash") {
      core.style.transform = "translateY(-50%) scale(1)";
      core.style.opacity = "1";
      core.style.filter = "none";
      coreScale = 1;
      ambient.style.opacity = "1";
      rings.forEach(function (r, i) {
        r.style.opacity = String([0.8, 0.48, 0.3][i]);
        r.style.transform = "rotate(" + [-19, 19, -51][i] + "deg) scale(1)";
      });
      place(SPLASH_MS);
    }
  }

  function showWaiting(actions) {
    var wait = stage.querySelector(".oc-wait");
    if (!wait) return;
    wait.classList.add("show");
    var box = wait.querySelector(".oc-wait-actions");
    if (box) box.classList.toggle("show", !!actions);
    var note = stage.querySelector(".oc-note");
    if (note) note.style.display = "none";
  }
  function armWaitingTimers() {
    clearTimeout(waitingTimer); clearTimeout(waitActionsTimer);
    waitingTimer = setTimeout(function () { if (!resolved) showWaiting(false); }, 900);
    // Never mask a stuck startup: after ~4.5s offer retry / welcome.
    waitActionsTimer = setTimeout(function () { if (!resolved) showWaiting(true); }, 4500);
  }

  function finishSplash(reason) {
    if (!splashActive || splashFinished) return;
    splashFinished = true;
    elapsed = SPLASH_MS;
    place(SPLASH_MS);
    if (hasHost()) {
      post({ type: "splashDone", reason: reason || "complete" });
      armWaitingTimers(); // native resolves: enter / welcome / lock / error
    } else {
      resolve("welcome");
    }
  }

  /* IdentityTransition: native (or no-host fallback) decides the target. */
  function resolve(target) {
    if (resolved && target !== "error") return;
    clearTimeout(waitingTimer); clearTimeout(waitActionsTimer);
    if (target === "enter") {
      resolved = true; // native navigates to the user space; keep final scene
      return;
    }
    if (target === "error") {
      showWaiting(true);
      var msg = stage.querySelector(".oc-wait-msg");
      if (msg) msg.textContent = "身份确认暂时没有完成。你可以重试，或先进入欢迎页。";
      return;
    }
    resolved = true;
    splashActive = false;
    var wait = stage.querySelector(".oc-wait");
    if (wait) wait.classList.remove("show");
    if (target === "lock") {
      setMode("hidden");
      if (window.__identityGo) window.__identityGo("lock");
      return;
    }
    setMode("hero");
    if (window.__identityGo) window.__identityGo("welcome");
  }

  var ROUTE_MODE = {
    welcome: "hero", methods: "mini", password: "mini", email: "mini", code: "mini",
    guest: "mini", recovery: "mini", intro: "mini",
  };
  function setRoute(route) {
    if (!stage) { pendingRoute = route; return; }
    if (splashActive && !resolved) return; // splash owns the stage until resolved
    setMode(ROUTE_MODE[route] || "hidden");
  }

  function start() {
    if (!build()) return;
    reduced = isReduced();
    // Low-end hint: start in Eco (fewer layers/blur), structure unchanged.
    if ((navigator.hardwareConcurrency || 8) <= 2 ||
        (navigator.deviceMemory || 8) <= 1) applyEco();
    try {
      if (window.LumiEngine) {
        LumiEngine.bootstrap();
        if (!LumiEngine.caps().webgl2) applyEco();
      }
    } catch (e) { applyEco(); }
    if (q.get("splash") === "1") {
      splashActive = true;
      setMode("splash");
      place(reduced ? SPLASH_MS : 0);
    } else {
      setRoute(pendingRoute || q.get("route") || "welcome");
    }
    raf = requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", function () { lastTs = 0; });
  }

  window.OrbitCinematic = {
    start: start,
    setRoute: setRoute,
    resolve: resolve,
    skip: function () { finishSplash("skip"); },
    state: function () {
      return {
        mode: mode, splashActive: splashActive, splashFinished: splashFinished,
        resolved: resolved, elapsed: Math.round(elapsed), eco: eco, reduced: reduced,
        coreScale: coreScale,
        webgl2: !!(window.LumiEngine && LumiEngine.caps().webgl2),
        fps: window.LumiEngine ? LumiEngine.caps().fps : null,
        sats: sats.map(function (el, i) {
          return {
            name: MODULES[i][0], opacity: parseFloat(el.style.opacity || "0"),
            z: el.style.zIndex, left: el.style.left, top: el.style.top,
            transform: el.style.transform,
          };
        }),
      };
    },
  };
  window.__orbitResolve = resolve;
  window.__orbitSkip = function () { finishSplash("skip"); };
  Object.defineProperty(window, "__orbitSplashActive", {
    get: function () { return splashActive && !resolved; },
  });
  if (testMode) {
    window.__orbitSeek = function (ms) {
      seekT = ms; elapsed = ms;
      if (!splashActive) { splashActive = true; setMode("splash"); }
      place(ms); drawFallbackCore(ms);
    };
    window.__orbitResume = function () { seekT = null; lastTs = 0; };
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else start();
})();
