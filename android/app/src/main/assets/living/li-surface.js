/* LI03 · touch-first optical feedback. Locally authored; no React runtime. */
(function (g) {
  'use strict';
  var pressed = null, start = null, navAnimation = null;
  var selector = '.q-tile,.q-card[data-go],.q-listitem[data-go],.q-suggest';
  function phone() { return document.getElementById('phone'); }
  function release() {
    if (pressed) pressed.removeAttribute('data-li-pressed');
    pressed = null; start = null;
  }
  function point(el, x, y) {
    var r = el.getBoundingClientRect();
    el.style.setProperty('--li-x', (x - r.left) + 'px');
    el.style.setProperty('--li-y', (y - r.top) + 'px');
  }
  document.addEventListener('pointerdown', function (e) {
    if (pressed && start && e.pointerId !== start.id) return; // second finger never steals
    release();
    var el = e.target.closest && e.target.closest(selector);
    if (!el || e.target.closest('.li-flight') || e.button > 0) return;
    pressed = el; start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    point(el, e.clientX, e.clientY); el.dataset.liPressed = '1';
  }, { passive: true });
  document.addEventListener('pointermove', function (e) {
    if (!pressed || e.pointerId !== start.id) return;
    // Scrolling is never captured for a lighting effect.
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) { release(); return; }
    point(pressed, e.clientX, e.clientY);
  }, { passive: true });
  ['pointerup','pointercancel','pointerleave'].forEach(function (name) { document.addEventListener(name, release, { passive: true }); });
  // Keyboard focus gets the same spotlight, centred on the card.
  document.addEventListener('focusin', function (e) {
    var el = e.target.closest && e.target.closest(selector);
    if (!el || pressed) return;
    var r = el.getBoundingClientRect();
    point(el, r.left + r.width / 2, r.top + r.height / 2);
    el.dataset.liPressed = '1'; pressed = el; start = null;
  });
  document.addEventListener('focusout', function (e) {
    if (pressed && !start && e.target === pressed) release();
  });
  g.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  function layout() {
    var nav = document.getElementById('nav'), target = nav && nav.querySelector('button.active');
    if (!target) return;
    var marker = nav.querySelector('.li-nav-marker');
    if (!marker) { marker = document.createElement('span'); marker.className = 'li-nav-marker'; marker.setAttribute('aria-hidden','true'); nav.prepend(marker); }
    var old = marker.style.transform;
    var x = target.offsetLeft + (target.offsetWidth - 50) / 2;
    marker.style.transform = 'translateX(' + x + 'px)';
    if (navAnimation) navAnimation.cancel();
    if (old && old !== marker.style.transform && marker.animate && phone().dataset.motion !== 'off' &&
      !g.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navAnimation = marker.animate([{ transform: old, scale: '1.06 .94' }, { transform: marker.style.transform, scale: '1' }],
        { duration: 360, easing: 'cubic-bezier(.2,.8,.25,1.12)' }); // prototype blob spring
    }
  }
  function configure(cfg) {
    var p = phone(), m = cfg && cfg.material;
    if (!p || !m) return;
    function clamp(v, low, high, fallback) { v = Number(v); return Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : fallback; }
    p.style.setProperty('--li-blur', clamp(m.blurStrength, 0, 24, 12) + 'px');
    p.style.setProperty('--li-opacity', clamp(m.glassOpacity, .55, .95, .85));
    p.style.setProperty('--li-radius', clamp(m.radius, 12, 32, 23) + 'px');
  }
  g.addEventListener('resize', layout);
  g.LiquidSurface = { layout: layout, configure: configure, release: release };
})(window);
