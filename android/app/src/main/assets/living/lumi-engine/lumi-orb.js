/* Lumi Orb host — Strands WebGL2 (Ultra/High) with Canvas Eco/Static fallback. */
(function (g) {
  var C = g.LumiStrandsCore;
  if (!C) return;

  function qualityAllowsWebGL(q) {
    return q === "Ultra" || q === "High" || q === "Balanced";
  }

  function mountStrands(container, opts) {
    opts = opts || {};
    var props = Object.assign(
      {
        colors: C.DEFAULT_COLORS.slice(),
        count: 3,
        speed: 1,
        amplitude: 1,
        waviness: 1,
        energy: 0.65,
        thickness: 1,
        spread: 1,
        glow: 1,
        taper: 1,
        intensity: 1,
        saturation: 1,
        hueShift: 0,
        scale: 1,
        glass: true,
        glassSize: 1,
        refraction: 1,
        rim: 1,
        dispersion: 1,
        listening: false,
        level: undefined,
        interactive: false,
        clickPulse: false,
        intro: true,
        lightMode: true,
        opacity: 1,
        maxDevicePixelRatio: 2,
      },
      opts,
    );
    var propsRef = { current: props };
    var canvas = document.createElement("canvas");
    canvas.className = "lumi-orb-gl";
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
    canvas.setAttribute("aria-hidden", "true");
    var gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return null;
    container.style.position = container.style.position || "relative";
    container.appendChild(canvas);

    var program = null;
    var buffer = null;
    var loc = {};
    var names = [
      "uResolution",
      "uMotion",
      "uLevel",
      "uColors",
      "uCount",
      "uAmplitude",
      "uWaviness",
      "uThickness",
      "uGlow",
      "uTaper",
      "uSpread",
      "uHueShift",
      "uIntensity",
      "uSaturation",
      "uScale",
      "uGlass",
      "uRadius",
      "uRefraction",
      "uDispersion",
      "uRim",
      "uLean",
      "uIntro",
      "uPulse",
      "uLight",
      "uOpacity",
    ];
    function setup() {
      var next = C.createProgram(gl);
      if (!next) return false;
      program = next;
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(next);
      loc = {};
      for (var ni = 0; ni < names.length; ni++) {
        loc[names[ni]] = gl.getUniformLocation(next, names[ni]);
      }
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      return true;
    }
    if (!setup()) {
      canvas.remove();
      return null;
    }

    var query = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var st = {
      clock: 0,
      pace: 0,
      activity: 0,
      hover: 0,
      hoverTarget: 0,
      burst: 0,
      lean: [0, 0],
      leanTarget: [0, 0],
      pulse: 0,
      pulseV: 0,
      introStart: -1,
      intro: props.intro ? 0 : 1,
      visible: true,
      lost: false,
      raf: 0,
      last: 0,
      width: 0,
      height: 0,
      speechT: 0,
      paletteKey: "",
      palette: { flat: new Float32Array(C.MAX_COLORS * 3), count: 1 },
      disposed: false,
    };

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, Math.max(0.5, propsRef.current.maxDevicePixelRatio));
      var w = Math.max(1, Math.round((container.clientWidth || 160) * dpr));
      var h = Math.max(1, Math.round((container.clientHeight || 160) * dpr));
      if (w !== st.width || h !== st.height) {
        st.width = w;
        st.height = h;
        canvas.width = w;
        canvas.height = h;
      }
    }

    function updatePalette(list) {
      var key = list.join(",");
      if (key === st.paletteKey) return;
      st.paletteKey = key;
      var rgb = (list.length ? list : C.DEFAULT_COLORS).slice(0, C.MAX_COLORS).map(C.hexToRgb);
      var flat = new Float32Array(C.MAX_COLORS * 3);
      for (var i = 0; i < C.ROLES; i++) {
        var t = rgb.length > 1 ? (i / (C.ROLES - 1)) * (rgb.length - 1) : 0;
        var a = Math.floor(t);
        var b = Math.min(a + 1, rgb.length - 1);
        var f = t - a;
        flat.set(
          rgb[a].map(function (c, k) {
            return c + (rgb[b][k] - c) * f;
          }),
          i * 3,
        );
      }
      st.palette = { flat: flat, count: C.ROLES };
    }

    function draw() {
      if (st.lost || !program || st.disposed) return;
      var p = propsRef.current;
      updatePalette(Array.isArray(p.colors) ? p.colors : []);
      gl.viewport(0, 0, st.width, st.height);
      gl.uniform2f(loc.uResolution, st.width, st.height);
      var c = st.clock;
      var sway = 0.75 + 0.45 * st.pace;
      gl.uniform3f(
        loc.uMotion,
        (0.26 * Math.sin(0.53 * c) + 0.1 * Math.sin(1.19 * c + 1.3)) * sway,
        1 + (0.06 * Math.sin(0.71 * c) + 0.035 * Math.sin(1.37 * c + 0.4)) * sway,
        0.06 * Math.sin(0.41 * c + 2) * sway,
      );
      gl.uniform1f(loc.uLevel, C.clamp(st.activity, 0, 1));
      gl.uniform3fv(loc.uColors, st.palette.flat);
      gl.uniform1i(loc.uCount, C.clamp(Math.round(p.count), 1, 3));
      gl.uniform1f(loc.uAmplitude, p.amplitude);
      gl.uniform1f(loc.uWaviness, p.waviness);
      gl.uniform1f(loc.uThickness, p.thickness);
      gl.uniform1f(loc.uGlow, p.glow);
      gl.uniform1f(loc.uTaper, Math.max(0.05, p.taper));
      gl.uniform1f(loc.uSpread, p.spread);
      gl.uniform1f(loc.uHueShift, p.hueShift);
      gl.uniform1f(loc.uIntensity, p.intensity);
      gl.uniform1f(loc.uSaturation, p.saturation);
      gl.uniform1f(loc.uScale, Math.max(0.05, p.scale));
      gl.uniform1f(loc.uGlass, p.glass ? 1 : 0);
      gl.uniform1f(loc.uRadius, 0.42 * p.glassSize);
      gl.uniform1f(loc.uRefraction, p.refraction);
      gl.uniform1f(loc.uDispersion, p.dispersion);
      gl.uniform1f(loc.uRim, p.rim);
      gl.uniform2f(loc.uLean, st.lean[0], st.lean[1]);
      gl.uniform1f(loc.uIntro, st.intro);
      gl.uniform1f(loc.uPulse, st.pulse);
      gl.uniform1f(loc.uLight, p.lightMode ? 1 : 0);
      gl.uniform1f(loc.uOpacity, p.opacity);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      st.raf = 0;
      if (st.disposed) return;
      resize();
      var p = propsRef.current;
      var dt = st.last ? C.clamp((now - st.last) / 1000, 0, 0.05) : 0;
      st.last = now;
      var reduced = !!(query && query.matches) || !!p.reduceMotion;
      if (st.introStart < 0 && st.visible) st.introStart = now;
      if (p.intro && !reduced && st.introStart >= 0) {
        var t = C.clamp((now - st.introStart) / 1400, 0, 1);
        st.intro = 1 - Math.pow(1 - t, 3);
      } else st.intro = 1;
      st.hover += (st.hoverTarget - st.hover) * (1 - Math.exp(-dt / (st.hoverTarget > st.hover ? 0.25 : 0.6)));
      for (var i = 0; i < 2; i++) st.lean[i] += (st.leanTarget[i] - st.lean[i]) * (1 - Math.exp(-dt / 0.35));
      st.pulseV += (-170 * st.pulse - 14 * st.pulseV) * dt;
      st.pulse += st.pulseV * dt;
      st.burst *= Math.exp(-dt / 0.45);
      if (p.listening && !reduced) st.speechT += dt;
      var voice =
        typeof p.level === "number" ? C.clamp(p.level, 0, 1) : p.listening && !reduced ? C.speech(st.speechT) : 0;
      // Never invent mic: listening without level uses speech() only when explicitly preview-listening
      if (p.listening && typeof p.level !== "number" && !p.previewListening) voice = 0;
      var target = Math.min(1.2, Math.max(C.clamp(p.energy, 0, 1), voice) + st.hover * 0.18 + st.burst);
      st.activity += (target - st.activity) * (1 - Math.exp(-dt / (target > st.activity ? 0.12 : 0.4)));
      st.pace += (Math.min(1, st.activity) - st.pace) * (1 - Math.exp(-dt / 0.8));
      if (!reduced) st.clock += dt * p.speed * (0.6 + 1.6 * st.pace);
      draw();
      if (st.visible && !document.hidden && !st.lost && !reduced) st.raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (!st.raf && st.visible && !st.lost && !st.disposed) {
        st.last = 0;
        st.raf = requestAnimationFrame(frame);
      }
    }

    function onLost() {
      st.lost = true;
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
    }
    function onRestored() {
      st.lost = false;
      if (setup()) wake();
    }
    canvas.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      onLost();
    });
    canvas.addEventListener("webglcontextrestored", onRestored);
    function onVisibility() {
      if (document.hidden) {
        if (st.raf) cancelAnimationFrame(st.raf);
        st.raf = 0;
      } else wake();
    }
    document.addEventListener("visibilitychange", onVisibility);

    resize();
    wake();

    return {
      canvas: canvas,
      setProps: function (next) {
        propsRef.current = Object.assign({}, propsRef.current, next || {});
        wake();
      },
      dispose: function () {
        st.disposed = true;
        document.removeEventListener("visibilitychange", onVisibility);
        if (st.raf) cancelAnimationFrame(st.raf);
        try {
          var ext = gl.getExtension("WEBGL_lose_context");
          if (ext) ext.loseContext();
        } catch (e) {}
        canvas.remove();
      },
    };
  }

  g.LumiOrb = {
    qualityAllowsWebGL: qualityAllowsWebGL,
    mountStrands: mountStrands,
  };
})(window);
