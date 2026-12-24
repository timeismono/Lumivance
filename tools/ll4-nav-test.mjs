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

// 1) life -> module (real tile click) -> top-bar back -> life; back again must NOT return to module
await nav("life");
check("nav to life", await cur(), "life");
await click('[data-module="heart"]');
check("life tile -> module", await cur(), "module");
check("stack after module", await stack(), ["life"]);
await topBack();
check("module top-back -> life", await cur(), "life");
check("stack empty at life", await stack(), []);
check("system back at root -> false (host finishes)", await sysBack(), false);
check("still life after system back", await cur(), "life");

for (let i = 0; i < 20; i++) {
  await click(i % 2 ? '[data-module="test-module"]' : '[data-module="heart"]');
  check("repeat module " + i, await cur(), "module");
  await sysBack();
  check("repeat return " + i, await cur(), "life");
}

// 2) life -> studio (real wide tile) -> top-bar back -> life
await click('.q-tile.wide[data-go="studio"]');
check("life tile -> studio", await cur(), "studio");
await topBack();
check("studio top-back -> life", await cur(), "life");

// 3) Owner loop: life -> module -> record sheet -> module -> studio (programmatic) -> back -> module -> back -> life -> back stays
await click('[data-module="heart"]');
// H03 opens an inline editor now. Exercise the live button before the stack regression.
await click('[data-u02="module-record-add"]');
check("new record editor visible", await page.locator('#u02promptInput').isVisible(), true);
check("system back closes editor", await sysBack(), true);
await page.waitForSelector('.modal', { state: 'detached' });
check("editor back -> module", await cur(), "module");
await page.evaluate(() => goTo("studio"));
await page.waitForTimeout(250);
check("module -> studio", await cur(), "studio");
check("stack module>studio", await stack(), ["life", "module"]);
await topBack();
check("studio back -> module (once)", await cur(), "module");
await topBack();
check("module back -> life (no loop)", await cur(), "life");
check("system back at life -> false", await sysBack(), false);
check("still life (no module bounce)", await cur(), "life");

// 4) assistant -> studio via goTo entry -> system back -> assistant
await nav("assistant");
await page.evaluate(() => goTo("studio"));
await page.waitForTimeout(250);
check("assistant -> studio", await cur(), "studio");
check("system back handled", await sysBack(), true);
check("studio system-back -> assistant", await cur(), "assistant");

// 5) voice special case: assistant -> voice -> top-bar back -> assistant; and
//    assistant -> voice -> studio -> back must land on assistant, not voice
await click('[data-go="voice"]');
check("assistant -> voice", await cur(), "voice");
await topBack();
check("voice top-back -> assistant", await cur(), "assistant");
await click('[data-go="voice"]');
await page.evaluate(() => goTo("studio"));
await page.waitForTimeout(250);
await topBack();
check("studio back past voice -> assistant", await cur(), "assistant");
check("stack cleared at assistant", await stack(), []);

// 6) root switching clears stack: life -> module -> nav memory (root) -> system back false
await nav("life");
await click('[data-module="heart"]');
check("module again", await cur(), "module");
// Bottom nav is hidden on sub-pages by design; root switch here is the
// programmatic goTo(root) path (e.g. in-page 查看首页 buttons).
await page.evaluate(() => goTo("memory"));
await page.waitForTimeout(250);
check("root switch -> memory", await cur(), "memory");
check("stack cleared by root switch", await stack(), []);
check("system back at memory -> false", await sysBack(), false);

// 7) deep sub-page chain from profile: profile -> appearance -> layout? use
//    profile -> privacy -> back -> profile; profile -> modelCenter -> back
await nav("profile");
await page.evaluate(() => goTo("privacy"));
await page.waitForTimeout(250);
await topBack();
check("privacy back -> profile", await cur(), "profile");
await page.evaluate(() => goTo("modelCenter"));
await page.waitForTimeout(250);
check("profile -> modelCenter", await cur(), "modelCenter");
await topBack();
check("modelCenter back -> profile", await cur(), "profile");

// 8) every sub-page: enter from a root, top-bar back returns to that root
const subs = ["agent", "appearance", "layout", "privacy", "modelCenter", "journal", "schedule", "welcome", "studio", "module"];
for (const sub of subs) {
  await nav("today");
  await page.evaluate((p) => goTo(p), sub);
  await page.waitForTimeout(200);
  const entered = await cur();
  await topBack();
  check("today -> " + sub + " -> back", [entered, await cur()], [sub, "today"]);
}

// 9) same-page goTo does not push; modal closes before navigating
await nav("life");
await page.evaluate(() => { goTo("life"); goTo("module"); goTo("module"); });
await page.waitForTimeout(250);
check("same-page goTo no extra stack", await stack(), ["life"]);
await page.evaluate(() => sheet("测试", "<p>x</p>"));
await page.waitForTimeout(150);
check("system back closes modal first", await sysBack(), true);
check("still module after modal close", await cur(), "module");
await topBack();
check("module back -> life after modal", await cur(), "life");

await browser.close();
console.log(failures === 0 ? "ALL NAV TESTS PASS (" + results.length + ")" : failures + " NAV TESTS FAILED");
process.exit(failures === 0 ? 0 : 1);
