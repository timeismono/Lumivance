// LL4 sheet/modal regression test (isolated TEST data only).
// Guards the MuMu 2026-12-11 diary prompt bug: promptSheet appended its
// .modal to document.body, outside .phone where every LL4 style is scoped,
// so the sheet rendered as raw native controls. Also covers the combined
// diary title+body sheet, todo prompt, chat-history sheet and toast scope.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-sheet-test.mjs
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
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
const shotDir = process.env.LI_EVIDENCE_DIR || path.join(root, "docs/living-light-4/evidence/g02-sheetfix");
fs.mkdirSync(shotDir, { recursive: true });

const projections = {
  today: {
    type: "projection", resource: "today", greeting: "早上好", displayName: "访客",
    dateLabel: "12月11日 · 星期五", authKind: "guest",
    todos: [{ id: "t1", title: "很开心", time: "", note: "", done: true }],
    schedules: [], suggestions: [],
  },
  life: { type: "projection", resource: "life", filters: ["全部"], overview: {}, modules: [] },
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
await page.clock.setFixedTime(new Date("2026-12-11T09:56:00"));
await page.addInitScript((proj) => {
  window.__sent = [];
  window.LumivanceHost = {
    postMessage(raw) {
      let msg = {};
      try { msg = JSON.parse(raw); } catch {}
      window.__sent.push(msg);
      let res = { ok: true, type: "ack" };
      if (msg.type === "queryProjection") res = proj[msg.resource] || { type: "projection", resource: msg.resource };
      else if (msg.type === "personalConfig") res = { ok: true, applied: null, draft: null, items: [] };
      else if (msg.type === "modelCenter") res = { ok: true, data: { system: { id: "minimax", label: "MiniMax", kind: "模型服务", baseUrl: "", hasApiKey: false, enabled: true }, providers: [] } };
      else if (msg.type === "chatHistory" && msg.action === "list") res = { ok: true, items: [{ id: "c1", title: "测试对话", updatedAt: "2026-12-11T09:00:00" }] };
      else if (msg.type === "capabilityIntent" && msg.capabilityId === "diary.create") {
        proj.memory.diaries.push({ id: "d-test", title: msg.params.title, body: msg.params.body, createdAt: "2026-12-11T09:56:00" });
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
const results = [];
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  results.push({ name, actual, expected, ok });
  console.log((ok ? "PASS" : "FAIL"), name, "actual=" + JSON.stringify(actual), "expected=" + JSON.stringify(expected));
}
const cur = () => page.evaluate(() => state.page);
async function click(sel) {
  // Selector click (re-queries): element handles detach when the shell
  // re-renders between query and click (same fix as ll4-nav-test).
  await page.waitForSelector(sel, { timeout: 5000 }).catch(async () => {
    throw new Error("missing element " + sel + " on page " + (await cur()));
  });
  await page.click(sel);
  await page.waitForTimeout(300);
}
const sheetInfo = () => page.evaluate(() => {
  const modal = document.querySelector(".modal");
  if (!modal) return null;
  const sheet = modal.querySelector(".sheet");
  const cs = getComputedStyle(sheet);
  const input = sheet.querySelector("input.input, textarea.input");
  const ics = input ? getComputedStyle(input) : null;
  const btns = [...sheet.querySelectorAll(".actions button")].map((b) => {
    const r = b.getBoundingClientRect();
    return { text: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width), bg: getComputedStyle(b).backgroundColor };
  });
  return {
    parentId: modal.parentElement && modal.parentElement.id,
    inPhone: !!modal.closest(".phone"),
    sheetBg: cs.backgroundColor,
    radiusTop: cs.borderTopLeftRadius,
    titleFont: getComputedStyle(sheet.querySelector("h2")).fontFamily,
    inputBorder: ics && ics.borderTopColor,
    inputRadius: ics && ics.borderTopLeftRadius,
    fields: [...sheet.querySelectorAll("input, textarea")].map((f) => f.id),
    btns,
  };
});

// 1) Today -> 写下今天的一句话 -> diary sheet (title+body in ONE sheet, LL4 styled)
await click('[data-u02="diary-new"]');
let info = await sheetInfo();
check("diary sheet mounted in .phone", [info && info.parentId, info && info.inPhone], ["phone", true]);
check("diary sheet has title+body fields", info && info.fields, ["u02diaryTitle", "u02diaryBody"]);
check("diary sheet top radius 27px", info && info.radiusTop, "27px");
check("diary sheet serif title", /Serif|Songti|Georgia/.test(info.titleFont), true);
check("diary buttons equal width >=48px", info.btns.length === 2 && info.btns[0].w === info.btns[1].w && info.btns.every((b) => b.h >= 48), true);
await page.screenshot({ path: path.join(shotDir, "diary-sheet.png") });

// empty submit: stays open, nothing sent
await click('[data-u02-prompt="ok"]');
check("empty diary keeps sheet open", await page.evaluate(() => !!document.querySelector(".modal")), true);
check("empty diary sends nothing", await page.evaluate(() => window.__sent.filter((m) => m.capabilityId === "diary.create").length), 0);

// fill + submit
await page.fill("#u02diaryTitle", "测试日记标题");
await page.fill("#u02diaryBody", "这是隔离测试数据，验证写日记弹窗。");
await page.screenshot({ path: path.join(shotDir, "diary-sheet-filled.png") });
await click('[data-u02-prompt="ok"]');
check("diary sheet closed after submit", await page.evaluate(() => !!document.querySelector(".modal")), false);
check("diary.create sent once with title+body",
  await page.evaluate(() => window.__sent.filter((m) => m.capabilityId === "diary.create").map((m) => m.params)),
  [{ title: "测试日记标题", body: "这是隔离测试数据，验证写日记弹窗。" }]);

// diary appears in memory (mock host stored it; re-query projection)
await click('#nav [data-go="memory"]');
// Real host pushes projectionDirty after approval execution; simulate that.
await page.evaluate(() => window.__lumivanceOnHostEvent({ type: "projectionDirty", resource: "memory" }));
await page.waitForTimeout(600);
check("diary visible in memory", await page.evaluate(() => document.body.textContent.includes("测试日记标题")), true);
await page.screenshot({ path: path.join(shotDir, "memory-after-diary.png") });

// 2) Cancel does not submit (today entry becomes journal-open once a diary
// exists, so re-enter via the memory page 写日记 button)
await click('[data-u02="diary-new"]');
await page.fill("#u02diaryTitle", "不该提交");
await click('[data-u02-prompt="cancel"]');
check("dirty cancel preserves input until explicit discard", await page.inputValue('#u02diaryTitle'), "不该提交");
await click('[data-li-discard]');
check("cancel closes sheet", await page.evaluate(() => !!document.querySelector(".modal")), false);
check("cancel sends nothing new", await page.evaluate(() => window.__sent.filter((m) => m.capabilityId === "diary.create").length), 1);

// 3) System back closes sheet before navigating
await click('[data-u02="diary-new"]');
check("system back closes diary sheet", await page.evaluate(() => window.lumiBack()), true);
await page.waitForSelector('.modal', { state: 'detached' });
check("sheet gone, still memory", [await page.evaluate(() => !!document.querySelector(".modal")), await cur()], [false, "memory"]);

// 4) Todo prompt: same LL4 sheet
await click('#nav [data-go="today"]');
await click('[data-u02="todo-add"]');
info = await sheetInfo();
check("todo sheet in .phone, single field", [info && info.inPhone, info && info.fields], [true, ["u02promptInput"]]);
check("todo sheet radius/buttons", [info.radiusTop, info.btns.every((b) => b.h >= 48)], ["27px", true]);
await page.screenshot({ path: path.join(shotDir, "todo-sheet.png") });
await page.fill("#u02promptInput", "测试待办");
await click('[data-u02-prompt="ok"]');
check("todo.create sent", await page.evaluate(() => window.__sent.filter((m) => m.capabilityId === "todo.create").map((m) => m.params)), [{ title: "测试待办" }]);

// 5) Chat history sheet in .phone
await click('#nav [data-go="assistant"]');
await click('[data-u02="history"]');
info = await sheetInfo();
check("history sheet in .phone", info && info.inPhone, true);
await page.screenshot({ path: path.join(shotDir, "history-sheet.png") });
check("system back closes history sheet", await page.evaluate(() => window.lumiBack()), true);
await page.waitForSelector('.modal', { state: 'detached' });

// 6) Toast scope: shell toast element lives in .phone
await page.evaluate(() => { if (typeof toast === "function") toast("测试提示"); });
await page.waitForTimeout(200);
check("toast in .phone", await page.evaluate(() => {
  const t = document.getElementById("u02toast");
  return !!(t && t.closest(".phone"));
}), true);
check("no overlay appended to body", await page.evaluate(() =>
  [...document.body.children].filter((e) => e.classList && (e.classList.contains("modal") || e.id === "u02toast")).length), 0);

await browser.close();
console.log(failures === 0 ? "ALL SHEET TESTS PASS (" + results.length + ")" : failures + " SHEET TESTS FAILED");
process.exit(failures === 0 ? 0 : 1);
