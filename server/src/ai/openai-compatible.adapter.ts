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

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type ChatResult = {
  id: string;
  model: string;
  content: string;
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
      this.config.timeoutMs ?? 60_000,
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
          max_tokens: Math.min(params.maxTokens ?? 256, this.config.internalQuota ? 512 : Infinity),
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
        max_tokens: Math.min(params.maxTokens ?? 512, this.config.internalQuota ? 512 : Infinity),
        temperature: params.temperature ?? 0.2,
        stream: true,
      }),
      signal: params.signal,
    });

    if (!response.ok) {
      const raw = (await response.json().catch(() => ({}))) as Record<string, any>;
      throw new Error(
        raw?.error?.message ?? `upstream HTTP ${response.status}`,
      );
    }
    if (!response.body) {
      throw new Error('upstream_missing_body');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const chunks = buffer.split('\n');
      buffer = chunks.pop() ?? '';
      for (const line of chunks) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === '[DONE]') {
          yield { done: true, model };
          return;
        }
        try {
          const json = JSON.parse(payload) as Record<string, any>;
          const choice = json?.choices?.[0];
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
        } catch {
          // ignore partial JSON lines
        }
      }
    }
    yield { done: true, model };
  }
}
