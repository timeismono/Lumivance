// Account+password identity page regression (isolated TEST host only).
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-password-test.mjs
import fs from "fs";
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
const evidence = path.join(root, "docs/orbit-cinematic-4.2/evidence");
fs.mkdirSync(evidence, { recursive: true });

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
await page.addInitScript(() => {
  window.__pwCalls = [];
  window.__pwMode = "success"; // success | taken | invalid
  window.LumivanceIdentityHost = {
    postMessage(raw) {
      let msg = {};
      try { msg = JSON.parse(raw); } catch {}
      if (msg.type === "passwordRegister" || msg.type === "passwordLogin") {
        window.__pwCalls.push({ type: msg.type, account: msg.account, hasPassword: !!msg.password, consent: !!msg.consentAccepted });
        const mode = window.__pwMode;
        return new Promise((resolve) =>
          setTimeout(() => {
            if (mode === "taken")
              resolve(JSON.stringify({ type: msg.type + "Result", ok: false, code: "ACCOUNT_TAKEN", message: "该账号已被注册，换一个试试" }));
            else if (mode === "invalid")
              resolve(JSON.stringify({ type: msg.type + "Result", ok: false, code: "INVALID_CREDENTIALS", message: "账号或密码不正确" }));
            else
              resolve(JSON.stringify({ type: msg.type + "Result", ok: true, isNewUser: msg.type === "passwordRegister", kind: "registered", message: msg.type === "passwordRegister" ? "账户已创建，欢迎加入 Lumivance" : "登录成功" }));
          }, 120),
        );
      }
      return Promise.resolve(JSON.stringify({ type: "ack", ok: true }));
    },
  };
});
await page.goto(
  "file://" + path.join(root, "android/app/src/main/assets/identity/index.html") + "?route=password",
);
await page.waitForTimeout(900);

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log((ok ? "PASS" : "FAIL"), name, "actual=" + JSON.stringify(actual), "expected=" + JSON.stringify(expected));
}
const errorText = () => page.evaluate(() => document.querySelector("#error")?.textContent || "");
const calls = () => page.evaluate(() => window.__pwCalls.length);

// Login page renders, password field is masked.
check("login title", await page.evaluate(() => document.querySelector("h2.title")?.textContent), "欢迎回来");
check("password masked", await page.evaluate(() => document.querySelector("#pwPassword")?.type), "password");
await page.screenshot({ path: path.join(evidence, "password-login.png") });

// Weak password blocked client-side, nothing sent to host.
await page.fill("#pwAccount", "tianci_01");
await page.fill("#pwPassword", "short1");
await page.click('button[data-act="pwLogin"]');
await page.waitForTimeout(150);
check("weak password error", (await errorText()).includes("至少 8 位"), true);
check("weak password not sent", await calls(), 0);

// Wrong credentials: generic error, stays on password page.
await page.evaluate(() => { window.__pwMode = "invalid"; });
await page.fill("#pwPassword", "Lumi2026life");
await page.click('button[data-act="pwLogin"]');
await page.waitForTimeout(600);
check("invalid credentials error", (await errorText()).includes("账号或密码不正确"), true);
check("still on password page", await page.evaluate(() => !!document.querySelector("#pwAccount")), true);

// Register: mismatch + consent gates, then success.
await page.click('button[data-act="pwModeRegister"]');
await page.waitForTimeout(200);
check("register title", await page.evaluate(() => document.querySelector("h2.title")?.textContent), "创建你的账号");
await page.fill("#pwAccount", "tianci_01");
await page.fill("#pwPassword", "Lumi2026life");
await page.fill("#pwConfirm", "Lumi2026lifE");
await page.click('button[data-act="pwRegister"]');
await page.waitForTimeout(150);
check("mismatch error", (await errorText()).includes("不一致"), true);
await page.fill("#pwConfirm", "Lumi2026life");
await page.click('button[data-act="pwRegister"]');
await page.waitForTimeout(150);
check("consent error", (await errorText()).includes("同意"), true);
await page.check("#consent");
await page.screenshot({ path: path.join(evidence, "password-register.png") });
await page.evaluate(() => { window.__pwMode = "success"; });
const before = await calls();
await page.click('button[data-act="pwRegister"]');
await page.waitForTimeout(700);
check("register sent once", (await calls()) - before, 1);
check("register success page", await page.evaluate(() => document.body.textContent.includes("验证成功")), true);
check(
  "password never rendered in DOM text",
  await page.evaluate(() => document.body.textContent.includes("Lumi2026life")),
  false,
);

// Welcome offers account entry.
await page.goto(
  "file://" + path.join(root, "android/app/src/main/assets/identity/index.html") + "?route=welcome",
);
await page.waitForTimeout(900);
check(
  "welcome has account entry",
  await page.evaluate(() => document.body.textContent.includes("账号密码登录 / 注册")),
  true,
);

await browser.close();
console.log(failures === 0 ? "ALL PASS" : failures + " FAILURES");
process.exit(failures === 0 ? 0 : 1);
