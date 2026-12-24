// Run with NODE_PATH pointing to playwright-core and CHROME_EXE to Chromium.
import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 400, height: 858 } });

try {
  await page.addInitScript(() => {
    window.__posts = [];
    window.__historyFail = false;
    window.LumivanceHost = {
      postMessage(raw) {
        const msg = JSON.parse(raw);
        window.__posts.push(msg);
        let response = { ok: true, type: "ack" };
        if (msg.type === "queryProjection") response = { type: "projection", resource: msg.resource };
        if (msg.type === "chatHistory") {
          response = window.__historyFail ? { ok: false } :
            msg.action === "list" ? { ok: true, items: [{ id: "one", title: "Earlier" }] } :
            msg.action === "open" ? { ok: true, messages: [] } : { ok: true };
        }
        if (typeof msg.replyId === "number") {
          response.replyId = msg.replyId;
          setTimeout(() => window.LumivanceHost.onmessage?.({ data: JSON.stringify(response) }), 0);
        }
      },
    };
  });
  await page.goto(pathToFileURL(path.join(root, "android/app/src/main/assets/living/index.html")).href);
  await page.waitForSelector('#nav [data-go="assistant"]');
  await page.click('#nav [data-go="assistant"]');
  await page.waitForSelector("#chatbox");

  async function send(text) {
    await page.fill("#chatbox", text);
    await page.locator('[data-u02="send"]').click();
    await page.waitForFunction(() => window.__posts.some(p => p.type === "assistantStream" && p.text));
    return page.evaluate(() => window.__posts.filter(p => p.type === "assistantStream" && p.text).at(-1).requestId);
  }
  async function finish(phase, requestId) {
    await page.evaluate(({ phase, requestId }) => window.__lumivanceOnHostEvent({
      type: "assistantStream", phase, requestId, reply: "完成", message: "timeout",
    }), { phase, requestId });
  }
  for (const phase of ["done", "error", "cancelled"]) {
    const requestId = await send("问题 " + phase);
    assert.equal(await page.locator("#chatbox").inputValue(), "", "sent text is cleared");
    await page.fill("#chatbox", "下一条草稿 👋");
    await page.evaluate(() => document.getElementById("chatbox").setSelectionRange(1, 4));
    await finish(phase, requestId);
    const input = await page.evaluate(() => {
      const el = document.getElementById("chatbox");
      return { value: el.value, start: el.selectionStart, end: el.selectionEnd, focused: document.activeElement === el };
    });
    assert.deepEqual(input, { value: "下一条草稿 👋", start: 1, end: 4, focused: true }, phase);
  }

  await page.evaluate(() => { window.__historyFail = true; });
  await page.locator('#topbar [data-u02="chat-new"]').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator("#chatbox").inputValue(), "下一条草稿 👋", "failed new chat retains draft");
  await page.evaluate(() => { window.__historyFail = false; });
  await page.locator('#topbar [data-u02="chat-new"]').click();
  await page.waitForFunction(() => document.getElementById("chatbox").value === "");
  assert.equal(await page.locator("#chatbox").inputValue(), "", "new chat clears draft");
  await page.fill("#chatbox", "旧对话中的草稿");
  await page.locator('[data-u02="history"]').click();
  await page.locator(".sheet-listitem").click();
  await page.waitForFunction(() => document.getElementById("chatbox").value === "");
  assert.equal(await page.locator("#chatbox").inputValue(), "", "opening history clears draft");
  const sent = await page.evaluate(() => window.__posts.filter(p => p.type === "assistantStream" && p.text).map(p => p.text));
  assert.deepEqual(sent, ["问题 done", "问题 error", "问题 cancelled"], "draft is never sent automatically");
  console.log("PASS stream completion, error, cancellation, focus, selection, send and new chat");
} finally {
  await browser.close();
}
