/* LI04 · projection lifecycle driven only by host responses. No fake progress. */
(function (g) {
  'use strict';
  var rows = new Map();
  var states = Object.freeze(['INITIAL','LOADING','REFRESHING','SUCCESS','EMPTY','PARTIAL','ERROR','OFFLINE','STALE','UNAUTHORIZED','FORBIDDEN','UNAVAILABLE','CANCELLED']);
  var labels = { today: '今天的安排', life: '生活空间', memory: '记忆', me: '个人设置',
    agent: '任务', studio: '私人模块', approvals: '待审批操作', automation: '自动任务' };
  function row(id) {
    if (!rows.has(id)) rows.set(id, { state: 'INITIAL', cached: false, sequence: 0, reason: '' });
    return rows.get(id);
  }
  function failure(code) {
    code = String(code || '').toUpperCase();
    if (/AUTH_REQUIRED|UNAUTHORIZED|SESSION_EXPIRED/.test(code)) return 'UNAUTHORIZED';
    if (/FORBIDDEN|PERMISSION_DENIED/.test(code)) return 'FORBIDDEN';
    if (/HOST_UNAVAILABLE|NETWORK|OFFLINE|CONNECT/.test(code)) return 'OFFLINE';
    if (/UNAVAILABLE|NOT_IMPLEMENTED|NOT_CONFIGURED/.test(code)) return 'UNAVAILABLE';
    if (/CANCEL/.test(code)) return 'CANCELLED';
    return 'ERROR';
  }
  function begin(id) {
    var r = row(id); r.sequence++; r.state = r.cached ? 'REFRESHING' : 'LOADING';
    var seq = r.sequence;
    clearTimeout(r.timer);
    // Host never answers -> error boundary with retry, never infinite skeleton.
    r.timer = setTimeout(function () {
      if (r.sequence === seq && (r.state === 'LOADING' || r.state === 'REFRESHING')) {
        r.reason = 'ERROR'; r.state = r.cached ? 'STALE' : 'ERROR';
        document.dispatchEvent(new CustomEvent('li:async-timeout', { detail: id }));
      }
    }, 12000);
    return r.sequence;
  }
  function settle(id, result, sequence) {
    var r = row(id);
    if (sequence != null && sequence !== r.sequence) return false;
    clearTimeout(r.timer);
    if (result && result.type === 'projection' && result.ok !== false) {
      var collections = { today: ['todos','schedules'], life: ['modules'], memory: ['diaries','album','longTerm'], agent: ['runs'], studio: ['modules'] }[id];
      var empty = collections && collections.every(function (key) { return Array.isArray(result[key]) && result[key].length === 0; });
      r.cached = true; r.state = result.partial === true ? 'PARTIAL' : empty ? 'EMPTY' : 'SUCCESS'; r.reason = '';
    } else {
      var reason = failure(result && result.code);
      if (reason === 'UNAUTHORIZED' || reason === 'FORBIDDEN') {
        r.cached = false;
        if (g.LiquidMotion) g.LiquidMotion.purge();
      }
      r.reason = reason;
      r.state = r.cached ? 'STALE' : reason;
    }
    return true;
  }
  function skeleton(id) {
    var type = id === 'today' ? 'today' : id === 'life' || id === 'studio' ? 'grid' : 'list';
    return '<section class="li-boundary" role="status" aria-label="正在读取' + (labels[id] || '内容') + '" aria-busy="true">' +
      '<span class="q-overline">LUMIVANCE</span><h1 class="q-display">' + (labels[id] || '正在准备') + '</h1>' +
      '<div class="li-skeleton li-skeleton-' + type + '" aria-hidden="true">' +
      (type === 'today' ? '<div class="li-skeleton-hero"></div>' : '') +
      '<i></i><i></i><i></i><i></i></div><p class="q-sub">正在读取真实内容…</p></section>';
  }
  var errors = {
    ERROR: ['暂时读不到内容', '这次读取没有完成。你的记录没有被删除。'],
    OFFLINE: ['暂时连不上服务', '检查电脑上的服务与连接，仍可返回使用已支持的本机功能。'],
    UNAUTHORIZED: ['需要重新确认身份', '当前身份已失效，请重新连接你的空间。'],
    FORBIDDEN: ['暂时没有访问权限', '请确认当前身份和空间，不会显示其他空间的内容。'],
    UNAVAILABLE: ['这项服务暂不可用', '可查看连接配置，或稍后再试。'],
    CANCELLED: ['已取消读取', '你的内容没有改变，可以再次读取。']
  };
  function error(id, status) {
    var t = errors[status] || errors.ERROR;
    return '<section class="li-boundary li-error" role="status"><span class="li-state-orbit" aria-hidden="true">✧</span>' +
      '<h2>' + t[0] + '</h2><p>' + t[1] + '</p><div class="actions">' +
      '<button class="primary" data-li-retry="' + id + '">重新读取</button>' +
      '<button class="secondary" data-u02="connection-settings">连接诊断</button></div></section>';
  }
  function decorate(id, render) {
    return function () {
      var r = row(id);
      if (!r.cached && (r.state === 'INITIAL' || r.state === 'LOADING')) return skeleton(id);
      if (!r.cached && errors[r.state]) return error(id, r.state);
      if (r.state === 'EMPTY' && id !== 'today' && id !== 'memory') return '<section class="li-boundary li-empty" role="status">' +
        '<span class="li-state-orbit" aria-hidden="true">✧</span><h2>这里还空着</h2>' +
        '<p>' + (labels[id] || '内容') + '还没有记录，创建第一条后会显示在这里。</p></section>' + render();
      var status = r.state === 'REFRESHING' ? '正在更新，先看已有内容' : r.state === 'STALE' ? '暂未取得最新内容，当前显示上次读取的记录' : r.state === 'PARTIAL' ? '部分内容暂未取得' : '';
      return (status ? '<div class="li-refresh" role="status">' + status +
        (r.state === 'REFRESHING' ? '' : '<button data-li-retry="' + id + '">重试</button>') + '</div>' : '') + render();
    };
  }
  // Real connectivity drives OFFLINE/STALE; cached content is kept (prototype).
  g.addEventListener('offline', function () {
    rows.forEach(function (r, id) {
      if (r.state === 'SUCCESS' || r.state === 'EMPTY') { r.state = r.cached ? 'STALE' : 'OFFLINE'; r.reason = 'OFFLINE'; }
      document.dispatchEvent(new CustomEvent('li:async-timeout', { detail: id }));
    });
  });
  g.addEventListener('online', function () {
    rows.forEach(function (r, id) {
      if (r.reason === 'OFFLINE') document.dispatchEvent(new CustomEvent('li:retry', { detail: id }));
    });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-li-retry]');
    if (b) document.dispatchEvent(new CustomEvent('li:retry', { detail: b.dataset.liRetry }));
  });
  g.LiquidAsync = { states: states, begin: begin, settle: settle, decorate: decorate,
    get: function (id) { return Object.assign({}, row(id)); } };
})(window);
