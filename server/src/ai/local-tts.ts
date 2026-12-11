/**
 * Local-server TTS engine manager (edge-tts resident child process).
 *
 * Phones without a system TTS engine (owner's OPPO A55) cannot speak
 * replies. Synthesis runs on the same PC as this server via the free
 * Microsoft Edge speech service: no API key or quota, but the reply text
 * is sent to that service to be spoken. Audio returns in memory and is
 * discarded after playback; text is never logged.
 *
 * Install: powershell -File scripts\install-tts.ps1
 * Env: LUMIVANCE_TTS_PYTHON (interpreter; falls back to
 *      LUMIVANCE_ASR_PYTHON), LUMIVANCE_TTS_VOICE (default
 *      zh-CN-XiaoxiaoNeural), LUMIVANCE_TTS_SCRIPT (engine override).
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';

export const TTS_INSTALL_HINT =
  '服务端语音合成引擎未安装。在电脑上运行：powershell -File D:\\Lumivance\\scripts\\install-tts.ps1（装 edge-tts，只需一次），然后重启服务端。';

export const TTS_MAX_TEXT_CHARS = 800;
export const TTS_DEFAULT_VOICE = 'zh-CN-XiaoxiaoNeural';

export class TtsError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly httpStatus: number,
  ) {
    super(message);
  }
}

/** Strip markdown/code so the voice does not read symbols aloud. */
export function cleanSpeechText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_#>|~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TTS_MAX_TEXT_CHARS);
}

type Pending = {
  resolve: (audio: Buffer) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
};

export type LocalTtsDeps = {
  spawnFn?: typeof spawn;
  scriptPath?: string;
  pythonBin?: string;
  timeoutMs?: number;
};

export class LocalTtsEngine {
  private child: ChildProcessWithoutNullStreams | null = null;
  private ready: Promise<void> | null = null;
  private buffer = '';
  private seq = 0;
  private readonly pending = new Map<string, Pending>();
  private queue: Promise<unknown> = Promise.resolve();

  private readonly deps: LocalTtsDeps;
  constructor(deps: LocalTtsDeps = {}) {
    this.deps = deps;
  }

  voice(): string {
    return process.env.LUMIVANCE_TTS_VOICE?.trim() || TTS_DEFAULT_VOICE;
  }

  private scriptPath(): string {
    if (this.deps.scriptPath) return this.deps.scriptPath;
    if (process.env.LUMIVANCE_TTS_SCRIPT) return process.env.LUMIVANCE_TTS_SCRIPT;
    const candidates = [
      resolve(__dirname, '../../../scripts/tts/synthesize_server.py'),
      resolve(process.cwd(), '../scripts/tts/synthesize_server.py'),
      resolve(process.cwd(), 'scripts/tts/synthesize_server.py'),
    ];
    return candidates.find((p) => existsSync(p)) ?? candidates[0];
  }

  private pythonBin(): string {
    return (
      this.deps.pythonBin ??
      process.env.LUMIVANCE_TTS_PYTHON ??
      process.env.LUMIVANCE_ASR_PYTHON ??
      (process.platform === 'win32' ? 'python' : 'python3')
    );
  }

  private ensureStarted(): Promise<void> {
    if (this.child && this.ready) return this.ready;
    const spawnFn = this.deps.spawnFn ?? spawn;
    const child = spawnFn(this.pythonBin(), [this.scriptPath()], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    }) as ChildProcessWithoutNullStreams;
    this.child = child;
    this.buffer = '';

    this.ready = new Promise<void>((resolveReady, rejectReady) => {
      let settled = false;
      const fail = (error: TtsError) => {
        if (!settled) {
          settled = true;
          rejectReady(error);
        }
        this.teardown(error);
      };
      child.on('error', () =>
        fail(
          new TtsError(
            'TTS_ENGINE_NOT_INSTALLED',
            `未找到 Python 解释器。${TTS_INSTALL_HINT}`,
            503,
          ),
        ),
      );
      child.on('exit', () => {
        if (!settled) {
          fail(new TtsError('TTS_ENGINE_NOT_INSTALLED', TTS_INSTALL_HINT, 503));
        } else {
          this.teardown(
            new TtsError('TTS_UPSTREAM_FAILED', '服务端语音合成引擎已退出，请重试', 502),
          );
        }
      });
      child.stdout.on('data', (chunk: Buffer) => {
        this.buffer += chunk.toString('utf8');
        let idx: number;
        while ((idx = this.buffer.indexOf('\n')) >= 0) {
          const line = this.buffer.slice(0, idx).trim();
          this.buffer = this.buffer.slice(idx + 1);
          if (!line) continue;
          let msg: {
            id?: string | null;
            ok?: boolean;
            ready?: boolean;
            fatal?: string;
            audioBase64?: string;
            error?: string;
          };
          try {
            msg = JSON.parse(line);
          } catch {
            continue;
          }
          if (msg.ready) {
            if (!settled) {
              settled = true;
              resolveReady();
            }
            continue;
          }
          if (msg.fatal) {
            fail(new TtsError('TTS_ENGINE_NOT_INSTALLED', TTS_INSTALL_HINT, 503));
            continue;
          }
          if (msg.id && this.pending.has(msg.id)) {
            const pending = this.pending.get(msg.id)!;
            this.pending.delete(msg.id);
            clearTimeout(pending.timer);
            if (msg.ok && typeof msg.audioBase64 === 'string' && msg.audioBase64) {
              pending.resolve(Buffer.from(msg.audioBase64, 'base64'));
            } else {
              pending.reject(
                new TtsError(
                  'TTS_UPSTREAM_FAILED',
                  msg.error ?? '语音合成失败，请重试',
                  502,
                ),
              );
            }
          }
        }
      });
      child.stderr.on('data', () => undefined);
    });
    return this.ready;
  }

  private teardown(error: Error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
    if (this.child) {
      try {
        this.child.kill();
      } catch {
        // already gone
      }
    }
    this.child = null;
    this.ready = null;
  }

  /** Serialize synthesis: one utterance at a time, in request order. */
  synthesize(rawText: string): Promise<{ audio: Buffer; voice: string }> {
    const text = cleanSpeechText(rawText);
    if (!text) {
      return Promise.reject(new TtsError('TTS_TEXT_EMPTY', '朗读文本为空', 400));
    }
    const run = async (): Promise<{ audio: Buffer; voice: string }> => {
      await this.ensureStarted();
      const child = this.child;
      if (!child) {
        throw new TtsError('TTS_ENGINE_NOT_INSTALLED', TTS_INSTALL_HINT, 503);
      }
      const id = `tts-${++this.seq}`;
      const timeoutMs = this.deps.timeoutMs ?? 60_000;
      const audio = await new Promise<Buffer>((resolveAudio, rejectAudio) => {
        const timer = setTimeout(() => {
          this.pending.delete(id);
          rejectAudio(new TtsError('TTS_TIMEOUT', '语音合成超时，请重试', 504));
        }, timeoutMs);
        this.pending.set(id, { resolve: resolveAudio, reject: rejectAudio, timer });
        child.stdin.write(
          JSON.stringify({ id, text, voice: this.voice() }) + '\n',
        );
      });
      return { audio, voice: this.voice() };
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

let shared: LocalTtsEngine | null = null;
export function sharedLocalTts(): LocalTtsEngine {
  if (!shared) shared = new LocalTtsEngine();
  return shared;
}
