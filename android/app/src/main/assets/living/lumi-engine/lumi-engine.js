/* Lumi Visual Engine 1.0 — scheduler, quality, mounts, persistence. */
(function (g) {
  var STORE_KEY = "lumivance.lumiVisual.v1";
  var instances = { orbs: [], energies: [] };
  var config = null;
  var caps = { webgl2: false, maxDpr: 2 };
  var fps = { frames: 0, last: 0, value: 0 };
  var unsubState = null;
  var bootstrapped = false;
  var mountedQuality = null, mountRaf = 0, fpsRaf = 0;
  var ecoLocked = false; // one-way FPS degrade latch (never upgrades back)
  var lowFpsWindows = 0;
  var bootAt = 0;

  function isLowEnd() {
    var cores = navigator.hardwareConcurrency || 8;
    var mem = navigator.deviceMemory || 8; // GB, coarse buckets; absent = assume ok
    return cores <= 4 || mem <= 3;
  }

  function detect() {
    try {
      var c = document.createElement("canvas");
      var gl = c.getContext("webgl2");
      caps.webgl2 = !!gl;
      if (gl) {
        var lose = gl.getExtension("WEBGL_lose_context");
        if (lose) lose.loseContext();
      }
    } catch (e) {
      caps.webgl2 = false;
    }
    caps.maxDpr = Math.min(2, window.devicePixelRatio || 1);
    return caps;
  }

  function loadConfig() {
    var base = g.LumiPresets ? g.LumiPresets.get("livingLight") : {};
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) base = Object.assign(base, JSON.parse(raw));
    } catch (e) {}
    return g.LumiPresets ? g.LumiPresets.clamp(base) : base;
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(config));
    } catch (e) {}
  }

  function pickQuality(requested) {
    var q = requested || (config && config.quality) || "Balanced";
    var modest = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2);
    if (modest && q !== 'Static') q = 'Eco';
    if (!caps.webgl2 && (q === "Ultra" || q === "High" || q === "Balanced")) q = "Eco";
    if (config && config.reduceMotion) {
      if (q === "Ultra" || q === "High") q = "Balanced";
    }
    return q;
  }

  function orbPropsFromConfig(cfg, derived) {
    var energy = 0.35 * (cfg.breath || 1);
    var level = undefined;
    var listening = false;
    var previewListening = false;
    if (derived && derived.voice) {
      if (typeof derived.voice.audioLevel === "number") level = derived.voice.audioLevel;
      if (derived.voice.state === "LISTENING") listening = true;
      if (derived.voice.state === "SPEAKING") energy = Math.max(energy, 0.85);
      if (derived.voice.state === "THINKING") energy = Math.max(energy, 0.5);
      if (derived.voice.preview && listening && level == null) previewListening = true;
    }
    if (derived && derived.task) {
      if (derived.task.state === "EXECUTING" || derived.task.state === "THINKING") energy = Math.max(energy, 0.7);
      if (derived.task.state === "AWAITING_APPROVAL") energy = Math.max(energy, 0.55);
      if (derived.task.state === "SUCCESS") energy = Math.max(energy, 0.45);
      if (derived.task.state === "ERROR") energy = Math.max(energy, 0.4);
    }
    var phone = document.getElementById("phone");
    var theme = (phone && phone.dataset && phone.dataset.theme) || "light";
    var lightMode = cfg.lightMode;
    if (lightMode == null) lightMode = theme !== "dark";
    if (theme === "contrast") lightMode = true;
    return {
      colors: cfg.orbColors || undefined,
      count: cfg.strandCount || 3,
      speed: cfg.speed || 1,
      intensity: cfg.intensity || 1,
      amplitude: cfg.breath || 1,
      energy: energy,
      level: level,
      listening: listening,
      previewListening: previewListening,
      lightMode: !!lightMode,
      reduceMotion: !!cfg.reduceMotion || theme === "contrast",
      maxDevicePixelRatio: isLowEnd() ? 1 : cfg.quality === "Ultra" ? 2 : cfg.quality === "High" ? 2 : 1.5,
      glass: true,
      refraction: cfg.quality === "Eco" || isLowEnd() ? 0.6 : 1,
      dispersion: cfg.quality === "Ultra" || cfg.quality === "High" ? 1 : 0.4,
    };
  }

  function energyPropsFromConfig(cfg, derived, host) {
    var business = derived && derived.borderBusiness;
    var decorative = !business && !!(cfg.decorativeEnergy || host.getAttribute("data-lumi-energy") === "decor");
    var active = false;
    var color = cfg.energyColor || "#6caa92";
    if (business && derived.task) {
      active = true;
      if (derived.task.state === "AWAITING_APPROVAL") color = "#d6b881";
      else if (derived.task.state === "SUCCESS") color = "#7dcea0";
      else if (derived.task.state === "ERROR") color = "#cf8e8b";
    } else if (decorative) {
      active = true;
    } else if (host.classList.contains("energy") && host.getAttribute("data-lumi-energy") !== "off") {
      // Preview pages may show energy class — treat as decorative only if marked simulation
      active = host.getAttribute("data-lumi-sim") === "1";
      decorative = active;
    }
    var radius = parseFloat(getComputedStyle(host).borderRadius) || 22;
    return {
      color: color,
      speed: cfg.energySpeed || 1,
      chaos: cfg.energyChaos || 0.5,
      intensity: (cfg.intensity || 1) * 0.85,
      strands: Math.max(1, Math.min(6, (cfg.strandCount || 3) + 1)),
      borderRadius: radius,
      active: active && !cfg.reduceMotion,
      decorative: decorative,
      theme: cfg.lightMode === false ? "dark" : "light",
      reduceMotion: !!cfg.reduceMotion,
    };
  }

  function clearMounts() {
    instances.orbs.forEach(function (x) {
      if (x.canvas && x.canvas.dataset) delete x.canvas.dataset.lumiGl;
      try {
        x.handle && x.handle.dispose();
      } catch (e) {}
    });
    instances.energies.forEach(function (x) {
      try {
        x.handle && x.handle.dispose();
      } catch (e) {}
    });
    instances.orbs = [];
    instances.energies = [];
  }

  function wrapOrbCanvas(canvas) {
    var parent = canvas.parentElement;
    if (!parent) return null;
    parent.querySelectorAll(".lumi-orb-gl,.lumi-orb-host").forEach(function (n) {
      n.remove();
    });
    var host = document.createElement("div");
    host.className = "lumi-orb-host";
    host.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    // hide legacy 2d canvas when webgl used
    canvas.style.opacity = "0";
    canvas.style.position = "absolute";
    parent.style.position = parent.style.position || "relative";
    parent.appendChild(host);
    return host;
  }

  function mountAll() {
    if (document.hidden) return;
    var q = pickQuality();
    // Idempotent: a re-render that kept the same orb canvas (or a redundant
    // startCanvas) must NOT dispose + loseContext + recreate the WebGL orb.
    // That churn was the visible flicker on low-end devices.
    var liveOrbs = instances.orbs.filter(function (x) { return x.canvas && x.canvas.isConnected; });
    if (mountedQuality === q && liveOrbs.length && liveOrbs.length === instances.orbs.length &&
        document.querySelectorAll(".orbcanvas").length === liveOrbs.length) {
      syncFromState();
      applyAuroraGlass();
      return;
    }
    if (q !== mountedQuality) { clearMounts(); mountedQuality = q; }
    instances.orbs = instances.orbs.filter(function (x) {
      if (x.canvas.isConnected) return true;
      x.handle && x.handle.dispose(); return false;
    });
    instances.energies = instances.energies.filter(function (x) {
      if (x.el.isConnected) return true;
      x.handle && x.handle.dispose(); return false;
    });
    var derived = g.LumiState ? g.LumiState.derived() : {};
    var useGL = caps.webgl2 && g.LumiOrb && g.LumiOrb.qualityAllowsWebGL(q) && q !== "Eco" && q !== "Static";

    document.querySelectorAll(".orbcanvas").forEach(function (canvas) {
      var existing = instances.orbs.find(function (x) { return x.canvas === canvas; });
      if (existing) { existing.handle.setProps(orbPropsFromConfig(config, derived)); return; }
      if (q === "Static") {
        canvas.style.opacity = "1";
        return;
      }
      if (useGL && g.LumiStrandsCore) {
        var host = wrapOrbCanvas(canvas);
        if (!host) return;
        canvas.dataset.lumiGl = "1"; // boot 2D fallback skips GL canvases
        var handle = g.LumiOrb.mountStrands(host, orbPropsFromConfig(config, derived));
        if (handle) {
          instances.orbs.push({ canvas: canvas, handle: handle });
        } else {
          canvas.style.opacity = "1";
          delete canvas.dataset.lumiGl;
          host.remove();
        }
      } else {
        canvas.style.opacity = "1";
      }
    });

    document.querySelectorAll(".energy, [data-lumi-energy]").forEach(function (el) {
      var existing = instances.energies.find(function (x) { return x.el === el; });
      if (existing) { existing.handle.setProps(energyPropsFromConfig(config, derived, el)); return; }
      if (q === "Static" || q === "Eco") return;
      if (!caps.webgl2 || !g.LumiEnergy) return;
      el.querySelectorAll(".lumi-energy-wrap").forEach(function (n) {
        n.remove();
      });
      var handle = g.LumiEnergy.mountElectric(el, energyPropsFromConfig(config, derived, el));
      if (handle) instances.energies.push({ el: el, handle: handle });
    });

    applyAuroraGlass();
  }

  function applyAuroraGlass() {
    var root = document.getElementById("phone") || document.body;
    root.style.setProperty("--lumi-aurora", String(config.aurora || 0));
    root.style.setProperty("--lumi-glass", String(config.glassOpacity || 0.7));
    root.classList.toggle("lumi-aurora-on", (config.aurora || 0) > 0.08 && !config.reduceMotion);
    root.classList.toggle("lumi-glass-on", true);
    root.dataset.lumiQuality = pickQuality();
  }

  function tickFps(now) {
    fps.frames++;
    if (!fps.last) fps.last = now;
    if (now - fps.last >= 1000) {
      fps.value = fps.frames;
      fps.frames = 0;
      fps.last = now;
      // One-way degrade with hysteresis: 3 consecutive sub-24fps windows
      // after a 4s warmup latch Eco for the session; never switch back
      // (quality flip-flop itself reads as flicker).
      if (!ecoLocked && bootAt && now - bootAt > 4000 && config && pickQuality() !== "Eco" && pickQuality() !== "Static") {
        if (fps.value < 24) {
          if (++lowFpsWindows >= 3) {
            ecoLocked = true;
            config.quality = "Eco"; // session only, not persisted
            mountAll();
          }
        } else lowFpsWindows = 0;
      }
    }
  }

  function scheduleMount() {
    if (mountRaf || document.hidden) return;
    mountRaf = requestAnimationFrame(function () { mountRaf = 0; mountAll(); });
  }

  function syncFromState(lane) {
    var derived = g.LumiState ? g.LumiState.derived() : {};
    var op = orbPropsFromConfig(config, derived);
    instances.orbs.forEach(function (x) {
      x.handle && x.handle.setProps(op);
    });
    if (lane === "voice") return; // level ticks: no border re-style/layout
    instances.energies.forEach(function (x) {
      x.handle && x.handle.setProps(energyPropsFromConfig(config, derived, x.el));
    });
  }

  function bootstrap() {
    if (bootstrapped) return;
    bootstrapped = true;
    bootAt = performance.now();
    detect();
    config = loadConfig();
    if (!caps.webgl2 && (config.quality === "Ultra" || config.quality === "High")) {
      config.quality = "Eco";
    }
    if (g.LumiState) {
      unsubState = g.LumiState.subscribe(function (snap) {
        syncFromState(snap && snap.lane);
      });
    }
    // Hook after living startCanvas
    var prevStart = g.startCanvas;
    g.startCanvas = function () {
      if (typeof prevStart === "function") prevStart();
      // remount after DOM render
      scheduleMount();
    };
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        cancelAnimationFrame(fpsRaf); fpsRaf = 0;
        cancelAnimationFrame(mountRaf); mountRaf = 0;
      } else {
        fps.last = 0; fps.frames = 0;
        syncFromState(); scheduleMount();
        if (!fpsRaf) fpsRaf = requestAnimationFrame(loop);
      }
    });
    // FPS sampler
    function loop(t) {
      fpsRaf = 0;
      if (document.hidden) return;
      tickFps(t);
      fpsRaf = requestAnimationFrame(loop);
    }
    fpsRaf = requestAnimationFrame(loop);
    scheduleMount();
  }

  g.LumiEngine = {
    caps: function () {
      return Object.assign({}, caps, { fps: fps.value, frameMetric: 'RAF callback rate, not rendered FPS', mountedOrbs: instances.orbs.length, mountedEnergies: instances.energies.length });
    },
    getConfig: function () {
      return Object.assign({}, config);
    },
    setConfig: function (partial, persist) {
      if (partial && partial.quality) { ecoLocked = false; lowFpsWindows = 0; }
      config = g.LumiPresets.clamp(Object.assign({}, config, partial || {}));
      if (persist !== false) saveConfig();
      mountAll();
      return config;
    },
    applyPreset: function (id) {
      return this.setConfig(g.LumiPresets.get(id), true);
    },
    resetDefaults: function () {
      try {
        localStorage.removeItem(STORE_KEY);
      } catch (e) {}
      config = g.LumiPresets.get("livingLight");
      mountAll();
      return config;
    },
    remount: mountAll,
    bootstrap: bootstrap,
    /** Preview-only state helpers for Visual Lab */
    simVoice: function (state, audioLevel) {
      if (!g.LumiState) return;
      g.LumiState.publishVoice({
        state: state,
        source: "visual-lab",
        audioLevel: audioLevel,
        preview: true,
        mode: "SIMULATION",
      });
    },
    simTask: function (state) {
      if (!g.LumiState) return;
      g.LumiState.publishTask({
        state: state,
        source: "visual-lab",
        taskId: "sim-task",
        preview: true,
        mode: "SIMULATION",
      });
    },
  };
})(window);
