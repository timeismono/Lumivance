// LL4 visual comparison harness (isolated TEST data only — never real user data).
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-screenshot.mjs [outDir] [width]
// Renders the prototype HTML and the implementation (living/index.html + injected
// engine CSS/JS + living-shell.js, same order as HybridActivity) at the same
// viewport and screenshots each of the 16 LL4 routes.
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
const outDir = process.argv[2] || path.join(root, "docs/living-light-4/evidence");
const width = Number(process.argv[3] || 400);
const height = 858;
const exe =
  process.env.CHROME_EXE ||
  "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";

const routes = [
  ["today", "today"], ["life", "life"], ["assistant", "assistant"], ["memory", "memory"],
  ["me", "profile"], ["voice", "voice"], ["agent", "agent"], ["studio", "studio"],
  ["module", "module"], ["appearance", "appearance"], ["layout", "layout"],
  ["privacy", "privacy"], ["model", "modelCenter"], ["welcome", "welcome"],
  ["journal", "journal"], ["schedule", "schedule"],
];

// Isolated test projections (shape mirrors ShellProjections; content is test data).
const projections = {
  today: {
    type: "projection", resource: "today", greeting: "早上好", displayName: "访客",
    dateLabel: "12月11日 · 星期五", authKind: "guest",
    todos: [
      { id: "t1", title: "整理本周计划", time: "09:30", note: "个人 · 30 分钟", done: false },
      { id: "t2", title: "与家人一起散步", time: "14:00", note: "生活 · 45 分钟", done: false },
    ],
    schedules: [], suggestions: [],
  },
  life: {
    type: "projection", resource: "life",
    filters: ["全部", "家庭", "健康", "兴趣", "私人"],
    overview: { note: "预算进度仅在有真实财务数据时显示；当前不展示演示金额" },
    modules: [
      { moduleId: "calendar", title: "日程与待办", icon: "calendar", availability: "available", version: "local-1", ownerScope: "personal", displayConfig: { category: "日程", subtitle: "今天 · 2 件未完成" } },
      { moduleId: "wallet", title: "生活记账", icon: "wallet", availability: "available", version: "local-1", ownerScope: "personal", displayConfig: { category: "财务", subtitle: "尚无记账" } },
      { moduleId: "heart", title: "健康记录", icon: "heart", availability: "available", version: "local-1", ownerScope: "personal", displayConfig: { category: "健康", subtitle: "尚无指标" } },
      { moduleId: "test-module", title: "测试模块", icon: "grid", availability: "available", version: "user-local", ownerScope: "user_module", displayConfig: { category: "私人", subtitle: "个人模块 · active" } },
    ],
  },
  memory: {
    type: "projection", resource: "memory", longTermEnabled: false, longTerm: [], album: [],
    diaries: [
      { id: "d1", title: "周末的小确幸", body: "风很轻，阳光刚好。", kind: "user_diary", createdAt: "2026-12-06T09:00:00" },
      { id: "d2", title: "给自己的一封信", body: "慢一点，也没关系。", kind: "user_diary", createdAt: "2026-12-03T09:00:00" },
    ],
  },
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

// ---- prototype ----
{
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
  await page.clock.setFixedTime(new Date("2026-12-11T09:41:00"));
  await page.goto("file://" + path.join(root, "docs/living-light-4/design-quiet-intelligence/Lumivance-LL4.html"));
  await page.waitForTimeout(700);
  fs.mkdirSync(path.join(outDir, "prototype"), { recursive: true });
  for (const [name] of routes) {
    await page.evaluate((r) => { if (typeof go === "function") go(r); }, name);
    await page.waitForTimeout(400);
    const el = await page.$(".app");
    if (el) await el.screenshot({ path: path.join(outDir, "prototype", name + ".png") });
  }
  await page.close();
}

// ---- implementation ----
{
  const page = await browser.newPage({ viewport: { width, height } });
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
        return Promise.resolve(JSON.stringify(res));
      },
    };
  }, projections);
  await page.goto("file://" + path.join(root, "android/app/src/main/assets/living/index.html"));
  await page.waitForTimeout(300);
  const cssFiles = [
    "living/lumi-engine/strands.css", "living/lumi-engine/electric-border.css",
    "living/lumi-engine/lumi-surface.css", "living/u07-polish.css", "living/ll4.css",
  ];
  const css = cssFiles.map((f) => fs.readFileSync(path.join(root, "android/app/src/main/assets", f), "utf8")).join("\n");
  await page.evaluate((cssText) => {
    const s = document.createElement("style");
    s.id = "lumi-engine-css";
    s.textContent = cssText;
    document.head.appendChild(s);
  }, css);
  const engine = fs.readFileSync(path.join(root, "android/app/src/main/assets/living/lumi-engine/lumi-bundle.js"), "utf8");
  await page.evaluate(engine);
  const shell = fs.readFileSync(path.join(root, "android/app/src/main/assets/living/living-shell.js"), "utf8");
  await page.evaluate("(function(){\n" + shell + "\n})();");
  await page.waitForTimeout(1200);
  fs.mkdirSync(path.join(outDir, "implementation"), { recursive: true });
  const report = [];
  for (const [name, impl] of routes) {
    await page.evaluate((r) => { if (typeof goTo === "function") goTo(r); }, impl);
    if (name === "module") {
      await page.evaluate(() => { if (typeof goTo === "function") goTo("life"); });
      await page.waitForTimeout(300);
      await page.evaluate(() => {
        const b = document.querySelector('[data-module="test-module"]');
        if (b) b.click();
      });
    }
    await page.waitForTimeout(500);
    if (name === "model") {
      await page.evaluate(() => {
        const b = document.querySelector('[data-u02="model-refresh"]');
        if (b) b.click();
      });
      await page.waitForTimeout(400);
    }
    const el = await page.$(".phone");
    const file = path.join(outDir, "implementation", name + ".png");
    if (el) await el.screenshot({ path: file });
    const info = await page.evaluate(() => {
      const phone = document.querySelector(".phone");
      const screen = document.querySelector(".screen");
      return {
        page: window.state && state.page,
        overflowX: screen ? screen.scrollWidth > screen.clientWidth + 1 : null,
        text: phone ? phone.innerText.replace(/\s+/g, " ").slice(0, 160) : "",
      };
    });
    report.push({ route: name, impl, ...info });
    console.log(name, JSON.stringify(info));
  }
  fs.writeFileSync(path.join(outDir, "implementation/report.json"), JSON.stringify(report, null, 2));
  await page.close();
}
await browser.close();
console.log("done ->", outDir);
