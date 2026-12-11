/* Liquid Interaction · local-only lifecycle. No business facts or credentials.
   FLIP geometry + WAAPI; no dependency on View Transition or remote scripts. */
(function (g) {
  'use strict';
  var active = null, serial = 0, frames = new Map(), origins = new Map(), gestureAnimation = null;
  var trigger = null, renderFrame = null, gesture = null, suspended = false, navigating = false, pendingNav = null;
  // Prototype 4.3 tokens: --ease cubic-bezier(.22,1,.36,1), --spring overshoot.
  var tokens = Object.freeze({ press: 150, release: 160, tab: 220, expand: 380,
    back: 360, sheet: 340, sheetOut: 240, theme: 380, enter: 'cubic-bezier(.22,1,.36,1)',
    exit: 'cubic-bezier(.4,0,.8,.2)', spring: 'cubic-bezier(.2,.8,.25,1.12)' });
  var reduced = g.matchMedia('(prefers-reduced-motion: reduce)');
  var config = {};
  function root() { return document.getElementById('phone'); }
  function screen() { return document.getElementById('screen'); }
  function page() { return g.state && g.state.page || ''; }
  function allowed() {
    var p = root();
    return !suspended && !document.hidden && !reduced.matches &&
      !document.body.classList.contains('u02-reduce') && p && p.dataset.motion !== 'off' &&
      p.dataset.lumiQuality !== 'Static' && config.pageTransition !== 'none' && !config.reduceMotion;
  }
  function duration(ms) { return allowed() ? ms / Math.max(.25, Math.min(1.5, Number(config.speed) || 1)) : 0; }
  function visible(el) {
    if (!el || !el.isConnected) return false;
    var r = el.getBoundingClientRect(), s = screen().getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > s.top && r.top < s.bottom;
  }
  function key(el) {
    return ['data-module','data-id','data-go','data-u02'].map(function (a) {
      return a + '=' + (el.getAttribute(a) || '');
    }).join('|');
  }
  function find(k) {
    return Array.from(screen().querySelectorAll('[data-go],[data-module],[data-u02]'))
      .find(function (el) { return key(el) === k && visible(el); });
  }
  function remember() {
    var s = screen(); if (!s || suspended) return null;
    var data = { y: s.scrollTop, fields: [], focus: null, theme: root().dataset.theme };
    s.querySelectorAll('input,textarea,select').forEach(function (el) {
      if (!el.id || el.type === 'password' || el.type === 'file' || el.autocomplete === 'one-time-code') return;
      data.fields.push({ id: el.id, value: el.value, checked: el.checked });
      if (el === document.activeElement) data.focus = { id: el.id, start: el.selectionStart, end: el.selectionEnd };
    });
    frames.delete(page()); frames.set(page(), data);
    if (frames.size > 24) frames.delete(frames.keys().next().value);
    return data;
  }
  function restore(data, focus) {
    var s = screen(); if (!data || !s || suspended) return;
    data.fields.forEach(function (row) {
      var el = s.querySelectorAll('[id]');
      el = Array.from(el).find(function (x) { return x.id === row.id; });
      if (!el || el.type === 'password' || el.type === 'file') return;
      el.value = row.value; if (el.type === 'checkbox') el.checked = row.checked;
    });
    s.scrollTop = data.y;
    if (focus && data.focus) {
      var el = document.getElementById(data.focus.id);
      if (el && s.contains(el)) {
        el.focus({ preventScroll: true });
        try { el.setSelectionRange(data.focus.start, data.focus.end); } catch (_) {}
      }
    }
  }
  function finish() {
    var a = active; active = null;
    if (!a) return;
    a.animations.forEach(function (x) { x.cancel(); });
    a.nodes.forEach(function (x) { x.remove(); });
    a.hidden.forEach(function (x) { if (x.isConnected) x.style.visibility = ''; });
    if (root()) delete root().dataset.liTransition;
    document.dispatchEvent(new CustomEvent('li:transitionend', { detail: { id: a.id } }));
  }
  function cancel() {
    pendingNav = null;
    serial++; finish();
    if (gestureAnimation) { gestureAnimation.cancel(); gestureAnimation = null; }
    if (gesture && screen()) { screen().style.transform = ''; screen().style.borderRadius = ''; gesture = null; }
  }
  function snapshot(el, rect) {
    var box = document.createElement('div'), clone = el.cloneNode(true);
    box.className = 'li-flight'; box.setAttribute('aria-hidden', 'true'); box.inert = true;
    // Clones are visual only. No duplicate IDs, active controls, embeds or retained secrets.
    clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
    clone.querySelectorAll('input,textarea,select,canvas,iframe,video,audio,script').forEach(function (n) { n.remove(); });
    clone.querySelectorAll('[data-go],[data-u02]').forEach(function (n) {
      n.removeAttribute('data-go'); n.removeAttribute('data-u02');
    });
    box.appendChild(clone);
    box.style.cssText = 'left:' + rect.left + 'px;top:' + rect.top + 'px;width:' + rect.width + 'px;height:' + rect.height + 'px';
    var style = getComputedStyle(el);
    box.style.background = style.backgroundColor;
    box.style.color = style.color;
    root().appendChild(box);
    clone.style.visibility = 'visible';
    clone.style.transform = 'none';
    clone.removeAttribute('data-li-pressed');
    clone.scrollTop = el.scrollTop;
    return box;
  }
  function animate(el, keys, ms, easing) {
    if (!el.animate || !ms) return null;
    var a = el.animate(keys, { duration: ms, easing: easing || tokens.enter, fill: 'both' });
    if (active) active.animations.push(a);
    return a;
  }
  function move(change, backwards) {
    if (suspended) return change();
    // Prototype pendingNav: during a transition keep only the last request,
    // dispatch it after the current flight lands (no mid-flight tearing).
    // Back always interrupts immediately (responsiveness); forward rapid
    // taps queue last-wins like the prototype pendingNav.
    if (active && !backwards) { pendingNav = { change: change, backwards: backwards }; return undefined; }
    cancel();
    var from = page(), s = screen(), saved = remember(), source = trigger;
    trigger = null;
    var origin = backwards ? origins.get(from) : null;
    var sourceRect = source && visible(source) ? source.getBoundingClientRect() : null;
    var fromRect = s.getBoundingClientRect();
    var sourcePlane = sourceRect && !backwards && allowed() ? snapshot(source, sourceRect) : null;
    // Hide the incoming real surface before any layout/paint can expose a full-page flash.
    if (sourcePlane) s.style.visibility = 'hidden';
    var outgoing = backwards && origin && allowed() ? snapshot(s, fromRect) : null;
    if (sourceRect && !backwards) origins.set('__pending', { page: from, key: key(source) });
    var result;
    navigating = true;
    try { result = change(); } catch (e) {
      if (outgoing) outgoing.remove(); if (sourcePlane) sourcePlane.remove();
      s.style.visibility = ''; throw e;
    }
    finally { navigating = false; }
    if (page() === from) {
      if (outgoing) outgoing.remove(); if (sourcePlane) sourcePlane.remove();
      s.style.visibility = ''; return result;
    }
    var destination = page();
    if (!backwards) {
      if (sourceRect) origins.set(destination, origins.get('__pending'));
      else origins.delete(destination);
      origins.delete('__pending');
    }
    restore(frames.get(destination), false);
    var id = ++serial;
    active = { id: id, nodes: outgoing ? [outgoing] : [], animations: [], hidden: [] };
    if (sourcePlane) { active.nodes.push(sourcePlane); active.hidden.push(s); }
    root().dataset.liTransition = backwards ? 'back' : 'enter';
    // Layout/paint coordination, not a fixed-time race workaround.
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (!active || active.id !== id) return;
      restore(frames.get(destination), false);
      var target = backwards && origin && origin.page === destination ? find(origin.key) : null;
      var targetRect = target ? target.getBoundingClientRect() : null;
      var ms = duration(backwards ? tokens.back : sourceRect ? tokens.expand : tokens.tab);
      if (!ms) { finish(); return; }
      var jobs = [];
      if (sourceRect || (outgoing && targetRect)) {
        var small = backwards ? targetRect : sourceRect;
        var big = screen().getBoundingClientRect();
        var flight = outgoing || snapshot(screen(), big);
        if (!outgoing) active.nodes.push(flight);
        var underneath = backwards ? null : screen();
        if (underneath) { underneath.style.visibility = 'hidden'; active.hidden.push(underneath); }
        var transform = 'translate(' + (small.left - big.left) + 'px,' + (small.top - big.top) + 'px) scale(' + small.width / big.width + ',' + small.height / big.height + ')';
        if (sourcePlane) {
          var expansion = 'translate(' + (big.left - small.left) + 'px,' + (big.top - small.top) + 'px) scale(' + big.width / small.width + ',' + big.height / small.height + ')';
          jobs.push(animate(sourcePlane, [
            { transform: 'none', opacity: 1 },
            { transform: expansion, opacity: 0 }
          ], ms));
        }
        if (backwards && target) jobs.push(animate(target, [
          { opacity: 0, offset: 0 }, { opacity: 0, offset: .45 }, { opacity: 1, offset: 1 }
        ], ms));
        var cardRadius = target ? getComputedStyle(target).borderTopLeftRadius : '24px';
        jobs.push(animate(flight, backwards ? [
          { transform: 'none', borderRadius: '24px', opacity: 1 },
          // Last frame exactly overlays the real card (rect + radius), then
          // finish() swaps to the real card which faded in underneath.
          { transform: transform, borderRadius: cardRadius, opacity: 0 }
        ] : [
          { transform: transform, borderRadius: '24px', opacity: 0 },
          { transform: 'none', borderRadius: '0px', opacity: 1 }
        ], ms));
      } else {
        if (outgoing) outgoing.remove();
        jobs.push(animate(screen(), [
          { transform: 'translateX(' + (backwards ? '-14px' : '18px') + ')', opacity: .55 },
          { transform: 'none', opacity: 1 }
        ], ms));
      }
      // Safety net: a cancelled WAAPI job must never strand the transition
      // flag or the queued navigation (prototype fallback cleanup).
      setTimeout(function () {
        if (active && active.id === id) {
          finish();
          if (pendingNav) { var p = pendingNav; pendingNav = null; move(p.change, p.backwards); }
        }
      }, ms + 160);
      Promise.all(jobs.filter(Boolean).map(function (a) { return a.finished.catch(function () {}); }))
        .then(function () {
          if (active && active.id === id) {
            finish();
            if (target && target.isConnected) target.focus({ preventScroll: true });
            if (pendingNav) { var p = pendingNav; pendingNav = null; move(p.change, p.backwards); }
          }
        });
    }); });
    return result;
  }
  function purge() {
    suspended = true; cancel(); frames.clear(); origins.clear(); trigger = null; renderFrame = null;
    if (screen()) { screen().style.transform = ''; screen().style.borderRadius = ''; }
    gesture = null;
  }
  function resume() { suspended = false; }
  function backGesture(action, value) {
    var s = screen(); if (!s) return;
    if (action === 'start') {
      cancel();
      gesture = { enabled: allowed() && !document.querySelector('.modal') &&
        g.navRoots && g.navRoots.indexOf(page()) < 0 };
    } else if (action === 'progress' && gesture && gesture.enabled) {
      var p = Math.max(0, Math.min(1, Number(value) || 0));
      s.style.transform = 'translateX(' + p * 32 + 'px) scale(' + (1 - p * .04) + ')';
      s.style.borderRadius = p * 24 + 'px';
    } else if (action === 'cancel' || action === 'commit') {
      if (gesture && gesture.enabled && action === 'cancel') {
        var prior = s.style.transform; s.style.transform = ''; s.style.borderRadius = '';
        if (s.animate) gestureAnimation = s.animate([{ transform: prior }, { transform: 'none' }], { duration: duration(tokens.release), easing: tokens.spring });
      } else { s.style.transform = ''; s.style.borderRadius = ''; }
      gesture = null;
    }
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.q-tile[data-go],.q-tile[data-module],.q-card[data-go],.q-listitem[data-go],.q-suggest[data-go],.q-journal[data-u02]');
    trigger = t && screen().contains(t) ? t : null;
  }, true);
  document.addEventListener('visibilitychange', function () { if (document.hidden) purge(); else resume(); });
  g.addEventListener('pagehide', purge);
  g.addEventListener('resize', cancel);
  reduced.addEventListener('change', cancel);
  g.LiquidMotion = {
    tokens: tokens, navigate: move, cancel: cancel, purge: purge, resume: resume, backGesture: backGesture,
    beforeRender: function () { renderFrame = navigating ? null : remember(); },
    afterRender: function () { restore(renderFrame, true); renderFrame = null; },
    configure: function (motion) { config = motion || {}; if (!allowed()) cancel(); },
    inspect: function () { return { active: !!active, snapshots: document.querySelectorAll('.li-flight').length,
      routes: frames.size, suspended: suspended, gesture: !!gesture, backend: 'WAAPI-FLIP' }; }
  };
})(window);
