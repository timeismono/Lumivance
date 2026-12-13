// HCI5 platform adapter + PWA security static regression (no browser, no Safari claim).
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert');
const read = p => fs.readFileSync(p, 'utf8');

function loadAdapter(setup) {
  const listeners = {};
  const window = { navigator: {}, matchMedia: () => ({ matches: false }) };
  const document = {
    documentElement: { dataset: {} },
    addEventListener: (name, fn) => { listeners[name] = fn; },
    getElementById: () => null,
  };
  setup(window);
  vm.runInNewContext(read('android/app/src/main/assets/living/platform-adapter.js'),
    { window, document });
  return window.LumiPlatform;
}

const pwa = loadAdapter(w => { w.__LUMI_PLATFORM_KIND__ = 'iphone-pwa'; w.__LUMI_BROWSER_HOST__ = true; w.LumivanceHost = { postMessage() {} }; });
assert.strictEqual(pwa.kind, 'iphone-pwa');
for (const cap of ['chat', 'today', 'todo', 'modules', 'memoryRead']) assert.ok(pwa.can(cap), cap);
for (const cap of ['voice', 'album', 'biometrics', 'modelKeyManagement', 'phoneCall', 'phoneControl',
  'homeModule', 'financeModule', 'healthModule', 'familyModule', 'travelInterestsModule'])
  assert.ok(!pwa.can(cap) && pwa.reason(cap).length > 0, cap);
assert.strictEqual(pwa.blockedCapabilityForMessage({ type: 'voiceSession' }), 'voice');
assert.strictEqual(pwa.blockedCapabilityForMessage({ type: 'album' }), 'album');
assert.strictEqual(pwa.blockedCapabilityForMessage({ type: 'assistantStream' }), null);

const android = loadAdapter(w => { w.LumivanceHost = { postMessage() {} }; });
assert.strictEqual(android.kind, 'android');
assert.ok(android.can('voice') && android.can('album') && android.can('biometrics'));
assert.strictEqual(android.blockedCapabilityForMessage({ type: 'voiceSession' }), null);

const browser = loadAdapter(() => {});
assert.strictEqual(browser.kind, 'browser');
assert.ok(!browser.can('voice'));

const shell = read('android/app/src/main/assets/living/living-shell.js');
assert.ok(shell.includes('blockedCapabilityForMessage'), 'shell gates native-only messages');
const index = read('android/app/src/main/assets/living/index.html');
assert.ok(index.indexOf('platform-adapter.js') < index.indexOf('living-shell.js'), 'adapter loads first');
assert.ok(index.includes('height:100vh;height:100dvh'), 'dvh fallback');

const server = read('pwa/server.cjs');
for (const needle of ['pairExpired', 'timingSafeEqual', 'sec-fetch-site', 'session/clear',
  'rateLimited', 'Permissions-Policy', "req.headers.origin !== origin",
  'bridge.js"></script><script src="platform-adapter.js'])
  assert.ok(server.includes(needle), needle);
assert.ok(!/api[_-]?key/i.test(server.replace(/No model credentials.*/, '')), 'no API key in PWA server');

const bridge = read('pwa/bridge.js');
assert.ok(bridge.includes("__LUMI_PLATFORM_KIND__='iphone-pwa'"));
assert.ok(bridge.includes('clearLocalData') && bridge.includes('session/clear'));
assert.ok(bridge.includes('visualViewport') && bridge.includes('focusin'));

const css = read('android/app/src/main/assets/living/li-surface.css');
assert.ok(css.includes('-webkit-backdrop-filter') && css.includes('@supports not'), 'glass fallback');
const iphoneCss = read('pwa/iphone.css');
assert.ok(iphoneCss.includes('safe-area-inset-left') && iphoneCss.includes('100vh'));

const ps1 = read('pwa/iphone.ps1');
assert.ok(ps1.includes("'revoke'") && /^[\x00-\x7f]*$/.test(ps1), 'revoke action, pure ASCII');

// Travel Atlas must appear on iPhone Life: entry is native-injected on
// Android, so the PWA bridge projection adds it and answers travelAtlas.
assert.ok(bridge.includes("moduleId:'travel-atlas'") && bridge.includes('旅迹星球'),
  'PWA life projection includes travel-atlas entry');
assert.ok(bridge.includes("m.type==='travelAtlas'") && bridge.includes('emptyNote'),
  'PWA bridge handles travelAtlas with honest empty state');
assert.ok(bridge.includes('ATLAS_PHOTOS_ANDROID_ONLY'), 'photo add explains Android-only');
const photos = read('android/app/src/main/assets/living/atlas/photos.js');
assert.ok(photos.includes('emptyNote') && photos.includes('r.message'), 'atlas surfaces host note/message');


// Built-in Life modules: same entries on iPhone, marked unavailable.
for (const id of ['home', 'wallet', 'heart', 'family', 'travel'])
  assert.ok(bridge.includes("'" + id + "'"), 'PWA life projection includes ' + id);
for (const title of ['居家管理', '财务记录', '健康记录', '家庭生活', '旅行与兴趣'])
  assert.ok(bridge.includes(title), 'PWA life entry ' + title);
assert.ok(bridge.includes("availability:'unavailable'") && bridge.includes('unavailableReason')
  && bridge.includes('iPhone 暂不可用'), 'builtins honestly unavailable on iPhone');
assert.ok(shell.includes('unavailableReason'), 'shell surfaces unavailable reason on tap');
console.log('hci5-platform-test: all assertions passed');
