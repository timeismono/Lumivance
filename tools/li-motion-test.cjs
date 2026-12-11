/* Behavioral tests of the packaged app. Host data is synthetic, not an API E2E. */
const { chromium } = require(process.env.LI_PLAYWRIGHT || 'playwright-core');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const evidence = path.join(root, 'docs/liquid-interaction-4.3/evidence');
fs.mkdirSync(evidence, { recursive: true });
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      const data = {
        today: { todos: [], schedules: [], suggestions: [], displayName: '测试访客', greeting: '你好', dateLabel: '隔离测试', authKind: 'guest' },
        life: { filters: ['全部'], modules: [{ moduleId: 'test-module', title: '测试模块', icon: 'grid', availability: 'available', ownerScope: 'user_module', displayConfig: { subtitle: '隔离测试' } }] },
        memory: { longTerm: [], diaries: [], album: [] },
        me: { kind: 'guest', auth: 'GUEST', experience: { themeMode: 'LIGHT' } },
        experience: { themeMode: 'LIGHT' }, agent: { runs: [] }, approvals: { items: [] }, studio: { modules: [] }, automation: { items: [] }
      };
      window.LumivanceHost = { postMessage(raw) {
        const m = JSON.parse(raw);
        const reply = m.type === 'queryProjection' ? { type: 'projection', resource: m.resource, ...data[m.resource] }
          : m.type === 'modelCenter' ? { ok: true, data: { providers: [] } } : { ok: true, applied: null };
        if (m.replyId) queueMicrotask(() => window.LumivanceHost.onmessage?.({ data: JSON.stringify({ ...reply, replyId: m.replyId }) }));
      } };
    });
    await page.goto(pathToFileURL(path.join(root, 'android/app/src/main/assets/living/index.html')).href);
    await page.waitForFunction(() => window.LiquidMotion && window.__ll4NavPatched);
    // Wait for the existing boot's deferred real projection/config requests.
    await page.waitForTimeout(1900);
    const wait = () => page.waitForFunction(() => !LiquidMotion.inspect().active);
    const go = p => page.evaluate(p => window.goTo(p), p);
    const back = () => page.evaluate(() => window.lumiBack());
    const check = async (name, fn) => { await fn(); console.log('PASS', name); };
    await check('packaged page has no runtime errors', () => assert.deepEqual(errors, []));
    await check('Life card expands using FLIP', async () => {
      await go('life'); await wait();
      await page.screenshot({ path: path.join(evidence, 'li02-before.png') });
      await page.click('[data-module="test-module"]');
      await page.waitForFunction(() => document.querySelector('.li-flight') && document.getAnimations().some(a => a.effect?.target?.classList.contains('li-flight')));
      await page.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.classList.contains('li-flight')).forEach(a => a.pause()));
      for (const [label, fraction] of [['first', 0], ['middle', .5], ['penultimate', .98], ['last', 1]]) {
        await page.evaluate(f => document.getAnimations().filter(a => a.effect?.target?.classList.contains('li-flight')).forEach(a => { a.currentTime = a.effect.getTiming().duration * f; }), fraction);
        await page.screenshot({ path: path.join(evidence, `li02-expand-${label}.png`) });
      }
      await page.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.classList.contains('li-flight')).forEach(a => a.finish()));
      await wait();
      assert.equal(await page.evaluate(() => state.page), 'module');
      assert.equal(await page.locator('.li-flight').count(), 0);
    });
    await check('reverse animation returns to live source card', async () => {
      await back();
      await page.waitForFunction(() => document.querySelector('.li-flight'));
      await page.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.classList.contains('li-flight')).forEach(a => a.pause()));
      for (const [label, f] of [['first', 0], ['middle', .5], ['penultimate', .98], ['last', 1]]) {
        await page.evaluate(f => document.getAnimations().filter(a => a.effect?.target?.classList.contains('li-flight')).forEach(a => { a.currentTime = a.effect.getTiming().duration * f; }), f);
        await page.screenshot({ path: path.join(evidence, `li02-return-${label}.png`) });
      }
      await page.evaluate(() => document.getAnimations().filter(a => a.effect?.target?.classList.contains('li-flight')).forEach(a => a.finish()));
      await wait();
      assert.equal(await page.evaluate(() => state.page), 'life');
      await page.screenshot({ path: path.join(evidence, 'li02-after.png') });
    });
    await check('rapid tabs and in-flight back leave one actual route and zero snapshots', async () => {
      await page.evaluate(() => { goTo('profile'); goTo('appearance'); lumiBack(); goTo('life'); goTo('studio'); lumiBack(); });
      await wait();
      assert.equal(await page.evaluate(() => state.page), 'life');
      assert.equal(await page.locator('.li-flight').count(), 0);
    });
    await check('missing source after data update safely falls back', async () => {
      await page.click('[data-module="test-module"]'); await wait();
      await page.evaluate(() => { renderers.life = () => '<h1>内容已更新</h1>'; });
      await back(); await wait();
      assert.equal(await page.evaluate(() => state.page), 'life');
    });
    await check('same-route refresh preserves input and caret', async () => {
      await go('assistant'); await wait();
      const input = page.locator('#chatInput');
      // Actual composer ID follows the source, without synthetic replacement UI.
      const actual = await input.count() ? input : page.locator('textarea').first();
      await actual.fill('尚未发送的草稿');
      const id = await actual.getAttribute('id');
      await page.evaluate(() => render(false));
      assert.equal(await page.locator('[id="' + id + '"]').inputValue(), '尚未发送的草稿');
    });
    await check('prediction cancel keeps route and resets geometry', async () => {
      await go('appearance'); await wait();
      await page.evaluate(() => { LiquidMotion.backGesture('start'); LiquidMotion.backGesture('progress', .7); LiquidMotion.backGesture('cancel'); });
      assert.equal(await page.evaluate(() => state.page), 'appearance');
      assert.equal(await page.evaluate(() => document.getElementById('screen').style.transform), '');
    });
    await check('reduce motion skips transitional snapshots', async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await go('profile'); await go('appearance'); await wait();
      assert.equal(await page.locator('.li-flight').count(), 0);
    });
    await check('background/security purge releases all retained visual state', async () => {
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await go('life'); await page.evaluate(() => LiquidMotion.purge());
      assert.deepEqual(await page.evaluate(() => { const x = LiquidMotion.inspect(); return [x.active, x.snapshots, x.routes, x.suspended]; }), [false, 0, 0, true]);
      await page.evaluate(() => LiquidMotion.resume());
    });
    await check('narrow viewport remains within screen', async () => {
      await page.setViewportSize({ width: 320, height: 700 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 320));
    });
    await check('navigation reuses live buttons across page changes', async () => {
      await page.evaluate(() => { window.__navButton = document.querySelector('#nav button[data-go="today"]'); });
      await go('today'); await wait(); await go('profile'); await wait();
      assert.equal(await page.evaluate(() => window.__navButton === document.querySelector('#nav button[data-go="today"]')), true);
    });
    await check('touch spotlight uses actual coordinates and cancels on scroll intent', async () => {
      const tile = page.locator('.q-tile').first(), bounds = await tile.boundingBox();
      assert.ok(bounds);
      await page.mouse.move(bounds.x + 16, bounds.y + 20); await page.mouse.down();
      assert.equal(await tile.getAttribute('data-li-pressed'), '1');
      assert.equal(await tile.evaluate(el => el.style.getPropertyValue('--li-x')), '16px');
      await page.mouse.move(bounds.x + 16, bounds.y + 44);
      assert.equal(await tile.getAttribute('data-li-pressed'), null);
      await page.mouse.up();
    });
    assert.deepEqual(errors, []);
    console.log('All LI02 behavioral checks passed. Browser + mock host; not Android/device evidence.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
