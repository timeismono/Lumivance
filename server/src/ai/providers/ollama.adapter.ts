import type { ChatMessage, ChatResult, ProviderAdapter, StreamChunk } from './types';

/**
 * Ollama local adapter — only for explicitly trusted loopback Base URLs.
 */
export class OllamaAdapter implements ProviderAdapter {
  readonly kind = 'ollama';

  constructor(
    private readonly config: {
      baseUrl: string;
      defaultModel: string;
      timeoutMs?: number;
    },
  ) {}

  async chat(params: {
    messages: ChatMessage[];
    model?: string;
    maxTokens?: number;
    temperature?: number;
    signal?: AbortSignal;
  }): Promise<ChatResult> {
    const model = params.model ?? this.config.defaultModel;
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/chat`;
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.config.timeoutMs ?? 120_000,
    );
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          messages: params.messages,
          stream: false,
          options: {
            temperature: params.temperature ?? 0.2,
            num_predict: params.maxTokens ?? 512,
          },
        }),
        signal: params.signal ?? controller.signal,
      });
      const raw = (await response.json()) as Record<string, any>;
      if (!response.ok) {
        throw new Error(raw?.error ?? `ollama HTTP ${response.status}`);
      }
      return {
        id: String(raw?.created_at ?? ''),
        model: String(raw?.model ?? model),
        content: String(raw?.message?.content ?? ''),
        usage: {
          promptTokens: raw?.prompt_eval_count,
          completionTokens: raw?.eval_count,
          totalTokens:
            typeof raw?.prompt_eval_count === 'number' &&
            typeof raw?.eval_count === 'number'
              ? raw.prompt_eval_count + raw.eval_count
              : undefined,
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
  }): AsyncGenerator<StreamChunk> {
    const model = params.model ?? this.config.defaultModel;
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/chat`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: params.messages,
        stream: true,
        options: {
          temperature: params.temperature ?? 0.2,
          num_predict: params.maxTokens ?? 512,
        },
      }),
      signal: params.signal,
    });
    if (!response.ok) {
      const raw = (await response.json().catch(() => ({}))) as Record<
        string,
        any
      >;
      throw new Error(raw?.error ?? `ollama HTTP ${response.status}`);
    }
    if (!response.body) throw new Error('ollama_missing_body');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const json = JSON.parse(trimmed) as Record<string, any>;
          const delta = json?.message?.content;
          if (typeof delta === 'string' && delta) {
            yield { delta, model: json?.model ?? model };
          }
          if (json?.done) {
            yield { done: true, model: json?.model ?? model };
            return;
          }
        } catch {
          // ignore
        }
      }
    }
    yield { done: true, model };
  }

  async listLocalModels(): Promise<string[]> {
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/api/tags`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const raw = (await response.json()) as Record<string, any>;
    const models = Array.isArray(raw?.models) ? raw.models : [];
    return models
      .map((m: any) => String(m?.name ?? ''))
      .filter((n: string) => n.length > 0);
  }
}
