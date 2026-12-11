// Phone-control Web-layer test (isolated TEST host + mock screen data only).
// Verifies: control task interception on-device (phoneControl start, no
// assistantStream), plan card, step/done/blocked host events, stop phrase,
// control settings page (status/pause/audit/clear), normal chat untouched.
// Native accessibility execution is MuMu/real-device verified by owner.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-control-test.mjs
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  ({ chromium } = await import("playwright-core"));
}
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const exe =
  process.env.CHROME_EXE ||
  "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";

const projections = {
  today: { type: "projection", resource: "today", greeting: "早上好", displayName: "访客", dateLabel: "12月11日", authKind: "guest", todos: [], schedules: [], suggestions: [] },
  life: { type: "projection", resource: "life", filters: ["全部"], overview: {}, modules: [] },
  memory: { type: "projection", resource: "memory", longTermEnabled: false, longTerm: [], album: [], diaries: [] },
  me: { type: "projection", resource: "me", kind: "guest", auth: "GUEST", localLockEnabled: false, paymentsEnabled: false, publicLaunchHint: "NO_GO_PUBLIC", experience: { themeMode: "LIGHT", highContrast: false, reduceMotion: false } },
  experience: { type: "projection", resource: "experience", themeMode: "LIGHT", highContrast: false, reduceMotion: false },
  agent: { type: "projection", resource: "agent", runs: [] },
  approvals: { type: "projection", resource: "approvals", items: [] },
  studio: { type: "projection", resource: "studio", modules: [] },
  automation: { type: "projection", resource: "automation", items: [] },
};

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
await page.addInitScript((proj) => {
  window.__posts = [];
  window.__control = {
    enabled: true, serviceConnected: true, paused: false, state: "idle",
    task: "", stepIndex: -1, stepCount: 0, message: "", plan: [],
    audit: [{ ts: "2026-12-11T11:00:00Z", action: "step", detail: "点击「Wi-Fi」", result: "executed" }],
  };
  window.LumivanceHost = {
    postMessage(raw) {
      let msg = {};
      try { msg = JSON.parse(raw); } catch {}
      window.__posts.push(msg);
      let res = { ok: true, type: "ack" };
      if (msg.type === "queryProjection") res = proj[msg.resource] || { type: "projection", resource: msg.resource };
      else if (msg.type === "personalConfig") res = { ok: true, applied: null, draft: null, items: [] };
      else if (msg.type === "phoneControl") {
        const c = window.__control;
        if (msg.action === "status" || msg.action === "audit") {
          res = { type: "phoneControlStatus", ...c };
        } else if (msg.action === "start") {
          if (String(msg.task || "").includes("支付")) {
            res = { type: "phoneControl", ok: false, code: "payment_blocked",
              message: "涉及支付或转账的操作我不能替你点，付款这一步请你自己完成。" };
          } else {
            c.state = "awaiting_plan"; c.task = msg.task;
            c.plan = ["打开「设置」", "点击「Wi-Fi」"]; c.stepCount = 2; c.stepIndex = -1;
            res = { type: "phoneControl", ok: true, status: "awaiting_plan_approval", plan: c.plan };
          }
        } else if (msg.action === "stop") {
          c.state = "stopped"; res = { type: "phoneControl", ok: true, status: "stopped" };
        } else if (msg.action === "pause" || msg.action === "resume") {
          c.paused = msg.action === "pause";
          res = { type: "phoneControlStatus", ...c };
        } else if (msg.action === "openSettings") {
          res = { type: "phoneControl", ok: true, status: "opening_accessibility_settings",
            message: "在系统设置里找到「Lumi 手机操控」并开启" };
        } else if (msg.action === "clearAudit") {
          c.audit = []; res = { type: "phoneControlStatus", ...c };
        }
      }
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
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log((ok ? "PASS" : "FAIL"), name, "actual=" + JSON.stringify(actual), "expected=" + JSON.stringify(expected));
}
const posts = (type) => page.evaluate((t) => window.__posts.filter((p) => p.type === t), type);
async function send(text) {
  await page.fill("#chatbox", text);
  await page.evaluate(() => {
    const b = document.querySelector('[data-u02="send"]');
    if (b) { b.disabled = false; b.click(); }
  });
  await page.waitForTimeout(400);
}

await page.click('#nav [data-go="assistant"]');
await page.waitForTimeout(400);

// 1) Control task intercepted on-device, plan card shown, no server stream.
await send("打开设置，然后点击 Wi-Fi");
let controls = await posts("phoneControl");
check("one control start", controls.filter((p) => p.action === "start").length, 1);
check("task text to native planner", controls[0] && controls[0].task, "打开设置，然后点击 Wi-Fi");
check("no assistantStream sent", (await posts("assistantStream")).length, 0);
check("plan card shown", await page.evaluate(() =>
  document.body.textContent.includes("我拆成了 2 步")), true);
check("plan explains per-step approval", await page.evaluate(() =>
  document.body.textContent.includes("每一步我都会再请你确认")), true);

// 2) Step + done host events surface in chat (mock screen summary, redacted).
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "phoneControl", status: "step_done", state: "executing",
    task: "打开设置，然后点击 Wi-Fi", stepIndex: 0, stepCount: 2,
    plan: ["打开「设置」", "点击「Wi-Fi」"],
    message: "第 1 步完成。当前界面（settings）：Wi-Fi、蓝牙",
  });
  window.__lumivanceOnHostEvent({
    type: "phoneControl", status: "done", state: "done",
    task: "打开设置，然后点击 Wi-Fi", stepIndex: 1, stepCount: 2,
    plan: ["打开「设置」", "点击「Wi-Fi」"],
    message: "任务完成。当前界面（settings）：Wi-Fi、已连接 138****5678",
  });
});
await page.waitForTimeout(400);
check("done shown in chat", await page.evaluate(() =>
  document.body.textContent.includes("任务完成")), true);

