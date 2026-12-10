import type { ChatMessage, ChatResult, ProviderAdapter, StreamChunk } from './types';

/**
 * Anthropic Messages API adapter.
 * Requires a real Anthropic API key — do not invent model names.
 */
export class AnthropicAdapter implements ProviderAdapter {
  readonly kind = 'anthropic';

  constructor(
    private readonly config: {
      baseUrl: string;
      apiKey: string;
      defaultModel: string;
      timeoutMs?: number;
      anthropicVersion?: string;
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
    const { system, messages } = splitSystem(params.messages);
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/v1/messages`;
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      this.config.timeoutMs ?? 60_000,
    );
    const signal = params.signal
      ? anySignal([params.signal, controller.signal])
      : controller.signal;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'x-api-key': this.config.apiKey,
          'anthropic-version':
            this.config.anthropicVersion ?? '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          max_tokens: params.maxTokens ?? 512,
          temperature: params.temperature ?? 0.2,
          system: system || undefined,
          messages,
        }),
        signal,
      });
      const raw = (await response.json()) as Record<string, any>;
      if (!response.ok) {
        throw Object.assign(
          new Error(
            raw?.error?.message ?? `anthropic HTTP ${response.status}`,
          ),
          { status: response.status, code: raw?.error?.type },
        );
      }
      const text = Array.isArray(raw?.content)
        ? raw.content
            .filter((c: any) => c?.type === 'text')
            .map((c: any) => c.text)
            .join('')
        : '';
      return {
        id: String(raw?.id ?? ''),
        model: String(raw?.model ?? model),
        content: String(text),
        usage: {
          promptTokens: raw?.usage?.input_tokens,
          completionTokens: raw?.usage?.output_tokens,
          totalTokens:
            typeof raw?.usage?.input_tokens === 'number' &&
            typeof raw?.usage?.output_tokens === 'number'
              ? raw.usage.input_tokens + raw.usage.output_tokens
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
    const { system, messages } = splitSystem(params.messages);
    const url = `${this.config.baseUrl.replace(/\/$/, '')}/v1/messages`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'x-api-key': this.config.apiKey,
        'anthropic-version': this.config.anthropicVersion ?? '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: params.maxTokens ?? 512,
        temperature: params.temperature ?? 0.2,
        system: system || undefined,
        messages,
        stream: true,
      }),
      signal: params.signal,
    });
    if (!response.ok) {
      const raw = (await response.json().catch(() => ({}))) as Record<
        string,
        any
      >;
      throw new Error(
        raw?.error?.message ?? `anthropic HTTP ${response.status}`,
      );
    }
    if (!response.body) throw new Error('anthropic_missing_body');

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
        if (!payload) continue;
        try {
          const json = JSON.parse(payload) as Record<string, any>;
          if (
            json.type === 'content_block_delta' &&
            json.delta?.type === 'text_delta' &&
            typeof json.delta.text === 'string'
          ) {
            yield { delta: json.delta.text, model };
          }
          if (json.type === 'message_stop') {
            yield { done: true, model };
            return;
          }
        } catch {
          // ignore partial
        }
      }
    }
    yield { done: true, model };
  }
}

function splitSystem(messages: ChatMessage[]) {
  const systemParts: string[] = [];
  const rest: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const m of messages) {
    if (m.role === 'system') systemParts.push(m.content);
    else rest.push({ role: m.role, content: m.content });
  }
  return { system: systemParts.join('\n\n'), messages: rest };
}

function anySignal(signals: AbortSignal[]): AbortSignal {
  const controller = new AbortController();
  for (const s of signals) {
    if (s.aborted) {
      controller.abort();
      break;
    }
    s.addEventListener('abort', () => controller.abort(), { once: true });
  }
  return controller.signal;
}
