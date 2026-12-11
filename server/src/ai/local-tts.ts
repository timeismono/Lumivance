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

export const TTS_MAX_TEXT_CHARS = 360;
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
  const cleaned = raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_#>|~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= TTS_MAX_TEXT_CHARS) return cleaned;
  // Long replies: speak up to the last sentence end inside the cap so
  // synthesis stays fast and never cuts mid-sentence.
  const head = cleaned.slice(0, TTS_MAX_TEXT_CHARS);
  const cut = Math.max(
    head.lastIndexOf('。'),
    head.lastIndexOf('！'),
    head.lastIndexOf('？'),
    head.lastIndexOf('. '),
    head.lastIndexOf('! '),
    head.lastIndexOf('? '),
  );
  return (cut > 80 ? head.slice(0, cut + 1) : head).trim();
}

/**
 * Pick a usable interpreter: env values may be empty, quoted, or point at
 * a deleted install (install scripts / .env edits). A path-like value
 * that does not exist falls back to PATH python instead of hanging.
 */
export function resolvePythonBin(
  env: NodeJS.ProcessEnv = process.env,
  platform: string = process.platform,
  exists: (p: string) => boolean = existsSync,
): string {
  const fallback = platform === 'win32' ? 'python' : 'python3';
  for (const raw of [env.LUMIVANCE_TTS_PYTHON, env.LUMIVANCE_ASR_PYTHON]) {
    const value = (raw ?? '').trim().replace(/^["']|["']$/g, '').trim();
    if (!value) continue;
    if (/[\\/]/.test(value) && !exists(value)) continue;
    return value;
  }
  return fallback;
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
  handshakeTimeoutMs?: number;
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
    return this.deps.pythonBin ?? resolvePythonBin();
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

    let stderrTail = '';
    this.ready = new Promise<void>((resolveReady, rejectReady) => {
      let settled = false;
      // A wrong interpreter (Store stub, hung import) never prints ready
      // and never exits: without this the serial queue blocks forever
      // and every later request times out on the client.
      const handshakeTimer = setTimeout(() => {
        fail(
          new TtsError(
            'TTS_ENGINE_NOT_INSTALLED',
            `语音合成引擎启动超时（解释器 ${this.pythonBin()} 无响应）。${TTS_INSTALL_HINT}`,
            503,
          ),
        );
      }, this.deps.handshakeTimeoutMs ?? 15_000);
      const fail = (error: TtsError) => {
        clearTimeout(handshakeTimer);
        if (!settled) {
          settled = true;
          rejectReady(error);
        }
        this.teardown(error, child);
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
          const detail = stderrTail.trim().split('\n').pop()?.slice(0, 200);
          fail(
            new TtsError(
              'TTS_ENGINE_NOT_INSTALLED',
              detail ? `${TTS_INSTALL_HINT}（引擎输出：${detail}）` : TTS_INSTALL_HINT,
              503,
            ),
          );
        } else {
          this.teardown(
            new TtsError('TTS_UPSTREAM_FAILED', '服务端语音合成引擎已退出，请重试', 502),
            child,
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
              clearTimeout(handshakeTimer);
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
      child.stderr.on('data', (chunk: Buffer) => {
        stderrTail = (stderrTail + chunk.toString('utf8')).slice(-500);
      });
    });
    return this.ready;
  }

  private teardown(error: Error, child?: ChildProcessWithoutNullStreams) {
    // A killed engine's exit event can arrive after a replacement has
    // already spawned; never let the old process tear down the new one.
    if (child && this.child !== child) return;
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
      const timeoutMs =
        this.deps.timeoutMs ??
        Math.min(90_000, 20_000 + text.length * 120);
      const audio = await new Promise<Buffer>((resolveAudio, rejectAudio) => {
        const timer = setTimeout(() => {
          this.pending.delete(id);
          const error = new TtsError('TTS_TIMEOUT', '语音合成超时，请重试', 504);
          // Kill the stuck engine: otherwise it stays busy on this
          // request and every queued synthesis behind it also times out.
          this.teardown(error, child);
          rejectAudio(error);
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
