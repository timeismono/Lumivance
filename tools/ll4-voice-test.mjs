// Voice page cloud/local-ASR fallback Web-layer test (mock host only).
// Verifies: start -> cloud recording state shows finish button + privacy
// note, finish -> transcribing state, engine-not-installed error surfaces.
// Native recording / real transcription is owner-device verified.
// Usage: NODE_PATH=<dir with playwright-core> node tools/ll4-voice-test.mjs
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
      else if (msg.type === "voiceSession" && msg.action === "start") {
        res = { type: "voiceState", state: "listening", reason: "cloud_started", asr: true, tts: false, stub: false, preview: false, mode: "LIVE", audioLevel: 0.4, caption: "我在听…说完点「说完了」（录音发往你电脑上的 Lumivance 本机转写，不保存）", asrAvailable: true, cloudAsr: true, ttsAvailable: true };
      } else if (msg.type === "voiceSession" && msg.action === "finish") {
        res = { type: "voiceState", state: "thinking", reason: "cloud_transcribing", asr: false, tts: false, stub: false, preview: false, mode: "LIVE", audioLevel: 0, caption: "转写中…（你电脑本机识别，首次可能稍慢）", asrAvailable: true, cloudAsr: true, ttsAvailable: true };
      } else if (msg.type === "voiceSession") {
        res = { type: "voiceState", state: "idle", reason: msg.action, asr: false, tts: false, stub: false, preview: false, mode: "LIVE", audioLevel: 0, caption: "语音会话已结束", cloudAsr: true };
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

await page.evaluate(() => { if (typeof goTo === "function") goTo("voice"); });
await page.waitForTimeout(400);
check("voice start button", await page.evaluate(() =>
  !!document.querySelector('[data-u02="voice-start"]')), true);

await page.click('[data-u02="voice-start"]');
await page.waitForTimeout(400);
check("cloud finish button shown", await page.evaluate(() =>
  !!document.querySelector('[data-u02="voice-finish"]')), true);
check("privacy note shown", await page.evaluate(() =>
  document.body.textContent.includes("本机转写，转写后即删除")), true);
check("caption explains finish", await page.evaluate(() =>
  document.body.textContent.includes("说完点「说完了」")), true);
await page.screenshot({ path: path.join(root, "docs/orbit-cinematic-4.2/evidence/voice-local-asr.png") });

// Flicker regression (OPPO A55): 30 cloud_level ticks at native cadence must
// NOT rebuild the page / remount the orb canvas; level updates in place.
const flicker = await page.evaluate(async () => {
  const canvasBefore = document.querySelector(".orbcanvas");
  const screenBefore = document.getElementById("screen").firstElementChild;
  for (let i = 0; i < 30; i++) {
    window.__lumivanceOnHostEvent({
      type: "voiceState", state: "listening", reason: "cloud_level",
      asr: true, tts: false, audioLevel: Math.abs(Math.sin(i * 1.7)),
      cloudAsr: true, caption: "我在听…",
    });
    await new Promise((r) => setTimeout(r, 16));
  }
  return {
    sameCanvas: document.querySelector(".orbcanvas") === canvasBefore,
    sameScreen: document.getElementById("screen").firstElementChild === screenBefore,
    pct: document.getElementById("voiceLevelPct")?.textContent,
    waveTransform: document.getElementById("voiceWave")?.style.transform || "",
  };
});
check("level ticks keep orb canvas (no remount)", flicker.sameCanvas, true);
check("level ticks keep screen DOM (no innerHTML rebuild)", flicker.sameScreen, true);
check("level pct updated in place", /\d+/.test(flicker.pct || ""), true);
check("wave transform updated in place", flicker.waveTransform.includes("scaleY"), true);

await page.click('[data-u02="voice-finish"]');
await page.waitForTimeout(400);
check("finish action posted", await page.evaluate(() =>
  window.__posts.some((p) => p.type === "voiceSession" && p.action === "finish")), true);
check("transcribing caption", await page.evaluate(() =>
  document.body.textContent.includes("转写中")), true);

// Engine-not-installed error surfaces verbatim (install guidance).
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "voiceState", state: "idle", reason: "cloud_transcribe_failed",
    asr: false, tts: false, audioLevel: 0, cloudAsr: true,
    caption: "本机语音识别引擎未安装。在电脑上运行：powershell -File D:\\Lumivance\\scripts\\install-asr.ps1",
  });
});
await page.waitForTimeout(300);
check("install hint shown", await page.evaluate(() =>
  document.body.textContent.includes("install-asr.ps1")), true);

// Turn recovery (OPPO A55 stuck-THINKING regression): speaking via server
// TTS, then finishTurn back to listening; a synthesis failure also exits
// to listening with the reply text visible, never stuck on thinking.
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "voiceState", state: "speaking", reason: "server_tts_playing",
    asr: false, tts: true, audioLevel: 0, cloudAsr: true, ttsAvailable: true,
    caption: "1 加 1 等于 2。",
  });
});
await page.waitForTimeout(300);
check("speaking title shown", await page.evaluate(() =>
  document.body.textContent.includes("我在说")), true);
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "voiceState", state: "listening", reason: "server_tts_done",
    asr: true, tts: false, audioLevel: 0.2, cloudAsr: true, ttsAvailable: true,
    caption: "我在听…说完点「说完了」",
  });
});
await page.waitForTimeout(300);
check("recovers to listening after speaking", await page.evaluate(() =>
  document.body.textContent.includes("我在听") &&
  !document.body.textContent.includes("想一想")), true);
await page.evaluate(() => {
  window.__lumivanceOnHostEvent({
    type: "voiceState", state: "listening", reason: "server_tts_failed",
    asr: true, tts: false, audioLevel: 0.2, cloudAsr: true, ttsAvailable: true,
    caption: "1 加 1 等于 2。 （朗读失败：服务端语音合成引擎未安装）",
  });
});
await page.waitForTimeout(300);
check("tts failure shows reply and recovers", await page.evaluate(() =>
  document.body.textContent.includes("朗读失败") &&
  !document.body.textContent.includes("想一想")), true);

await browser.close();
console.log(failures ? `VOICE_TEST_FAIL ${failures}` : "VOICE_TEST_ALL_PASS");
process.exit(failures ? 1 : 0);
