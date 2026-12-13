/* Lumivance Platform Adapter (HCI 5.0 unified baseline).
   One shared Living Light UI, three runtimes. Capability truth lives here:
   feature entries must consult LumiPlatform.can() instead of assuming the
   Android native host. Unavailable capabilities are never presented as
   working — the shell hides or explains them via LumiPlatform.reason(). */
(function () {
  'use strict';
  var declared = window.__LUMI_PLATFORM_KIND__;
  var kind = declared === 'iphone-pwa' ? 'iphone-pwa'
    : (window.LumivanceHost && typeof window.LumivanceHost.postMessage === 'function'
        && !window.__LUMI_BROWSER_HOST__) ? 'android'
    : 'browser';

  // capability -> platforms where it genuinely works today.
  var MATRIX = {
    chat: ['android', 'iphone-pwa', 'browser'],
    chatHistory: ['android', 'iphone-pwa'],
    today: ['android', 'iphone-pwa'],
    todo: ['android', 'iphone-pwa'],
    diary: ['android', 'iphone-pwa'],
    modules: ['android', 'iphone-pwa'],
    memoryRead: ['android', 'iphone-pwa'],
    modelCenterRead: ['android', 'iphone-pwa'],
    travelAtlas: ['android', 'iphone-pwa'],
    homeModule: ['android'],
    financeModule: ['android'],
    healthModule: ['android'],
    familyModule: ['android'],
    travelInterestsModule: ['android'],
    voice: ['android'],
    album: ['android'],
    attachment: ['android'],
    biometrics: ['android'],
    modelKeyManagement: ['android'],
    phoneCall: ['android'],
    phoneControl: ['android'],
    capabilityWrite: ['android'],
    identityManagement: ['android']
  };
  var REASONS = {
    voice: '语音助手暂未接入 iPhone 版，请先用文字交流',
    album: '相册暂未接入 iPhone 版',
    attachment: '附件暂未接入 iPhone 版',
    biometrics: '生物识别仅在 Android 版可用',
    modelKeyManagement: '模型密钥只能在 Android 版安全录入',
    phoneCall: '拨打电话仅在 Android 版可用',
    phoneControl: '手机操控仅在 Android 版可用',
    capabilityWrite: '该操作暂未接入 iPhone 版，请在生活页手动确认',
    identityManagement: '当前使用这台 iPhone 专属的访客空间',
    homeModule: '居家管理数据保存在 Android 本机，iPhone 版暂不能读取',
    financeModule: '财务记录保存在 Android 本机，iPhone 版暂不能读取',
    healthModule: '健康记录保存在 Android 本机，iPhone 版暂不能读取',
    familyModule: '家庭生活数据保存在 Android 本机，iPhone 版暂不能读取',
    travelInterestsModule: '旅行与兴趣数据保存在 Android 本机，iPhone 版暂不能读取'
  };
  // Host message types that require a native-only capability.
  var MESSAGE_CAPABILITY = {
    voiceSession: 'voice',
    album: 'album',
    pickAttachment: 'attachment',
    openModelSettings: 'modelKeyManagement',
    capabilityIntent: 'capabilityWrite',
    phoneControl: 'phoneControl'
  };

  function can(capability) {
    var platforms = MATRIX[capability];
    return !!platforms && platforms.indexOf(kind) !== -1;
  }
  window.LumiPlatform = {
    kind: kind,
    isAndroid: kind === 'android',
    isIPhonePwa: kind === 'iphone-pwa',
    isBrowser: kind === 'browser',
    standalone: !!(window.navigator && window.navigator.standalone) ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches),
    matrix: MATRIX,
    can: can,
    reason: function (capability) {
      return can(capability) ? '' : (REASONS[capability] || '该功能在当前平台不可用');
    },
    // Returns the unavailable capability a host message needs, or null.
    blockedCapabilityForMessage: function (message) {
      if (!message || kind === 'android') return null;
      var capability = MESSAGE_CAPABILITY[message.type];
      return capability && !can(capability) ? capability : null;
    }
  };
  if (document.documentElement) {
    document.documentElement.dataset.lumiPlatform = kind;
  }
  // WebGL context loss (iOS Safari reclaims contexts under memory pressure):
  // drop to the Canvas Eco orb instead of leaving a blank/frozen canvas.
  document.addEventListener('webglcontextlost', function (event) {
    event.preventDefault();
    var phone = document.getElementById('phone');
    if (phone && phone.dataset.lumiQuality !== 'Static') {
      phone.dataset.lumiQuality = 'Eco';
    }
  }, true);
})();
