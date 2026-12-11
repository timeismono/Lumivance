// Identity-center back regression test (isolated TEST data only).
// Bug (MuMu 2026-12-11): 我的身份 top-left arrow routed to welcome/login
// (topbar back target was hardcoded 'welcome'; native system-back fallback
// also went to welcome for every unlisted route). Entered from the app
// shell (我的/设置), back must close the identity surface and return to the
// previous app page without clearing the session.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-identity-back-test.mjs
// Real path: identity/index.html exactly as in the APK; host bridge is a
// mock capturing postHost messages (closeIdentity = native finish()).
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
const entry = "file://" + path.join(root, "android/app/src/main/assets/identity/index.html");

let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log("PASS", name); }
  else { fail++; console.log("FAIL", name, extra); }
}

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });

async function openPage(query) {
  const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
  await page.addInitScript(() => {
    window.__hostMsgs = [];
    window.LumivanceIdentityHost = {
      postMessage(raw) {
        let msg = {};
        try { msg = JSON.parse(raw); } catch {}
        window.__hostMsgs.push(msg.type);
        const replies = {
          getProfile: { ok: true, kind: "guest", displayName: "测试访客", authMethods: [] },
          identityState: { localLock: "DISABLED" },
          listSessions: { ok: true, sessions: [] },
          securityEvents: { ok: true, items: [] },
        };
        return Promise.resolve(JSON.stringify(replies[msg.type] || { ok: true, type: "ack" }));
      },
    };
  });
  await page.goto(entry + query);
  await page.waitForTimeout(350);
  return page;
}
const msgs = (page) => page.evaluate(() => window.__hostMsgs.slice());
const bodyText = (page) => page.evaluate(() => document.body.innerText);

// --- Entered from app shell: 我的 -> 身份中心 ---
{
  const page = await openPage("?route=identity&from=app");
  check("identity center renders", (await bodyText(page)).includes("我的身份"));
  await page.click(".top .back");
  await page.waitForTimeout(150);
  const m = await msgs(page);
  check("arrow asks host to close (return to previous page)", m.includes("closeIdentity"), m.join(","));
  check("arrow does not route to welcome/login", (await bodyText(page)).includes("我的身份"));
  check("arrow does not logout / clear session", !m.includes("logout"), m.join(","));

  // System back uses the same map via window.__identityBack (native contract).
  const handled = await page.evaluate(() => window.__identityBack());
  await page.waitForTimeout(100);
  const m2 = await msgs(page);
  check("system back handled in page", handled === true);
  check("system back also closes to previous page", m2.filter((t) => t === "closeIdentity").length === 2, m2.join(","));
  check("system back does not route to welcome/login", (await bodyText(page)).includes("我的身份"));

  // Sub-page: security -> back -> identity center (not welcome).
  await page.evaluate(() => window.__identityGo("security"));
  await page.waitForTimeout(150);
  check("security sub-page renders", (await bodyText(page)).includes("账户安全"));
  await page.click(".top .back");
  await page.waitForTimeout(150);
  check("sub-page arrow returns to identity center", (await bodyText(page)).includes("我的身份"));
  await page.evaluate(() => window.__identityGo("devices"));
  await page.waitForTimeout(150);
  const handled2 = await page.evaluate(() => window.__identityBack());
  await page.waitForTimeout(150);
  check("sub-page system back returns to identity center", handled2 === true && (await bodyText(page)).includes("我的身份"));
  await page.close();
}

// --- Login flow (no from=app): welcome back behaviour unchanged ---
{
  const page = await openPage("");
  check("welcome renders in login flow", (await bodyText(page)).includes("生活，本就"));
  const handled = await page.evaluate(() => window.__identityBack());
  check("welcome system back not handled (host finishes)", handled === false);
  await page.evaluate(() => window.__identityGo("password"));
  await page.waitForTimeout(150);
  await page.click(".top .back");
  await page.waitForTimeout(150);
  check("password arrow returns to welcome", (await bodyText(page)).includes("生活，本就"));
  const m = await msgs(page);
  check("login flow never sends closeIdentity", !m.includes("closeIdentity"), m.join(","));
  await page.close();
}

await browser.close();
console.log(`\nidentity-back: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
