import {
  Injectable,
  ServiceUnavailableException,
  OnModuleInit,
} from '@nestjs/common';
import { loadAiEnv, type AiEnvConfig } from './ai.config';
import {
  buildInitialRegistry,
  type ModelCapability,
} from './model-registry';
import {
  OpenAiCompatibleAdapter,
  type ChatMessage,
} from './openai-compatible.adapter';

@Injectable()
export class AiService implements OnModuleInit {
  private env: AiEnvConfig = loadAiEnv();
  private adapter: OpenAiCompatibleAdapter | null = null;
  private registry: ModelCapability[] = buildInitialRegistry();

  onModuleInit() {
    this.reload();
  }

  reload() {
    this.env = loadAiEnv();
    this.registry = buildInitialRegistry();
    this.adapter = this.env.configured
      ? new OpenAiCompatibleAdapter({
          baseUrl: this.env.baseUrl,
          apiKey: this.env.apiKey,
          internalQuota: true,
          defaultModel: this.env.defaultModel,
        })
      : null;
  }

  status() {
    return {
      configured: this.env.configured,
      baseUrl: this.env.baseUrl || null,
      defaultModel: this.env.defaultModel,
      hasApiKey: Boolean(this.env.apiKey),
      registry: this.registry,
    };
  }

  listModels() {
    return this.registry;
  }

  async ping(model?: string) {
    if (!this.adapter) {
      throw new ServiceUnavailableException({
        code: 'AI_NOT_CONFIGURED',
        message: 'Set LUMIVANCE_AI_BASE_URL and LUMIVANCE_AI_API_KEY in server/.env',
      });
    }

    const selected = model ?? this.env.defaultModel;
    try {
      const result = await this.adapter.chat({
        model: selected,
        maxTokens: 16,
        temperature: 0,
        messages: [
          {
            role: 'user',
            content: 'Reply with exactly: ok',
          },
        ],
      });
      this.mark(selected, 'verified', 'ping ok');
      return {
        ok: true,
        model: result.model || selected,
        content: result.content,
        usage: result.usage,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown';
      this.mark(selected, 'failed', message);
      throw new ServiceUnavailableException({
        code: 'AI_UPSTREAM_FAILED',
        model: selected,
        message,
      });
    }
  }

  async chat(
    messages: ChatMessage[],
    model?: string,
    opts?: { maxTokens?: number },
  ) {
    if (!this.adapter) {
      throw new ServiceUnavailableException({ code: 'AI_NOT_CONFIGURED' });
    }
    return this.adapter.chat({
      model: model ?? this.env.defaultModel,
      messages,
      maxTokens: opts?.maxTokens ?? 4096,
    });
  }

  isConfigured() {
    return !!this.adapter;
  }

  streamChat(
    messages: ChatMessage[],
    model?: string,
    signal?: AbortSignal,
  ) {
    if (!this.adapter) {
      throw new ServiceUnavailableException({ code: 'AI_NOT_CONFIGURED' });
    }
    return this.adapter.streamChat({
      model: model ?? this.env.defaultModel,
      messages,
      maxTokens: 4096,
      signal,
    });
  }

  /** Expose registry snapshot for router without copying mutable refs unsafely. */
  getRegistrySnapshot(): ModelCapability[] {
    return this.registry.map((item) => ({ ...item }));
  }

  private mark(
    id: string,
    status: ModelCapability['status'],
    notes: string,
  ) {
    this.registry = this.registry.map((item) =>
      item.id === id
        ? {
            ...item,
            status,
            verifiedAt: new Date().toISOString(),
            notes,
          }
        : item,
    );
  }
}
