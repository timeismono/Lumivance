import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { LocalAsrEngine } from './local-asr';

function fakeEngineScript(body: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'lumi-asr-'));
  const path = join(dir, 'engine.py');
  writeFileSync(path, body);
  return path;
}

const audio = {
  data: Buffer.from([1, 2, 3]),
  filename: 'voice.m4a',
  contentType: 'audio/mp4',
};

describe('LocalAsrEngine (mock engine process)', () => {
  it('transcribes via resident engine JSON lines', async () => {
    const script = fakeEngineScript(
      [
        'import sys, json',
        'print(json.dumps({"id": None, "ok": True, "ready": True, "model": "small"}), flush=True)',
        'for line in sys.stdin:',
        '    req = json.loads(line)',
        '    print(json.dumps({"id": req["id"], "ok": True, "text": "给妈妈打电话"}, ensure_ascii=False), flush=True)',
      ].join('\n'),
    );
    const engine = new LocalAsrEngine({ scriptPath: script, pythonBin: 'python3' });
    await expect(engine.transcribe(audio)).resolves.toBe('给妈妈打电话');
    await expect(engine.transcribe(audio)).resolves.toBe('给妈妈打电话');
  });

  it('reports ENGINE_NOT_INSTALLED with install hint', async () => {
    const script = fakeEngineScript(
      'import json; print(json.dumps({"id": None, "ok": False, "fatal": "ENGINE_NOT_INSTALLED", "error": "no module"}), flush=True)',
    );
    const engine = new LocalAsrEngine({ scriptPath: script, pythonBin: 'python3' });
    await expect(engine.transcribe(audio)).rejects.toMatchObject({
      code: 'ASR_ENGINE_NOT_INSTALLED',
    });
  });
});
