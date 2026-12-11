// phone.call Web-layer test (isolated TEST host only).
// Verifies: 给妈妈打电话 is intercepted on-device (capabilityIntent, no
// assistantStream to server), candidate sheet picks by opaque token with
// masked numbers only, denied/failed results surface in chat, and normal
// chat is not intercepted. Native approval/dialling is MuMu-verified.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-phone-test.mjs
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
  window.LumivanceHost = {
    postMessage(raw) {
      let msg = {};
      try { msg = JSON.parse(raw); } catch {}
      window.__posts.push(msg);
      let res = { ok: true, type: "ack" };
      if (msg.type === "queryProjection") res = proj[msg.resource] || { type: "projection", resource: msg.resource };
      else if (msg.type === "personalConfig") res = { ok: true, applied: null, draft: null, items: [] };
      else if (msg.type === "phoneCallSettings") {
        if (msg.action === "set") window.__dialNoConfirm = !!msg.enabled;
        res = { type: "phoneCallSettings", ok: true, dialWithoutConfirmation: !!window.__dialNoConfirm };
      }
      else if (msg.type === "capabilityIntent" && msg.capabilityId === "phone.call") {
        const n = (msg.params && msg.params.number) || "";
        if (n === "110") res = { type: "error", code: "params_invalid" };
        else res = { type: "capabilityResult", capabilityId: "phone.call", status: "pending_approval", executed: false };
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
const posts = (type) =>
  page.evaluate((t) => window.__posts.filter((p) => p.type === t), type);
async function send(text) {
  await page.fill("#chatbox", text);
  await page.evaluate(() => {
    const b = document.querySelector('[data-u02="send"]');
    if (b) { b.disabled = false; b.click(); }
  });
  await page.waitForTimeout(350);
}

await page.click('#nav [data-go="assistant"]');
await page.waitForTimeout(400);

// 1) 给妈妈打电话 -> capabilityIntent phone.call {name}, no server stream.
await send("给妈妈打电话");
let intents = await posts("capabilityIntent");
check("one phone intent", intents.length, 1);
check("intent params name only", intents[0] && intents[0].params, { name: "妈妈" });
check("no assistantStream sent", (await posts("assistantStream")).length, 0);
check("assistant explains approval", await page.evaluate(() =>
  document.body.textContent.includes("你批准了我才会拨出")), true);

// 2) Candidates: masked only, pick -> token intent, no raw number in Web.
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "phoneCandidates", name: "妈妈",
    candidates: [
      { token: "tok_mobile_1234567890", name: "妈妈", label: "手机", maskedNumber: "138****8000" },
      { token: "tok_home_12345678901", name: "妈妈", label: "住宅", maskedNumber: "0108****8888" },
    ],
  });
});
await page.waitForTimeout(300);
check("candidate sheet shown", await page.evaluate(() =>
  !!document.querySelector("#u02phoneCandidates")), true);
check("sheet shows masked numbers", await page.evaluate(() =>
  document.querySelector("#u02phoneCandidates").textContent.includes("138****8000")), true);
check("sheet has no raw number", await page.evaluate(() =>
  document.querySelector("#u02phoneCandidates").textContent.includes("13800138000")), false);
await page.screenshot({ path: path.join(root, "docs/orbit-cinematic-4.2/evidence/phone-candidates.png") });
await page.click('[data-phone-token="tok_mobile_1234567890"]');
await page.waitForTimeout(350);
intents = await posts("capabilityIntent");
check("candidate pick sends token", intents[1] && intents[1].params,
  { name: "妈妈", candidateToken: "tok_mobile_1234567890" });

// 3) Denied result surfaces, does not dial.
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "capabilityResult", capabilityId: "phone.call",
    status: "denied", executed: false, message: "已取消拨打",
  });
});
await page.waitForTimeout(300);
check("denied shown in chat", await page.evaluate(() =>
  document.body.textContent.includes("已取消拨打")), true);

// 4) Emergency number: native rejects, chat explains, nothing dialled.
await send("拨打110");
await page.waitForTimeout(300);
check("emergency blocked message", await page.evaluate(() =>
  document.body.textContent.includes("紧急或付费号码请你自己拨打")), true);

