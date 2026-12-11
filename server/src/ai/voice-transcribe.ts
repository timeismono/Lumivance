/**
 * Cloud ASR forwarding (G03 voice fallback).
 *
 * The phone uploads one short recording to this server; we forward it in
 * memory to the owner-configured OpenAI-compatible gateway
 * (POST {baseUrl}/audio/transcriptions) and return only the transcript.
 * Audio is never written to disk and never logged; audit records carry
 * duration / outcome / model only.
 */

export const ASR_MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const ASR_MAX_DURATION_MS = 65_000;
export const ASR_TIMEOUT_MS = 60_000;

const ALLOWED_EXTENSIONS = new Set([
  'm4a',
  'mp4',
  'aac',
  'wav',
  'mp3',
  'ogg',
  'webm',
  'flac',
]);

export type AsrGateway = {
  baseUrl: string;
  apiKey: string;
  source: 'system_env' | 'user_provider';
};

export type AsrErrorCode =
  | 'ASR_NOT_CONFIGURED'
  | 'ASR_ENGINE_NOT_INSTALLED'
  | 'ASR_MODEL_UNSUPPORTED'
  | 'ASR_UPSTREAM_FAILED'
  | 'ASR_TIMEOUT'
  | 'ASR_EMPTY'
  | 'AUDIO_TOO_LARGE'
  | 'AUDIO_TOO_LONG'
  | 'AUDIO_FORMAT_UNSUPPORTED'
  | 'AUDIO_MISSING';

export class AsrError extends Error {
  readonly code: AsrErrorCode;
  readonly httpStatus: number;
  constructor(code: AsrErrorCode, message: string, httpStatus: number = 502) {
    super(message);
    this.name = 'AsrError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export function asrModel(env: NodeJS.ProcessEnv = process.env): string {
  return env.LUMIVANCE_ASR_MODEL?.trim() || 'whisper-1';
}

export type ParsedAudio = {
  data: Buffer;
  filename: string;
  contentType: string;
};

/**
 * Minimal single-file multipart parser (field name "file").
 * Avoids a new upload dependency; anything malformed is rejected rather
 * than guessed. Binary-safe: splits on the boundary bytes only.
 */
export function parseMultipartAudio(
  body: Buffer,
  contentType: string | undefined,
): ParsedAudio {
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(
    contentType ?? '',
  );
  const boundary = (boundaryMatch?.[1] ?? boundaryMatch?.[2] ?? '').trim();
  if (!boundary) {
    throw new AsrError('AUDIO_MISSING', '缺少音频文件（multipart boundary 无效）', 400);
  }
  const delimiter = Buffer.from(`--${boundary}`);
  let cursor = body.indexOf(delimiter);
  while (cursor >= 0) {
    const partStart = cursor + delimiter.length;
    // Closing delimiter "--boundary--"
    if (body[partStart] === 0x2d && body[partStart + 1] === 0x2d) break;
    const headerEnd = body.indexOf('\r\n\r\n', partStart);
    if (headerEnd < 0) break;
    const headers = body.subarray(partStart, headerEnd).toString('utf8');
    const dataStart = headerEnd + 4;
    const next = body.indexOf(delimiter, dataStart);
    if (next < 0) break;
    // Part data ends with CRLF before the next delimiter.
    const dataEnd = next >= 2 && body[next - 2] === 0x0d && body[next - 1] === 0x0a
      ? next - 2
      : next;
    const disposition = /content-disposition:[^\r\n]*/i.exec(headers)?.[0] ?? '';
    const isFile =
      /name="file"/i.test(disposition) || /filename=/i.test(disposition);
    if (isFile) {
      const filename =
        /filename="([^"]*)"/i.exec(disposition)?.[1]?.trim() || 'voice.m4a';
      const partType =
        /content-type:\s*([^\r\n;]+)/i.exec(headers)?.[1]?.trim() ||
        'application/octet-stream';
      return {
        data: Buffer.from(body.subarray(dataStart, dataEnd)),
        filename,
        contentType: partType,
      };
    }
    cursor = next;
  }
  throw new AsrError('AUDIO_MISSING', '缺少音频文件字段 file', 400);
}

