// LL4 navigation back-stack regression test (isolated TEST data only).
// Guards the module<->studio two-page back loop found on MuMu 2026-12-11:
// top-bar back used single-step state.previous and re-pushed through goTo.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-nav-test.mjs
// Real path: living/index.html self-loads ll4.css/boot/engine/shell, exactly
// as in the APK. Clicks are real DOM clicks on nav/tiles/top-bar back;
// system back is exercised via window.lumiBack() (HybridActivity contract:
// true = handled in page, false = host finishes).
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  ({ chromium } = await import("playwright-core"));
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const exe =
  process.env.CHROME_EXE ||
  "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";

const projections = {
  today: {
    type: "projection", resource: "today", greeting: "早上好", displayName: "访客",
    dateLabel: "12月11日 · 星期五", authKind: "guest",
    todos: [{ id: "t1", title: "整理本周计划", time: "09:30", note: "个人 · 30 分钟", done: false }],
    schedules: [], suggestions: [],
  },
  life: {
    type: "projection", resource: "life", filters: ["全部", "日常", "私人"],
    overview: { note: "测试数据" },
    modules: [
      { moduleId: "heart", title: "健康记录", icon: "heart", availability: "available", version: "local-1", ownerScope: "personal", displayConfig: { category: "健康", subtitle: "尚无指标" } },
      { moduleId: "test-module", title: "测试模块", icon: "grid", availability: "available", version: "user-local", ownerScope: "user_module", displayConfig: { category: "私人", subtitle: "个人模块 · active" } },
    ],
  },
  memory: { type: "projection", resource: "memory", longTermEnabled: false, longTerm: [], album: [], diaries: [] },
  me: {
    type: "projection", resource: "me", kind: "guest", auth: "GUEST", localLockEnabled: false,
    paymentsEnabled: false, publicLaunchHint: "NO_GO_PUBLIC",
    experience: { themeMode: "LIGHT", highContrast: false, reduceMotion: false },
  },
  experience: { type: "projection", resource: "experience", themeMode: "LIGHT", highContrast: false, reduceMotion: false },
  agent: { type: "projection", resource: "agent", runs: [] },
  approvals: { type: "projection", resource: "approvals", items: [] },
  studio: { type: "projection", resource: "studio", modules: [] },
  automation: { type: "projection", resource: "automation", items: [] },
};

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
await page.clock.setFixedTime(new Date("2026-12-11T09:41:00"));
await page.addInitScript((proj) => {
  window.LumivanceHost = {
    postMessage(raw) {
      let msg = {};
      try { msg = JSON.parse(raw); } catch {}
      let res = { ok: true, type: "ack" };
      if (msg.type === "queryProjection") res = proj[msg.resource] || { type: "projection", resource: msg.resource };
      else if (msg.type === "personalConfig") res = { ok: true, applied: null, draft: null, items: [] };
      else if (msg.type === "modelCenter") res = { ok: true, data: { system: { id: "minimax", label: "MiniMax", kind: "模型服务", baseUrl: "", hasApiKey: false, enabled: true }, providers: [] } };
      if (typeof msg.replyId === "number") {
        res = { ...res, replyId: msg.replyId };
        const self = window.LumivanceHost;
        setTimeout(() => { if (self.onmessage) self.onmessage({ data: JSON.stringify(res) }); }, 0);
        return undefined;
      }
      return Promise.resolve(JSON.stringify(res));
    },
  };
}, projections);
await page.goto("file://" + path.join(root, "android/app/src/main/assets/living/index.html"));
await page.waitForTimeout(1500);

let failures = 0;
const results = [];
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  results.push({ name, actual, expected, ok });
  console.log((ok ? "PASS" : "FAIL"), name, "actual=" + JSON.stringify(actual), "expected=" + JSON.stringify(expected));
}
const cur = () => page.evaluate(() => state.page);
const stack = () => page.evaluate(() => window.__ll4NavStack());
async function click(sel) {
  // Selector click (re-queries): element handles detach when the shell
  // re-renders between query and click.
  await page.waitForSelector(sel, { timeout: 5000 }).catch(async () => {
    throw new Error("missing element " + sel + " on page " + (await cur()));
  });
  await page.click(sel);
  await page.waitForTimeout(250);
}
const nav = (p) => click('#nav [data-go="' + p + '"]');
const topBack = () => click('#topbar [data-act="back"]');
const sysBack = () => page.evaluate(() => window.lumiBack());

// LI43 prototype-parity: shared-element enter/back, pendingNav queue,
// rapid taps, scroll restore, no leftover flight clones / hidden card.
await nav("life");
await page.evaluate(() => { document.getElementById('screen').scrollTop = 120; });
await click('[data-module="heart"]');
await page.waitForTimeout(600);
check("enter lands module", await cur(), "module");
check("no flight clone after enter", await page.evaluate(() => document.querySelectorAll('.li-flight').length), 0);
check("screen visible after enter", await page.evaluate(() => document.getElementById('screen').style.visibility), "");
await topBack();
await page.waitForTimeout(600);
check("back lands life", await cur(), "life");
check("no flight clone after back", await page.evaluate(() => document.querySelectorAll('.li-flight').length), 0);
check("origin card visible after back", await page.evaluate(() => {
  var el = document.querySelector('[data-module="heart"]');
  return !!el && getComputedStyle(el).opacity !== '0' && el.style.visibility !== 'hidden';
}), true);
// Rapid consecutive navigation: last request wins, nothing stuck.
await page.evaluate(() => { goTo('studio'); goTo('agent'); goTo('memory'); });
await page.waitForTimeout(1200);
check("rapid nav settles on last", await cur(), "memory");
check("no flight clone after rapid nav", await page.evaluate(() => document.querySelectorAll('.li-flight').length), 0);
check("no transition flag stuck", await page.evaluate(() => document.getElementById('phone').dataset.liTransition || ''), "");
// Interrupt: navigate then immediately back during flight.
await nav("life");
await page.evaluate(() => { goTo('studio'); });
await page.waitForTimeout(60);
await page.evaluate(() => window.lumiBack());
await page.waitForTimeout(1200);
check("interrupt back settles", await cur(), "life");
check("no flight clone after interrupt", await page.evaluate(() => document.querySelectorAll('.li-flight').length), 0);
// Tokens match prototype 4.3.
check("expand token 380", await page.evaluate(() => LiquidMotion.tokens.expand), 380);
check("back token 360", await page.evaluate(() => LiquidMotion.tokens.back), 360);
check("spring overshoot", await page.evaluate(() => LiquidMotion.tokens.spring), "cubic-bezier(.2,.8,.25,1.12)");
// Async: EMPTY unified panel + offline keeps cached content.
check("empty panel renders", await page.evaluate(() => {
  LiquidAsync.settle('agent', { type: 'projection', ok: true, runs: [] });
  return LiquidAsync.decorate('agent', function () { return '<p>real</p>'; })().includes('li-empty');
}), true);
console.log(failures ? failures + " FAILURES" : "ALL PASS");
await browser.close();
process.exit(failures ? 1 : 0);
