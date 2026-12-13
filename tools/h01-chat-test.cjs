const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE });
  try {
    const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => {
      window.sent = [];
      window.cancelled = [];
      window.LumivanceHost = { postMessage(raw) {
        const message = JSON.parse(raw);
        if (message.type === 'assistantStream') {
          if (message.action === 'cancel') window.cancelled.push(message.requestId);
          else window.sent.push(message.requestId);
        }
        const reply = { ok: true, replyId: message.replyId };
        if (message.type === 'queryProjection') {
          Object.assign(reply, { type: 'projection', resource: message.resource, todos: [], schedules: [], suggestions: [] });
        }
        queueMicrotask(() => window.LumivanceHost.onmessage?.({ data: JSON.stringify(reply) }));
      } };
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, '../android/app/src/main/assets/living/index.html')).href);
    await page.waitForFunction(() => window.__ll4NavPatched);
    await page.evaluate(() => window.goTo('assistant'));
    const log = page.locator('.q-chatlog');
    async function send(text) {
      await page.fill('#chatbox', text);
      await page.click('[data-u02="send"]');
      return page.evaluate(() => window.sent.at(-1));
    }
    const emit = event => page.evaluate(data => window.__lumivanceOnHostEvent({
      type: 'assistantStream', requestId: window.sent.at(-1), ...data
    }), event);
    const first = await send('test A');
    assert.ok(first);
    await emit({ phase: 'delta', delta: '保留正文' });
    const invalid = { components: [{ type: 'constructor' }, { type: 'Unknown' }] };
    await emit({ phase: 'done', reply: '   ', uiPlan: invalid });
    assert.match(await log.innerText(), /保留正文/);
    assert.equal(await log.locator('.uiplan-mount').count(), 0);
    console.log('PASS invalid card and whitespace completion retain visible delta');
    assert.notEqual(await send('test B'), first);
    await emit({ phase: 'done', requestId: first, reply: 'LATE_EVENT' });
    await emit({ phase: 'done', uiPlan: invalid });
    assert.doesNotMatch(await log.innerText(), /LATE_EVENT/);
    assert.match(await log.innerText(), /模型返回了空内容/);
    console.log('PASS stale completion ignored and unknown-only card rejected');
    await send('test C');
    await emit({ phase: 'artifact', uiPlan: { components: [{ type: 'TextBlock', props: { text: '有效卡片' } }] } });
    await emit({ phase: 'done', uiPlan: invalid });
    await page.getByText('有效卡片', { exact: true }).waitFor({ timeout: 4000 });
    const active = await send('test sticky stop');
    await emit({ phase: 'delta', delta: 'Long paragraph '.repeat(900) });
    for (const [width, height] of [[844, 390], [390, 320], [320, 260]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => {
        document.body.classList.add('u02-large');
        document.getElementById('chatbox').focus();
        const screen = document.getElementById('screen');
        screen.scrollTop = screen.scrollHeight / 2;
      });
      const visible = await page.locator('.q-stream-stop').evaluate(button => {
        const r = button.getBoundingClientRect();
        return r.height >= 44 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === button;
      });
      assert.ok(visible, 'stop reachable at ' + width + 'x' + height);
    }
    await page.locator('.q-stream-stop').click();
    assert.deepEqual(await page.evaluate(() => window.cancelled), [active]);
    await emit({ phase: 'cancelled', requestId: active });
    await emit({ phase: 'delta', requestId: active, delta: 'LATE_CANCEL' });
    assert.doesNotMatch(await log.innerText(), /LATE_CANCEL/);
    console.log('PASS sticky stop across landscape, compressed viewport, large type and late cancellation');
    assert.deepEqual(errors, []);
    console.log('PASS earlier valid card survives invalid final plan');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });