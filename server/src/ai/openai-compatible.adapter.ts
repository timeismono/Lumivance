import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

function reserveInternalCall() {
  const directory = join(process.cwd(), 'data', 'internal-model-quota');
  mkdirSync(directory, { recursive: true });
  const file = join(directory, new Date().toISOString().slice(0, 10) + '.log');
  let used = 0;
  try {
    used = readFileSync(file, 'utf8').length;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  // Single local server process. Charge attempts before making the upstream call.
  const limit = Number(process.env.LUMIVANCE_INTERNAL_MODEL_DAILY_LIMIT || 500);
  if (used >= limit) throw new Error('INTERNAL_MODEL_DAILY_LIMIT');
  appendFileSync(file, '1');
}

// Internal (owner-funded) model per-reply token cap. Was hard-coded 512,
// which truncated every long reply mid-table; env-tunable, default 4096.
function internalMaxTokens(): number {
  const n = Number(process.env.LUMIVANCE_INTERNAL_MODEL_MAX_TOKENS || 4096);
  return Number.isFinite(n) && n >= 256 ? n : 4096;
}

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type ChatResult = {
  id: string;
  model: string;
  content: string;
  finishReason?: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  raw: unknown;
};

export type AiProviderConfig = {
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  timeoutMs?: number;
  internalQuota?: boolean;
};

export class OpenAiCompatibleAdapter {
  readonly kind = 'openai_compatible';

  constructor(private readonly config: AiProviderConfig) {}

  async chat(params: {
    messages: ChatMessage[];
    model?: string;
    maxTokens?: number;
    temperature?: number;
  }): Promise<ChatResult> {
    if (this.config.internalQuota) reserveInternalCall();
    const model = params.model ?? this.config.defaultModel;
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.config.timeoutMs ?? 180_000,
    );

    try {
      const response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: params.messages,
          max_tokens: Math.min(params.maxTokens ?? 1024, this.config.internalQuota ? internalMaxTokens() : Infinity),
          temperature: params.temperature ?? 0.2,
        }),
        signal: controller.signal,
      });

      const raw = (await response.json()) as Record<string, any>;
      if (!response.ok) {
        const message =
          raw?.error?.message ??
          raw?.message ??
          `upstream HTTP ${response.status}`;
        const err = new Error(message) as Error & {
          status?: number;
          code?: string;
        };
        err.status = response.status;
        err.code = raw?.error?.type ?? 'UPSTREAM_ERROR';
        throw err;
      }

      const content = raw?.choices?.[0]?.message?.content ?? '';
      return {
        id: String(raw?.id ?? ''),
        model: String(raw?.model ?? model),
        content: String(content),
        finishReason: raw?.choices?.[0]?.finish_reason ?? undefined,
        usage: {
          promptTokens: raw?.usage?.prompt_tokens,
          completionTokens: raw?.usage?.completion_tokens,
          totalTokens: raw?.usage?.total_tokens,
        },
        raw,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async *streamChat(params: {
    messages: ChatMessage[];
    model?: string;
    maxTokens?: number;
    temperature?: number;
    signal?: AbortSignal;
  }): AsyncGenerator<{ delta?: string; model?: string; done?: boolean; reasoningOnly?: boolean; finishReason?: string }> {
    if (this.config.internalQuota) reserveInternalCall();
    const model = params.model ?? this.config.defaultModel;
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/chat/completions`;
    const headerDeadline = new AbortController();
    const signal = params.signal
      ? AbortSignal.any([params.signal, headerDeadline.signal])
      : headerDeadline.signal;
    const timeoutMs = this.config.timeoutMs ?? 120_000;
    const timer = setTimeout(() => headerDeadline.abort(new Error('stream_idle_timeout')), timeoutMs);
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        redirect: 'error',
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: params.messages,
          max_tokens: Math.min(params.maxTokens ?? 4096, this.config.internalQuota ? internalMaxTokens() : Infinity),
          temperature: params.temperature ?? 0.2,
          stream: true,
        }),
        signal,
      });
    } finally {
      clearTimeout(timer);
    }


    if (!response.ok) {
      const code = response.status === 401 || response.status === 403 ? 'MODEL_AUTH_FAILED'
        : response.status === 429 ? 'MODEL_RATE_LIMITED'
        : response.status === 402 ? 'MODEL_QUOTA_EXCEEDED'
        : 'AI_UPSTREAM_FAILED';
      await response.body?.cancel().catch(() => undefined);
      throw new Error(code);
    }
    if (!response.body) {
      throw new Error('upstream_missing_body');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let receivedFinish = false;
    let pendingData = '';
    try {
      while (true) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const { value, done } = await Promise.race([
          reader.read(),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error('stream_idle_timeout')), timeoutMs);
          }),
        ]).finally(() => clearTimeout(timer));
        buffer += done ? decoder.decode() + '\n' : decoder.decode(value, { stream: true });
        const chunks = buffer.split('\n');
        buffer = chunks.pop() ?? '';
        for (const line of chunks) {
          const trimmed = line.trim();
          if (!trimmed && pendingData) throw new Error('PROVIDER_PROTOCOL_ERROR');
          if (!trimmed.startsWith('data:')) continue;
          const payload = pendingData + trimmed.slice(5).trim();
          if (payload === '[DONE]') {
            yield { done: true, model };
            return;
          }
          let json: Record<string, any>;
          try { json = JSON.parse(payload); } catch {
            if (payload.length > 1048576) throw new Error('PROVIDER_PROTOCOL_ERROR');
            pendingData = payload + '\n';
            continue;
          }
          pendingData = '';
          if (json?.error) throw new Error('PROVIDER_PROTOCOL_ERROR');
          {
            const choice = json?.choices?.[0];
            if (choice?.finish_reason) receivedFinish = true;
            const delta = choice?.delta?.content;
            const reasoning = choice?.delta?.reasoning_content ?? choice?.delta?.reasoning;
            if (typeof delta === 'string' && delta.length > 0) {
              yield { delta, model: json?.model ?? model, finishReason: choice?.finish_reason ?? undefined };
            } else if (typeof reasoning === 'string' && reasoning.length > 0) {
              // Reasoning-only frame: never surface as reply text, but let the
              // caller classify an otherwise-empty stream.
              yield { reasoningOnly: true, model: json?.model ?? model, finishReason: choice?.finish_reason ?? undefined };
            } else if (choice?.finish_reason) {
              yield { model: json?.model ?? model, finishReason: choice.finish_reason };
            }
          }
        }
        if (done) break;
      }
      if (pendingData) throw new Error('PROVIDER_PROTOCOL_ERROR');
      if (!receivedFinish) throw new Error('upstream_incomplete_stream');
      yield { done: true, model };
    } finally {
      await reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
  }
}