// 5) Normal chat is not intercepted.
const before = (await posts("assistantStream")).length;
await send("今天天气怎么样");
check("normal chat goes to stream", (await posts("assistantStream")).length, before + 1);

// 6) Past-tense mention is not a call intent.
const intentCount = (await posts("capabilityIntent")).length;
await page.evaluate(() => { window.__posts = window.__posts.filter((p) => p.type !== "assistantStream"); });
await send("昨天给妈妈打电话了");
check("past tense not intercepted", (await posts("capabilityIntent")).length, intentCount);

// 7) Dial-without-confirmation toggle: default off, risk sheet on enable,
//    chat copy switches, candidates + emergency block still apply, off restores.
await page.click('#nav [data-go="profile"]');
await page.waitForTimeout(500);
check("toggle row present, default off", await page.evaluate(() => {
  const el = document.querySelector('[data-u02="phone-dial-noconfirm"]');
  return !!el && el.getAttribute("aria-pressed") === "false" &&
    el.textContent.includes("拨打前弹确认框");
}), true);
await page.click('[data-u02="phone-dial-noconfirm"]');
await page.waitForTimeout(350);
check("risk sheet shown before enabling", await page.evaluate(() =>
  document.body.textContent.includes("开启免确认拨打？") &&
  document.body.textContent.includes("可能产生通话费用")), true);
check("not enabled before risk confirm", await page.evaluate(() =>
  !window.__dialNoConfirm), true);
await page.screenshot({ path: path.join(root, "docs/orbit-cinematic-4.2/evidence/phone-dial-noconfirm.png") });
await page.click('#u02phoneNoConfirm [data-u02-prompt="ok"]');
await page.waitForTimeout(400);
check("set enabled sent to native", (await posts("phoneCallSettings"))
  .some((m) => m.action === "set" && m.enabled === true), true);
check("toggle shows on", await page.evaluate(() => {
  const el = document.querySelector('[data-u02="phone-dial-noconfirm"]');
  return !!el && el.getAttribute("aria-pressed") === "true";
}), true);
await page.click('#nav [data-go="assistant"]');
await page.waitForTimeout(400);
await send("给妈妈打电话");
check("no-confirm chat copy", await page.evaluate(() =>
  document.body.textContent.includes("已开启免确认拨打")), true);
// Candidates still disambiguate even with no-confirm on.
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "phoneCandidates", name: "妈妈",
    candidates: [
      { token: "tok_mobile_1234567890", name: "妈妈", label: "手机", maskedNumber: "138****8000" },
      { token: "tok_home_12345678901", name: "妈妈", label: "住宅", maskedNumber: "0108****8888" },
    ],
  });
});
await page.waitForTimeout(300);
check("candidates still shown when no-confirm on", await page.evaluate(() =>
  !!document.querySelector("#u02phoneCandidates")), true);
await page.click('[data-phone-cancel="1"]');
// Emergency still blocked when no-confirm on.
await send("拨打110");
check("emergency still blocked when no-confirm on", await page.evaluate(() =>
  document.body.textContent.includes("紧急或付费号码请你自己拨打")), true);
// Executed result lands in chat with masked number (traceable).
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "capabilityResult", capabilityId: "phone.call",
    status: "executed", executed: true, message: "正在拨打「妈妈」138****8000…",
  });
});
await page.waitForTimeout(300);
check("executed dial shown in chat masked", await page.evaluate(() =>
  document.body.textContent.includes("正在拨打「妈妈」138****8000")), true);
// Turning off needs no risk sheet and restores confirmation copy.
await page.click('#nav [data-go="profile"]');
await page.waitForTimeout(500);
await page.click('[data-u02="phone-dial-noconfirm"]');
await page.waitForTimeout(400);
check("toggle off sent to native", (await posts("phoneCallSettings"))
  .some((m) => m.action === "set" && m.enabled === false), true);
await page.click('#nav [data-go="assistant"]');
await page.waitForTimeout(400);
await send("给妈妈打电话");
check("confirmation copy restored", await page.evaluate(() =>
  document.body.textContent.includes("你批准了我才会拨出")), true);

await browser.close();
console.log(failures ? failures + " FAILURES" : "ALL PASS");
process.exit(failures ? 1 : 0);
