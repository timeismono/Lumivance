/**
 * Local ASR engine manager (faster-whisper resident child process).
 *
 * The owner's gateway has no speech model, so transcription runs on the
 * same PC as this server: zero key, zero quota, audio never leaves the
 * machine. One Python process is kept alive (model loaded once); requests
 * are serialized over stdin/stdout JSON lines. Audio travels base64 in
 * memory and is discarded after transcription.
 *
 * Install: powershell -File scripts\install-asr.ps1
 * Env: LUMIVANCE_ASR_PYTHON (interpreter), LUMIVANCE_ASR_LOCAL_MODEL
 *      (default "small"), LUMIVANCE_ASR_SCRIPT (engine script override).
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { AsrError, type ParsedAudio } from './voice-transcribe';

export const ASR_INSTALL_HINT =
  '本机语音识别引擎未安装。在电脑上运行：powershell -File D:\\Lumivance\\scripts\\install-asr.ps1（装 faster-whisper 并下载中文语音模型，只需一次），然后重启服务端。';

type Pending = {
  resolve: (text: string) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
};

export type LocalAsrDeps = {
  spawnFn?: typeof spawn;
  scriptPath?: string;
  pythonBin?: string;
  timeoutMs?: number;
};

export class LocalAsrEngine {
  private child: ChildProcessWithoutNullStreams | null = null;
  private ready: Promise<void> | null = null;
  private buffer = '';
  private seq = 0;
  private readonly pending = new Map<string, Pending>();
  private queue: Promise<unknown> = Promise.resolve();

  private readonly deps: LocalAsrDeps;
  constructor(deps: LocalAsrDeps = {}) {
    this.deps = deps;
  }

  private scriptPath(): string {
    if (this.deps.scriptPath) return this.deps.scriptPath;
    if (process.env.LUMIVANCE_ASR_SCRIPT) return process.env.LUMIVANCE_ASR_SCRIPT;
    // dist/ai or src/ai -> repo root scripts/asr
    const candidates = [
      resolve(__dirname, '../../../scripts/asr/transcribe_server.py'),
      resolve(process.cwd(), '../scripts/asr/transcribe_server.py'),
      resolve(process.cwd(), 'scripts/asr/transcribe_server.py'),
    ];
    return candidates.find((p) => existsSync(p)) ?? candidates[0];
  }

  private pythonBin(): string {
    return (
      this.deps.pythonBin ??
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
      const fail = (error: AsrError) => {
        if (!settled) {
          settled = true;
          rejectReady(error);
        }
        this.teardown(error);
      };
      child.on('error', () =>
        fail(
          new AsrError(
            'ASR_ENGINE_NOT_INSTALLED',
            `未找到 Python 解释器。${ASR_INSTALL_HINT}`,
            503,
          ),
        ),
      );
      child.on('exit', () => {
        if (!settled) {
          fail(new AsrError('ASR_ENGINE_NOT_INSTALLED', ASR_INSTALL_HINT, 503));
        } else {
          this.teardown(
            new AsrError('ASR_UPSTREAM_FAILED', '本机语音引擎已退出，请重试', 502),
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
            text?: string;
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
          if (msg.fatal === 'ENGINE_NOT_INSTALLED') {
            fail(new AsrError('ASR_ENGINE_NOT_INSTALLED', ASR_INSTALL_HINT, 503));
            continue;
          }
          if (msg.fatal) {
            fail(
              new AsrError(
                'ASR_ENGINE_NOT_INSTALLED',
                `${msg.error ?? '语音模型加载失败'}。${ASR_INSTALL_HINT}`,
                503,
              ),
            );
            continue;
          }
          if (msg.id && this.pending.has(msg.id)) {
            const pending = this.pending.get(msg.id)!;
            this.pending.delete(msg.id);
            clearTimeout(pending.timer);
            if (msg.ok && typeof msg.text === 'string') {
              pending.resolve(msg.text.trim());
            } else {
              pending.reject(
                new AsrError(
                  'ASR_UPSTREAM_FAILED',
                  msg.error ?? '本机转写失败，请重试',
                  502,
                ),
              );
            }
          }
        }
      });
      // Engine stderr (model download progress etc.) is not user content.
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

  /** Serialize transcriptions: one CPU model, one utterance at a time. */
  transcribe(audio: ParsedAudio): Promise<string> {
    const run = async (): Promise<string> => {
      await this.ensureStarted();
      const child = this.child;
      if (!child) {
        throw new AsrError('ASR_ENGINE_NOT_INSTALLED', ASR_INSTALL_HINT, 503);
      }
      const id = `asr-${++this.seq}`;
      const timeoutMs = this.deps.timeoutMs ?? 120_000;
      return new Promise<string>((resolveText, rejectText) => {
        const timer = setTimeout(() => {
          this.pending.delete(id);
          rejectText(
            new AsrError('ASR_TIMEOUT', '本机转写超时（首次加载模型较慢），请重试', 504),
          );
        }, timeoutMs);
        this.pending.set(id, { resolve: resolveText, reject: rejectText, timer });
        child.stdin.write(
          JSON.stringify({
            id,
            filename: audio.filename,
            audioBase64: audio.data.toString('base64'),
          }) + '\n',
        );
      });
    };
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

let shared: LocalAsrEngine | null = null;
export function sharedLocalAsr(): LocalAsrEngine {
  if (!shared) shared = new LocalAsrEngine();
  return shared;
}
