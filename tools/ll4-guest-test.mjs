// Guest-entry single-flight regression (isolated TEST host only).
// Guards the MuMu 2026-12-11 bug: repeat taps queued multiple guestEnter
// requests, each minting/overwriting a guest session, and the success
// reply raced Activity finish — 身份已就绪 and 访客会话创建失败 together.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-guest-test.mjs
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

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
await page.addInitScript(() => {
  window.__guestCalls = 0;
  window.__guestMode = "success"; // success | fail | lock
  window.LumivanceIdentityHost = {
    postMessage(raw) {
      let msg = {};
      try { msg = JSON.parse(raw); } catch {}
      if (msg.type === "guestEnter") {
        window.__guestCalls++;
        const mode = window.__guestMode;
        return new Promise((resolve) =>
          setTimeout(() => {
            if (mode === "success")
              resolve(JSON.stringify({ type: "guestResult", ok: true, source: "server", allowLocal: true, message: "访客空间已就绪" }));
            else if (mode === "lock")
              resolve(JSON.stringify({ type: "error", ok: false, code: "LOCAL_LOCK_REQUIRED", message: "请先解锁生活空间" }));
            else
              resolve(JSON.stringify({ type: "guestResult", ok: false, allowLocal: false, message: "访客空间暂时没创建成功，请再试一次" }));
          }, 250),
        );
      }
      return Promise.resolve(JSON.stringify({ type: "ack", ok: true }));
    },
  };
});
await page.goto(
  "file://" + path.join(root, "android/app/src/main/assets/identity/index.html") + "?route=guest",
);
await page.waitForTimeout(800);

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log((ok ? "PASS" : "FAIL"), name, "actual=" + JSON.stringify(actual), "expected=" + JSON.stringify(expected));
}
const guestBtn = () => page.$('button[data-act="guestEnter"]');
const toastText = () =>
  page.evaluate(() => document.querySelector(".toast")?.textContent || "");

// 1) Five rapid taps send exactly one guestEnter; button disabled meanwhile.
for (let i = 0; i < 5; i++) {
  const b = await guestBtn();
  if (b) await b.click({ force: true }).catch(() => {});
}
await page.waitForTimeout(100);
check("button disabled while entering", await page.evaluate(() =>
  document.querySelector('button[data-act="guestEnter"]')?.disabled), true);
check("button busy label", await page.evaluate(() =>
  document.querySelector('button[data-act="guestEnter"]')?.textContent.includes("正在进入")), true);
await page.waitForTimeout(500);
check("five taps -> one guestEnter", await page.evaluate(() => window.__guestCalls), 1);
check("success toast, no failure", await toastText(), "访客空间已就绪");
check("stays busy after success (host navigates)", await page.evaluate(() =>
  document.querySelector('button[data-act="guestEnter"]')?.disabled), true);

// 2) Failure restores the button and allows retry.
await page.reload();
await page.waitForTimeout(800);
await page.evaluate(() => { window.__guestMode = "fail"; });
await (await guestBtn()).click();
await page.waitForTimeout(600);
check("failure toast human", await toastText(), "访客空间暂时没创建成功，请再试一次");
check("button restored after failure", await page.evaluate(() =>
  document.querySelector('button[data-act="guestEnter"]')?.disabled), false);
await page.evaluate(() => { window.__guestMode = "success"; });
await (await guestBtn()).click();
await page.waitForTimeout(600);
check("retry after failure succeeds", await toastText(), "访客空间已就绪");
check("retry sent second guestEnter", await page.evaluate(() => window.__guestCalls), 2);

// 3) Local lock goes to lock route, not a failure toast on guest page.
await page.reload();
await page.waitForTimeout(800);
await page.evaluate(() => { window.__guestMode = "lock"; });
await (await guestBtn()).click();
await page.waitForTimeout(600);
check("lock route shown", await page.evaluate(() =>
  document.body.textContent.includes("本机安全锁定")), true);
check("lock toast", await toastText(), "请先解锁生活空间");

await browser.close();
console.log(failures === 0 ? "ALL PASS" : failures + " FAILURES");
process.exit(failures === 0 ? 0 : 1);
