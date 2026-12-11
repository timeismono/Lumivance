// Orbit Cinematic 4.2 splash/identity orbit tests (isolated TEST host only).
// Usage: NODE_PATH=<dir with playwright-core> node tools/orbit-cinematic-test.mjs [evidenceDir]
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
const evidence = process.argv[2] ||
  path.join(root, "docs/orbit-cinematic-4.2/evidence");
fs.mkdirSync(evidence, { recursive: true });
const exe =
  process.env.CHROME_EXE ||
  "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const pageUrl = (qs) =>
  "file://" + path.join(root, "android/app/src/main/assets/identity/index.html") + qs;

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
let failures = 0;
function check(name, cond, detail = "") {
  if (!cond) failures++;
  console.log(cond ? "PASS" : "FAIL", name, detail);
}

async function newPage(qs, host = true) {
  const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
  if (host) {
    await page.addInitScript(() => {
      window.__hostMsgs = [];
      window.LumivanceIdentityHost = {
        postMessage(raw) {
          let msg = {};
          try { msg = JSON.parse(raw); } catch {}
          window.__hostMsgs.push(msg.type);
          return Promise.resolve(JSON.stringify({ type: "ack", ok: true }));
        },
      };
    });
  }
  await page.goto(pageUrl(qs));
  await page.waitForTimeout(700);
  return page;
}
const state = (page) => page.evaluate(() => window.OrbitCinematic.state());

// ---- Frame-by-frame timeline vs design frames ----
{
  const page = await newPage("?splash=1&ocTest=1");
  const frames = [300, 1050, 1750, 2500, 3450];
  const seen = {};
  for (const t of frames) {
    await page.evaluate((ms) => window.__orbitSeek(ms), t);
    await page.waitForTimeout(120);
    seen[t] = await state(page);
    await page.screenshot({ path: path.join(evidence, `frame-${String(t).padStart(4, "0")}.png`) });
    console.log("frame", t, JSON.stringify({
      coreScale: +seen[t].coreScale.toFixed(3),
      sats: seen[t].sats.map((s) => +s.opacity.toFixed(2)),
      z: seen[t].sats.map((s) => s.z),
      webgl2: seen[t].webgl2, eco: seen[t].eco,
    }));
  }
  check("300ms core is distant point", seen[300].coreScale < 0.25, "scale=" + seen[300].coreScale);
  check("300ms no satellites yet", seen[300].sats.every((s) => s.opacity === 0));
  check("1050ms core approaching", seen[1050].coreScale > 0.5 && seen[1050].coreScale < 1,
    "scale=" + seen[1050].coreScale);
  check("1050ms satellites not entered", seen[1050].sats.every((s) => s.opacity === 0));
  check("1750ms first satellites entering", seen[1750].sats[0].opacity > 0.3 && seen[1750].sats[5].opacity === 0,
    JSON.stringify(seen[1750].sats.map((s) => +s.opacity.toFixed(2))));
  check("2500ms all six in orbit", seen[2500].sats.every((s) => s.opacity > 0.35));
  check("3450ms core full size", Math.abs(seen[3450].coreScale - 1) < 0.01);
  const zs = seen[3450].sats.map((s) => s.z);
  check("3450ms occlusion z-order both sides", zs.includes("1") && zs.includes("4"), zs.join(","));
  const titleOpacity = await page.evaluate(() =>
    parseFloat(document.querySelector(".oc-title").style.opacity || "0"));
  check("3450ms wordmark visible", titleOpacity > 0.9, "opacity=" + titleOpacity);
  // Entrance order at 2000ms: opacity strictly decreases with index (stagger)
  await page.evaluate(() => window.__orbitSeek(2000));
  await page.waitForTimeout(80);
  const mid = await state(page);
  const ops = mid.sats.map((s) => s.opacity);
  check("2000ms staggered entry order", ops.every((v, i) => i === 0 || v <= ops[i - 1] + 0.001),
    ops.map((v) => v.toFixed(2)).join(","));
  await page.close();
}

// ---- Skip -> waiting -> resolve welcome -> login mini orbit, same canvas ----
{
  const page = await newPage("?splash=1");
  await page.evaluate(() => { document.querySelector(".oc-core canvas").dataset.mark = "same"; });
  await page.waitForTimeout(500);
  await page.click(".oc-skip");
  await page.waitForTimeout(300);
  let msgs = await page.evaluate(() => window.__hostMsgs);
  check("skip posts splashDone", msgs.includes("splashDone"), msgs.join(","));
  let st = await state(page);
  check("skip keeps final scene while waiting", st.mode === "splash" && st.splashFinished);
  await page.evaluate(() => window.__orbitResolve("welcome"));
  await page.waitForTimeout(900);
  st = await state(page);
  check("resolve welcome -> hero mode", st.mode === "hero", st.mode);
  await page.screenshot({ path: path.join(evidence, "welcome-hero.png") });
  await page.click('button[data-go="methods"]');
  await page.waitForTimeout(500);
  await page.click('button[data-go="email"]');
  await page.waitForTimeout(900);
  st = await state(page);
  check("login keeps mini orbit", st.mode === "mini", st.mode);
  const sameCanvas = await page.evaluate(() =>
    document.querySelector(".oc-core canvas").dataset.mark === "same");
  check("same Strands canvas across pages (no re-init)", sameCanvas);
  await page.screenshot({ path: path.join(evidence, "login-mini-orbit.png") });
  await page.close();
}

// ---- Reduced motion fast path ----
{
  const page = await newPage("?splash=1&reduce=1");
  await page.waitForTimeout(900);
  const msgs = await page.evaluate(() => window.__hostMsgs);
  const st = await state(page);
  check("reduced motion finishes fast", msgs.includes("splashDone") && st.reduced,
    msgs.join(","));
  await page.close();
}

// ---- Error surface: retry + welcome, no infinite animation ----
{
  const page = await newPage("?splash=1");
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__orbitSkip());
  await page.waitForTimeout(200);
  await page.evaluate(() => window.__orbitResolve("error"));
  await page.waitForTimeout(200);
  const actionsVisible = await page.evaluate(() =>
    document.querySelector(".oc-wait-actions").classList.contains("show"));
  check("error shows retry/welcome actions", actionsVisible);
  await page.click(".oc-retry");
  await page.waitForTimeout(200);
  let msgs = await page.evaluate(() => window.__hostMsgs);
  check("retry posts splashRetry", msgs.includes("splashRetry"), msgs.join(","));
  await page.evaluate(() => window.__orbitResolve("welcome"));
  await page.waitForTimeout(600);
  const st = await state(page);
  check("retry then welcome resolves", st.mode === "hero", st.mode);
  await page.close();
}

// ---- Lock priority: resolve lock hides stage, goes to lock route ----
{
  const page = await newPage("?splash=1");
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__orbitSkip(); window.__orbitResolve("lock"); });
  await page.waitForTimeout(500);
  const st = await state(page);
  const lockText = await page.evaluate(() => document.body.innerText.includes("本机安全锁定"));
  check("lock resolve hides orbit + lock page", st.mode === "hidden" && lockText, st.mode);
  await page.close();
}

// ---- No host: auto transition to welcome ----
{
  const page = await newPage("?splash=1", false);
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__orbitSkip());
  await page.waitForTimeout(700);
  const st = await state(page);
  check("no-host auto welcome", st.mode === "hero", st.mode);
  await page.close();
}

await browser.close();
console.log(failures ? `FAILURES=${failures}` : "ALL PASS");
process.exit(failures ? 1 : 0);
