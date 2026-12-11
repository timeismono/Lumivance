/* Lumi Energy — Electric Border WebGL2 along true rounded-rect contour. */
(function (g) {
  var C = g.LumiElectricCore;
  if (!C) return;

  function mountElectric(host, opts) {
    opts = opts || {};
    var settingsRef = {
      current: {
        color: opts.color || "#6caa92",
        glowColor: opts.glowColor || null,
        speed: opts.speed != null ? opts.speed : 1,
        chaos: opts.chaos != null ? opts.chaos : 0.5,
        spread: opts.spread != null ? opts.spread : 0.6,
        thickness: opts.thickness != null ? opts.thickness : 1.5,
        strands: opts.strands != null ? opts.strands : 3,
        glow: opts.glow != null ? opts.glow : 0.6,
        intensity: opts.intensity != null ? opts.intensity : 0.8,
        arcs: opts.arcs != null ? opts.arcs : 1,
        flicker: opts.flicker != null ? opts.flicker : 0.5,
        borderRadius: opts.borderRadius != null ? opts.borderRadius : 24,
        offset: opts.offset || 0,
        active: opts.active !== false,
        intro: opts.intro !== false,
        interactive: !!opts.interactive,
        cursorRadius: opts.cursorRadius || 90,
        light: opts.theme === "light",
        reduceMotion: !!opts.reduceMotion,
        decorative: !!opts.decorative,
      },
    };

    var wrap = document.createElement("div");
    wrap.className = "lumi-energy-wrap";
    wrap.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:2;overflow:visible";
    var canvas = document.createElement("canvas");
    canvas.className = "lumi-energy-gl";
    canvas.style.cssText = "position:absolute;left:0;top:0;pointer-events:none";
    wrap.appendChild(canvas);
    host.style.position = host.style.position || "relative";
    host.appendChild(wrap);

    var gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "default",
    });
    var program = gl ? C.link(gl) : null;
    if (!gl || !program) {
      wrap.remove();
      return null;
    }

    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var vao = gl.createVertexArray();
    var arcEnds = new Float32Array(C.ARCS * 4);
    var arcShape = new Float32Array(C.ARCS * 4);
    var pulseData = new Float32Array(C.PULSES * 4);
    var size = { width: 1, height: 1, ratio: 1 };
    var hover = { x: 0, y: 0, power: 0 };
    var sparks = [];
    var first = settingsRef.current;
    var power = first.active && !(first.intro && !reduced) ? 1 : 0;
    var reveal = power;
    var wasActive = first.active;
    var ink = first.light ? 1 : 0;
    var path = C.pathOf(1, 1, 0, 0);
    var time = Math.random() * 100;
    var raf = 0;
    var last = 0;
    var lost = false;
    var disposed = false;
    var resizePending = true;

    function applyResize() {
      var s = settingsRef.current;
      var width = Math.max(1, host.clientWidth || host.offsetWidth || 1);
      var height = Math.max(1, host.clientHeight || host.offsetHeight || 1);
      var canvasWidth = width + C.MARGIN * 2;
      var canvasHeight = height + C.MARGIN * 2;
      var ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(C.PIXEL_BUDGET / (canvasWidth * canvasHeight)));
      var pixelWidth = Math.max(1, Math.round(canvasWidth * ratio));
      var pixelHeight = Math.max(1, Math.round(canvasHeight * ratio));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      canvas.style.width = canvasWidth + "px";
      canvas.style.height = canvasHeight + "px";
      canvas.style.left = -C.MARGIN + "px";
      canvas.style.top = -C.MARGIN + "px";
      size.width = width;
      size.height = height;
      size.ratio = pixelWidth / canvasWidth;
      path = C.pathOf(width, height, s.borderRadius, s.offset);
    }

    function spawnArc(now) {
      var span = Math.min(path.perimeter * 0.3, 60 + Math.random() * 90);
      var start = Math.random() * path.perimeter;
      var from = start - span * (0.2 + Math.random() * 0.6);
      var to = from + span;
      var a = C.pointOn(path, from);
      var b = C.pointOn(path, to);
      var mid = C.pointOn(path, (from + to) / 2);
      var dx = b.x - a.x;
      var dy = b.y - a.y;
      var length = Math.hypot(dx, dy) || 1;
      var side = (-dy / length) * mid.nx + (dx / length) * mid.ny;
      var bow = Math.min(C.MARGIN - 30, length * (0.14 + Math.random() * 0.16) + 5);
      return {
        ax: a.x,
        ay: a.y,
        bx: b.x,
        by: b.y,
        bow: side >= 0 ? bow : -bow,
        seed: 1 + Math.random() * 60,
        born: now,
        life: 0.35 + Math.random() * 0.45,
      };
    }

    function render(s, heatPower) {
      var u = program.uniforms;
      var width = size.width + C.MARGIN * 2;
      var height = size.height + C.MARGIN * 2;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (power <= 0.001 && !sparks.length) return;
      gl.useProgram(program.program);
      gl.uniform2f(u.uSize, width, height);
      gl.uniform1f(u.uRatio, size.ratio);
      gl.uniform2f(u.uCenter, width / 2, height / 2);
      gl.uniform2f(u.uHalf, path.hx, path.hy);
      gl.uniform1f(u.uRadius, path.r);
      gl.uniform3f(u.uParam, path.ax, path.ay, path.vr);
      gl.uniform1f(u.uPerimeter, path.perimeter);
      gl.uniform4f(
        u.uCells,
        Math.max(1, Math.round(path.perimeter / 75)),
        Math.max(2, Math.round(path.perimeter / 25)),
        Math.max(3, Math.round(path.perimeter / 9)),
        Math.max(4, Math.round(path.perimeter / 4)),
      );
      gl.uniform2f(u.uSoft, Math.max(1, Math.round(path.perimeter / 150)), Math.max(1, Math.round(path.perimeter / 50)));
      gl.uniform1f(u.uTime, time);
      gl.uniform1f(u.uPower, power * power * (3 - 2 * power));
      gl.uniform1f(u.uReveal, reveal);
      gl.uniform3f(u.uHover, hover.x + C.MARGIN, hover.y + C.MARGIN, heatPower);
      gl.uniform1f(u.uHoverRadius, s.cursorRadius);
      gl.uniform4fv(u.uPulses, pulseData);
      var base = C.parseColor(s.color);
      var core = base.map(function (ch) {
        return ch + (1 - ch) * 0.55;
      });
      var glow = s.glowColor ? C.parseColor(s.glowColor) : base;
      gl.uniform3fv(u.uCore, core);
      gl.uniform3fv(u.uGlowColor, glow);
      gl.uniform1f(u.uIntensity, s.intensity);
      gl.uniform1f(u.uGlow, s.glow);
      gl.uniform1f(u.uThickness, s.thickness);
      gl.uniform1f(u.uStrands, s.strands);
      gl.uniform1f(u.uChaos, s.chaos);
      gl.uniform1f(u.uSpread, s.spread);
      gl.uniform1f(u.uFlicker, reduced || s.reduceMotion ? 0 : s.flicker);
      gl.uniform1f(u.uInk, ink);
      gl.uniform4fv(u.uArcEnds, arcEnds);
      gl.uniform4fv(u.uArcShape, arcShape);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function frame(now) {
      raf = 0;
      if (disposed || lost) return;
      if (resizePending) {
        resizePending = false;
        applyResize();
      }
      var s = settingsRef.current;
      var dt = C.clamp((now - last) / 1000 || 0, 0, 0.05);
      last = Math.max(last, now);
      var motion = reduced || s.reduceMotion ? 0.2 : 1;
      time += dt * Math.max(0, s.speed) * motion;
      if (s.active && !wasActive) reveal = 0;
      wasActive = s.active;
      power += ((s.active ? 1 : 0) - power) * (1 - Math.exp(-dt / (s.active ? 0.28 : 0.4)));
      if (s.active) reveal = reduced || s.reduceMotion ? 1 : Math.min(1, reveal + dt / 0.9);
      ink += ((s.light ? 1 : 0) - ink) * (1 - Math.exp(-dt / 0.35));

      // arcs
      if (s.active && s.arcs > 0 && !(reduced || s.reduceMotion) && Math.random() < dt * s.arcs * 1.2 && sparks.length < C.ARCS) {
        sparks.push(spawnArc(now / 1000));
      }
      sparks = sparks.filter(function (sp) {
        return now / 1000 - sp.born < sp.life;
      });
      arcEnds.fill(0);
      arcShape.fill(0);
      for (var i = 0; i < sparks.length && i < C.ARCS; i++) {
        var sp = sparks[i];
        var age = (now / 1000 - sp.born) / sp.life;
        var amp = Math.sin(Math.PI * Math.min(1, Math.max(0, age)));
        arcEnds[i * 4] = sp.ax + C.MARGIN;
        arcEnds[i * 4 + 1] = sp.ay + C.MARGIN;
        arcEnds[i * 4 + 2] = sp.bx + C.MARGIN;
        arcEnds[i * 4 + 3] = sp.by + C.MARGIN;
        arcShape[i * 4] = sp.bow;
        arcShape[i * 4 + 1] = amp;
        arcShape[i * 4 + 2] = sp.seed;
        arcShape[i * 4 + 3] = 1;
      }

      hover.power *= Math.exp(-dt / 0.35);
      render(s, hover.power);
      if (!document.hidden && (s.active || power > 0.01 || sparks.length)) raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (!raf && !disposed && !lost) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

    canvas.addEventListener("webglcontextlost", function (ev) {
      ev.preventDefault();
      lost = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    });
    canvas.addEventListener("webglcontextrestored", function () {
      lost = false;
      program = C.link(gl);
      if (program) wake();
    });
    function onVisibility() {
      if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; }
      else wake();
    }
    document.addEventListener("visibilitychange", onVisibility);
    var observer = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(function () {
        resizePending = true;
        wake();
      });
      observer.observe(host);
    }

    wake();
    return {
      setProps: function (next) {
        Object.assign(settingsRef.current, next || {});
        if (next && next.theme) settingsRef.current.light = next.theme === "light";
        resizePending = true;
        wake();
      },
      dispose: function () {
        disposed = true;
        document.removeEventListener("visibilitychange", onVisibility);
        if (observer) observer.disconnect();
        if (raf) cancelAnimationFrame(raf);
        try {
          var ext = gl.getExtension("WEBGL_lose_context");
          if (ext) ext.loseContext();
        } catch (e) {}
        wrap.remove();
      },
    };
  }

  g.LumiEnergy = { mountElectric: mountElectric };
})(window);
