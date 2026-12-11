import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { cleanSpeechText, LocalTtsEngine } from './local-tts';

function fakeEngineScript(body: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'lumi-tts-'));
  const path = join(dir, 'engine.py');
  writeFileSync(path, body);
  return path;
}

describe('LocalTtsEngine (mock engine process)', () => {
  it('synthesizes via resident engine JSON lines', async () => {
    const script = fakeEngineScript(
      [
        'import sys, json, base64',
        'print(json.dumps({"id": None, "ok": True, "ready": True, "voice": "zh-CN-XiaoxiaoNeural"}), flush=True)',
        'for line in sys.stdin:',
        '    req = json.loads(line)',
        '    assert req["voice"] == "zh-CN-XiaoxiaoNeural"',
        '    assert "**" not in req["text"]',
        '    print(json.dumps({"id": req["id"], "ok": True, "format": "mp3", "audioBase64": base64.b64encode(b"ID3fake").decode()}), flush=True)',
      ].join('\n'),
    );
    const engine = new LocalTtsEngine({ scriptPath: script, pythonBin: 'python3' });
    const first = await engine.synthesize('1 加 1 等于 **2**。');
    expect(first.audio.toString()).toBe('ID3fake');
    expect(first.voice).toBe('zh-CN-XiaoxiaoNeural');
    const second = await engine.synthesize('你好');
    expect(second.audio.toString()).toBe('ID3fake');
  });

  it('reports TTS_ENGINE_NOT_INSTALLED with install hint', async () => {
    const script = fakeEngineScript(
      'import json; print(json.dumps({"id": None, "ok": False, "fatal": "ENGINE_NOT_INSTALLED", "error": "no module"}), flush=True)',
    );
    const engine = new LocalTtsEngine({ scriptPath: script, pythonBin: 'python3' });
    await expect(engine.synthesize('你好')).rejects.toMatchObject({
      code: 'TTS_ENGINE_NOT_INSTALLED',
    });
  });

  it('rejects empty text and strips markdown', async () => {
    const engine = new LocalTtsEngine({ scriptPath: '/nonexistent.py', pythonBin: 'python3' });
    await expect(engine.synthesize('  **  ')).rejects.toMatchObject({
      code: 'TTS_TEXT_EMPTY',
    });
    expect(cleanSpeechText('# 标题\n- **重点** `code`')).toBe('标题 重点 code');
    expect(cleanSpeechText('x'.repeat(900)).length).toBe(800);
  });
});
