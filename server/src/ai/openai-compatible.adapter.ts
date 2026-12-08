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
};

export class OpenAiCompatibleAdapter {
  constructor(private readonly config: AiProviderConfig) {}

  async chat(params: {
    messages: ChatMessage[];
    model?: string;
    maxTokens?: number;
    temperature?: number;
  }): Promise<ChatResult> {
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
        headers: {
          Authorization: `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages: params.messages,
          max_tokens: params.maxTokens ?? 256,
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
}