// 3) Payment task blocked with human explanation.
await send("打开淘宝，点击确认支付");
await page.waitForTimeout(300);
check("payment blocked message", await page.evaluate(() =>
  document.body.textContent.includes("付款这一步请你自己完成")), true);

// 4) Stop phrase stops, no stream.
await send("停止操控");
controls = await posts("phoneControl");
check("stop sent", controls.filter((p) => p.action === "stop").length, 1);
check("stop explained", await page.evaluate(() =>
  document.body.textContent.includes("已经停止操控")), true);

// 5) Normal chat not intercepted.
const before = (await posts("assistantStream")).length;
await send("今天天气怎么样");
check("normal chat goes to stream", (await posts("assistantStream")).length, before + 1);

// 6) Control page: status, safety copy, audit, pause, settings, clear.
await page.click('#nav [data-go="profile"]');
await page.waitForTimeout(400);
await page.evaluate(() => {
  const b = document.querySelector('[data-go="control"]');
  if (b) b.click();
});
await page.waitForTimeout(600);
check("control page title", await page.evaluate(() =>
  document.body.textContent.includes("让 Lumi 替你操作")), true);
check("safety boundary shown", await page.evaluate(() =>
  document.body.textContent.includes("密码与支付不碰")), true);
check("audit shown", await page.evaluate(() =>
  document.body.textContent.includes("点击「Wi-Fi」")), true);
await page.screenshot({ path: path.join(root, "docs/orbit-cinematic-4.2/evidence/phone-control.png") });
await page.evaluate(() => document.querySelector('[data-u02="control-pause"]').click());
await page.waitForTimeout(400);
check("pause sent", (await posts("phoneControl")).filter((p) => p.action === "pause").length, 1);
check("paused label", await page.evaluate(() =>
  document.body.textContent.includes("已暂停")), true);
await page.evaluate(() => document.querySelector('[data-u02="control-settings"]').click());
await page.waitForTimeout(300);
check("open settings sent", (await posts("phoneControl")).filter((p) => p.action === "openSettings").length, 1);
await page.evaluate(() => {
  const b = document.querySelector('[data-u02="control-clear-audit"]');
  if (b) b.click();
});
await page.waitForTimeout(400);
check("clear audit sent", (await posts("phoneControl")).filter((p) => p.action === "clearAudit").length, 1);
check("audit empty state", await page.evaluate(() =>
  document.body.textContent.includes("还没有记录")), true);

await browser.close();
console.log(failures ? failures + " FAILURES" : "ALL PASS");
process.exit(failures ? 1 : 0);