export function validateAudio(
  audio: ParsedAudio,
  durationMs?: number,
): void {
  if (!audio.data.length) {
    throw new AsrError('AUDIO_MISSING', '录音为空，请重新说话', 400);
  }
  if (audio.data.length > ASR_MAX_AUDIO_BYTES) {
    throw new AsrError(
      'AUDIO_TOO_LARGE',
      `录音超过 ${Math.floor(ASR_MAX_AUDIO_BYTES / 1024 / 1024)}MB 上限`,
      413,
    );
  }
  if (
    typeof durationMs === 'number' &&
    Number.isFinite(durationMs) &&
    durationMs > ASR_MAX_DURATION_MS
  ) {
    throw new AsrError('AUDIO_TOO_LONG', '录音超过 60 秒上限，请分段说', 413);
  }
  const ext = audio.filename.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    throw new AsrError(
      'AUDIO_FORMAT_UNSUPPORTED',
      `不支持的音频格式 .${ext || '未知'}（支持 m4a/wav/mp3/ogg/webm）`,
      415,
    );
  }
}

export type TranscribeResult = {
  text: string;
  model: string;
  source: AsrGateway['source'];
};

/**
 * Forward one recording to the gateway. `fetchFn` is injectable for tests.
 * The gateway key stays server-side; upstream error bodies are summarized,
 * never echoed wholesale (they may contain request details).
 */
export async function transcribeAudio(
  audio: ParsedAudio,
  gateway: AsrGateway | null,
  opts: {
    model?: string;
    durationMs?: number;
    fetchFn?: typeof fetch;
    timeoutMs?: number;
  } = {},
): Promise<TranscribeResult> {
  validateAudio(audio, opts.durationMs);
  if (!gateway || !gateway.baseUrl || !gateway.apiKey) {
    throw new AsrError(
      'ASR_NOT_CONFIGURED',
      '服务端未配置语音识别网关：请在 server/.env 设置 LUMIVANCE_AI_BASE_URL / LUMIVANCE_AI_API_KEY 并启用内置模型，或在模型服务里添加自己的兼容网关',
      503,
    );
  }
  const model = opts.model?.trim() || asrModel();
  const fetchFn = opts.fetchFn ?? fetch;
  const form = new FormData();
  form.append(
    'file',
    new Blob([new Uint8Array(audio.data)], { type: audio.contentType }),
    audio.filename,
  );
  form.append('model', model);
  form.append('language', 'zh');
  form.append('response_format', 'json');

  const url = `${gateway.baseUrl.replace(/\/$/, '')}/audio/transcriptions`;
  let response: Response;
  try {
    response = await fetchFn(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${gateway.apiKey}` },
      body: form,
      signal: AbortSignal.timeout(opts.timeoutMs ?? ASR_TIMEOUT_MS),
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : '';
    if (name === 'TimeoutError' || name === 'AbortError') {
      throw new AsrError('ASR_TIMEOUT', '语音转写超时，请检查网络后重试', 504);
    }
    throw new AsrError(
      'ASR_UPSTREAM_FAILED',
      '无法连接语音识别网关，请检查服务端网络',
      502,
    );
  }

  const payloadText = await response.text().catch(() => '');
  let payload: { text?: unknown; error?: { message?: unknown; code?: unknown } } = {};
  try {
    payload = JSON.parse(payloadText) as typeof payload;
  } catch {
    // Non-JSON upstream body: handled by status checks below.
  }

  if (!response.ok) {
    const upstreamMessage =
      typeof payload.error?.message === 'string'
        ? payload.error.message.slice(0, 200)
        : '';
    const looksLikeModelProblem =
      response.status === 404 ||
      /model/i.test(upstreamMessage) ||
      /not found|unsupported|不存在|不支持/i.test(upstreamMessage);
    if (looksLikeModelProblem) {
      throw new AsrError(
        'ASR_MODEL_UNSUPPORTED',
        `网关不支持语音模型「${model}」。请在 VSEP 模型目录里找语音/转写模型名，写入 server/.env 的 LUMIVANCE_ASR_MODEL 后重启服务端。${upstreamMessage ? `网关提示：${upstreamMessage}` : ''}`,
        502,
      );
    }
    throw new AsrError(
      'ASR_UPSTREAM_FAILED',
      `语音识别网关返回 ${response.status}${upstreamMessage ? `：${upstreamMessage}` : ''}`,
      502,
    );
  }

  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (!text) {
    throw new AsrError('ASR_EMPTY', '没有识别到内容，请靠近麦克风再说一次', 422);
  }
  return { text, model, source: gateway.source };
}
