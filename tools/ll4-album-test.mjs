// LL4 album upload regression test (isolated TEST data only).
// Mock host stands in for the native picker/store: album pick injects two
// generated test images and fires the same host events HybridActivity sends
// (album/imported + projectionDirty). Native picker/file storage itself is
// BLOCKED here (no JDK/MuMu) and must be verified by the owner on MuMu.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-album-test.mjs
import path from "path";
import fs from "fs";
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
const shotDir = path.join(root, "docs/living-light-4/evidence/g02-album");
fs.mkdirSync(shotDir, { recursive: true });

function testImage(c1, c2, label) {
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='800' height='600'>` +
    `<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>` +
    `<stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs>` +
    `<rect width='800' height='600' fill='url(#g)'/>` +
    `<circle cx='620' cy='140' r='70' fill='#fff8e6' opacity='0.9'/>` +
    `<path d='M0 470 L240 300 L430 430 L600 320 L800 460 L800 600 L0 600 Z' fill='#183b34' opacity='0.55'/>` +
    `<text x='36' y='556' font-size='34' fill='#ffffff' font-family='sans-serif'>${label}</text></svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

const projections = {
  today: {
    type: "projection", resource: "today", greeting: "早上好", displayName: "访客",
    dateLabel: "12月11日 · 星期五", authKind: "guest", todos: [], schedules: [], suggestions: [],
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
const testPhotos = [
  {
    id: "11111111-1111-4111-8111-111111111111", caption: "测试照片一.jpg",
    createdAt: Date.parse("2026-12-11T09:00:00"), width: 800, height: 600, size: 12345,
    thumbUrl: testImage("#7fb069", "#28594a", "TEST 1"), fullUrl: testImage("#7fb069", "#28594a", "TEST 1"),
    kind: "album_photo",
  },
  {
    id: "22222222-2222-4222-8222-222222222222", caption: "测试照片二.jpg",
    createdAt: Date.parse("2026-12-10T18:30:00"), width: 800, height: 600, size: 23456,
    thumbUrl: testImage("#e7c0ac", "#8b5e3c", "TEST 2"), fullUrl: testImage("#e7c0ac", "#8b5e3c", "TEST 2"),
    kind: "album_photo",
  },
];

const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 400, height: 858 } });
await page.clock.setFixedTime(new Date("2026-12-11T10:05:00"));
await page.addInitScript(({ proj, photos }) => {
  window.__sent = [];
  window.LumivanceHost = {
    postMessage(raw) {
      let msg = {};
      try { msg = JSON.parse(raw); } catch {}
      window.__sent.push(msg);
      let res = { ok: true, type: "ack" };
      if (msg.type === "queryProjection") res = proj[msg.resource] || { type: "projection", resource: msg.resource };
      else if (msg.type === "personalConfig") res = { ok: true, applied: null, draft: null, items: [] };
      else if (msg.type === "album" && msg.action === "pick") {
        res = { ok: true, type: "album", status: "opening_picker" };
        setTimeout(() => {
          proj.memory.album = photos.slice();
          if (window.__lumivanceOnHostEvent) {
            window.__lumivanceOnHostEvent({ type: "album", ok: true, status: "imported", imported: 2, skipped: 0, errors: [] });
            window.__lumivanceOnHostEvent({ type: "projectionDirty", resource: "memory" });
          }
        }, 50);
      } else if (msg.type === "album" && msg.action === "delete") {
        const before = proj.memory.album.length;
        proj.memory.album = proj.memory.album.filter((a) => a.id !== msg.id);
        res = { ok: proj.memory.album.length < before, type: "album", deleted: proj.memory.album.length < before };
        setTimeout(() => {
          if (window.__lumivanceOnHostEvent) {
            window.__lumivanceOnHostEvent({ type: "projectionDirty", resource: "memory" });
          }
        }, 50);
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
}, { proj: projections, photos: testPhotos });
await page.goto("file://" + path.join(root, "android/app/src/main/assets/living/index.html"));
await page.waitForTimeout(1500);

let failures = 0;
function check(name, actual, expected) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log((ok ? "PASS" : "FAIL"), name, "actual=" + JSON.stringify(actual), "expected=" + JSON.stringify(expected));
}
const cur = () => page.evaluate(() => state.page);
async function click(sel) {
  await page.waitForSelector(sel, { timeout: 5000 }).catch(() => {
    throw new Error("missing element " + sel + " on page " + "unknown");
  });
  await page.click(sel);
  await page.waitForTimeout(350);
}
const sentTypes = () => page.evaluate(() => window.__sent.map((m) => m.type + (m.action ? "/" + m.action : "")));

// 1) Memory -> album tab -> LL4 empty state with upload entry
await click('#nav [data-go="memory"]');
await click('[data-u02="memory-tab"][data-tab="相册"]');
let empty = await page.evaluate(() => {
  const e = document.querySelector(".q-album-empty");
  const btn = document.querySelector('[data-u02="album-upload"]');
  const r = btn && btn.getBoundingClientRect();
  return {
    hasEmpty: !!e,
    title: e && e.querySelector("h3").textContent,
    uploadH: r && Math.round(r.height),
    thumbs: document.querySelectorAll(".q-photo").length,
  };
});
check("album empty state with upload entry", [empty.hasEmpty, empty.title, empty.thumbs], [true, "还没有照片", 0]);
check("upload button touch target >=48", empty.uploadH >= 48, true);
await page.screenshot({ path: path.join(shotDir, "album-empty.png") });

// 2) Upload -> mock picker injects 2 photos -> thumbnail grid
await click('[data-u02="album-upload"]');
await page.waitForTimeout(500);
let grid = await page.evaluate(() => {
  const photos = [...document.querySelectorAll(".q-photo")];
  const img = photos[0] && photos[0].querySelector("img");
  const r = photos[0] && photos[0].getBoundingClientRect();
  return {
    count: photos.length,
    imgLoaded: !!(img && img.complete && img.naturalWidth > 0),
    square: r ? Math.abs(r.width - r.height) < 2 : false,
    radius: photos[0] && getComputedStyle(photos[0]).borderTopLeftRadius,
    note: (document.querySelector(".q-album-note") || {}).textContent || "",
  };
});
check("grid shows 2 thumbnails", grid.count, 2);
check("thumbnail image loaded, square, LL4 radius", [grid.imgLoaded, grid.square, grid.radius], [true, true, "16px"]);
check("privacy note present", grid.note.includes("不会自动发给 AI"), true);
check("album pick sent to host", (await sentTypes()).includes("album/pick"), true);
await page.screenshot({ path: path.join(shotDir, "album-grid.png") });

// 3) Open preview -> back closes preview first, stays on memory
await click(".q-photo");
let preview = await page.evaluate(() => {
  const m = document.querySelector("#u02albumPreview");
  const img = m && m.querySelector(".q-photostage img");
  return {
    open: !!m,
    inPhone: !!(m && m.closest(".phone")),
    imgLoaded: !!(img && img.complete && img.naturalWidth > 0),
    caption: m && m.querySelector(".q-photometa b").textContent,
    deleteText: m && m.querySelector('[data-album="delete"]').textContent.trim(),
  };
});
check("preview opens in .phone with full image", [preview.open, preview.inPhone, preview.imgLoaded], [true, true, true]);
check("preview caption + delete entry", [preview.caption, preview.deleteText.includes("删除照片")], ["测试照片一.jpg", true]);
await page.screenshot({ path: path.join(shotDir, "album-preview.png") });
let backHandled = await page.evaluate(() => window.lumiBack());
await page.waitForTimeout(300);
check("system back closes preview, stays on memory",
  [backHandled, await page.evaluate(() => !!document.querySelector("#u02albumPreview")), await cur()],
  [true, false, "memory"]);

// 4) Delete with two-step confirm -> one left; delete last -> empty state returns
await click(".q-photo");
await click('[data-album="delete"]');
let confirmText = await page.evaluate(() =>
  document.querySelector('[data-album="delete"]').textContent.trim());
check("delete asks for confirmation first", confirmText.includes("确认删除"), true);
check("photo still present before confirm", await page.evaluate(() => document.querySelectorAll(".q-photo").length), 2);
await click('[data-album="delete"]');
await page.waitForTimeout(500);
check("after delete one thumbnail remains", await page.evaluate(() => document.querySelectorAll(".q-photo").length), 1);
check("album delete sent to host", (await sentTypes()).includes("album/delete"), true);
await click(".q-photo");
await click('[data-album="delete"]');
await click('[data-album="delete"]');
await page.waitForTimeout(500);
check("empty state returns after deleting all",
  await page.evaluate(() => !!document.querySelector(".q-album-empty")), true);
await page.screenshot({ path: path.join(shotDir, "album-after-delete.png") });

// 5) Assistant attachment flow regression (separate picker contract)
await click('#nav [data-go="assistant"]');
await click('[data-u02="attach"]');
check("assistant attach still sends pickAttachment", (await sentTypes()).includes("pickAttachment"), true);
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "attachment", ok: true, status: "selected",
    attachment: { name: "测试附件.jpg", mime: "image/jpeg", size: 1024 },
  });
});
await page.waitForTimeout(300);
let toastText = await page.evaluate(() => (document.getElementById("u02toast") || {}).textContent || "");
check("attachment selected toast keeps BLOCKED honesty", toastText.includes("BLOCKED"), true);

// 6) Widths: album grid no horizontal overflow
await click('#nav [data-go="memory"]');
await click('[data-u02="album-upload"]');
await page.waitForTimeout(500);
for (const w of [320, 360, 390, 430]) {
  await page.setViewportSize({ width: w, height: 858 });
  await page.waitForTimeout(250);
  const overflow = await page.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 ||
    document.body.scrollWidth > document.documentElement.clientWidth + 1);
  check("no horizontal overflow at " + w, overflow, false);
}

await browser.close();
console.log(failures === 0 ? "ALBUM TEST ALL PASS" : `ALBUM TEST ${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
