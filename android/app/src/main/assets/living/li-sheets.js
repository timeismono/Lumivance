/* Non-destructive dismissal, nested focus, and event-driven sheet lifetimes. */
(function (g) {
  'use strict';
  var confirmation = null, bypass = false;
  function top() { var list = document.querySelectorAll('#phone > .modal'); return list[list.length - 1]; }
  function dirty(modal) {
    return modal && Array.from(modal.querySelectorAll('input:not([data-find-query]):not([type=password]):not([type=file]),textarea')).some(function (el) {
      return el.type === 'checkbox' ? el.checked !== el.defaultChecked : el.value !== el.defaultValue;
    });
  }
  function requestDismiss(action) {
    if (confirmation) return true;
    var modal = top();
    if (bypass || !dirty(modal)) return false;
    var prior = document.activeElement;
    var e = document.createElement('div');
    e.className = 'li-discard';
    e.innerHTML = '<section class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="li-discard-title"><h2 id="li-discard-title">保留这段输入吗？</h2>' +
      '<p>内容还没有提交。你可以继续编辑，或放弃本次输入。</p><div class="actions"><button class="primary" data-li-stay>继续编辑</button><button class="secondary" data-li-discard>放弃输入</button></div></section>';
    confirmation = e; document.getElementById('phone').appendChild(e);
    function end(discard) {
      e.remove(); confirmation = null;
      if (discard && modal.isConnected) {
        bypass = true; try { action(); } finally { bypass = false; }
      } else if (prior && prior.isConnected) prior.focus({ preventScroll: true });
    }
    e.querySelector('[data-li-stay]').onclick = function () { end(false); };
    e.querySelector('[data-li-discard]').onclick = function () { end(true); };
    e.querySelector('button').focus();
    return true;
  }
  function close(modal) {
    if (!modal || modal.dataset.liClosing) return;
    var panel = modal.querySelector('.sheet');
    if (!panel || !panel.animate || !g.state.motion || g.matchMedia('(prefers-reduced-motion: reduce)').matches) { modal.remove(); return; }
    modal.dataset.liClosing = '1'; modal.inert = true;
    panel.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(32px)', opacity: 0 }],
      { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' }).finished
      .catch(function () {}).then(function () { modal.remove(); });
  }
  document.addEventListener('click', function (e) {
    var m = top(), target = e.target.closest && e.target.closest('[data-u02-prompt="cancel"],[data-act="close"]');
    if (!m || (!target && e.target !== m)) return;
    if (requestDismiss(function () { if (target && target.isConnected) target.click(); else close(m); })) {
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener('keydown', function (e) {
    var m = confirmation || top(); if (!m) return;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (confirmation) confirmation.querySelector('[data-li-stay]').click();
      else if (!requestDismiss(function () { close(m); })) close(m);
    }
    if (e.key === 'Tab') {
      var list = Array.from(m.querySelectorAll('button:not(:disabled),input,textarea,select,[tabindex="0"]')).filter(function (x) { return x.offsetParent !== null; });
      if (!list.length) return;
      var index = list.indexOf(document.activeElement);
      if ((e.shiftKey && index <= 0) || (!e.shiftKey && (index < 0 || index === list.length - 1))) {
        e.preventDefault(); (e.shiftKey ? list[list.length - 1] : list[0]).focus();
      }
    }
  }, true);
  document.addEventListener('DOMContentLoaded', function () {
    var p = document.getElementById('phone');
    new MutationObserver(function (records) {
      records.forEach(function (record) { record.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1 || !n.matches('.modal')) return;
        var panel = n.querySelector('.sheet');
        if (panel && panel.animate && g.state.motion && !g.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          panel.animate([{ transform: 'translateY(24px)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
        }
      }); });
    }).observe(p, { childList: true });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && confirmation) { confirmation.remove(); confirmation = null; }
  });
  g.LiquidSheets = { guard: requestDismiss, close: close };
})(window);
