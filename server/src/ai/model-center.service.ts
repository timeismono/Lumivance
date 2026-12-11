import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { loadAiEnv } from './ai.config';
import { OpenAiCompatibleAdapter } from './openai-compatible.adapter';
import { AnthropicAdapter } from './providers/anthropic.adapter';
import { OllamaAdapter } from './providers/ollama.adapter';
import type { ProviderAdapter } from './providers/types';
import * as vault from './credential-vault';
import * as usage from './usage-ledger';
import { validateAiBaseUrl } from './url-safety';
import { buildInitialRegistry, GATEWAY_ALLOWLIST } from './model-registry';
import type { AsrGateway } from './voice-transcribe';

@Injectable()
export class ModelCenterService {
  listProviders(userId: string, spaceId: string) {
    const env = loadAiEnv();
    const userProviders = vault.listProviders(userId, spaceId);
    const system = env.configured
      ? {
          id: 'system.env',
          kind: 'openai_compatible' as const,
          label: 'System OpenAI-Compatible Gateway',
          baseUrl: env.baseUrl,
          hasApiKey: true,
          enabled: true,
          trustedLocal: false,
          source: 'env',
          defaultModel: env.defaultModel,
          models: [...new Set([env.defaultModel, ...env.models, ...GATEWAY_ALLOWLIST])],
          note: 'API key stored in server environment — not returned',
        }
      : null;
    return { system, providers: userProviders };
  }

  addProvider(
    userId: string,
    spaceId: string,
    body: {
      kind: vault.ProviderKind;
      label?: string;
      baseUrl: string;
      apiKey?: string;
      trustedLocal?: boolean;
    },
  ) {
    const result = vault.addProvider({
      userId,
      spaceId,
      kind: body.kind,
      label: body.label ?? body.kind,
      baseUrl: body.baseUrl,
      apiKey: body.apiKey,
      trustedLocal: body.trustedLocal,
    });
    if (!result.ok) {
      throw new BadRequestException({
        code: result.error.code,
        message: result.error.message,
      });
    }
    return result.provider;
  }

  updateProvider(
    userId: string,
    spaceId: string,
    id: string,
    patch: Parameters<typeof vault.updateProvider>[3],
  ) {
    const result = vault.updateProvider(id, userId, spaceId, patch ?? {});
    if (!result) throw new NotFoundException({ code: 'PROVIDER_NOT_FOUND' });
    if ('ok' in result && result.ok === false) {
      throw new BadRequestException({
        code: result.error.code,
        message: result.error.message,
      });
    }
    return (result as { ok: true; provider: ReturnType<typeof vault.publicProvider> })
      .provider;
  }

  deleteProvider(userId: string, spaceId: string, id: string) {
    if (!vault.deleteProvider(id, userId, spaceId)) {
      throw new NotFoundException({ code: 'PROVIDER_NOT_FOUND' });
    }
    return { ok: true };
  }

  listModels(userId: string, spaceId: string) {
    return {
      systemRegistry: buildInitialRegistry(),
      userModels: vault.listModels(userId, spaceId),
    };
  }

  addModel(
    userId: string,
    spaceId: string,
    body: {
      providerId: string;
      modelId: string;
      displayName?: string;
      role?: vault.StoredModel['role'];
      capabilities?: Partial<vault.ModelCapabilityDecl>;
      notes?: string;
    },
  ) {
    const row = vault.upsertModel({
      userId,
      spaceId,
      providerId: body.providerId,
      modelId: body.modelId,
      displayName: body.displayName,
      role: body.role,
      capabilities: body.capabilities,
      notes: body.notes,
      status: 'candidate',
    });
    if (!row) throw new NotFoundException({ code: 'PROVIDER_NOT_FOUND' });
    return row;
  }

  setRole(
    userId: string,
    spaceId: string,
    modelRowId: string,
    role: vault.StoredModel['role'],
  ) {
    const row = vault.setModelRole(userId, spaceId, modelRowId, role);
    if (!row) throw new NotFoundException({ code: 'MODEL_NOT_FOUND' });
    return row;
  }

  deleteModel(userId: string, spaceId: string, id: string) {
    if (!vault.deleteModel(id, userId, spaceId)) {
      throw new NotFoundException({ code: 'MODEL_NOT_FOUND' });
    }
    return { ok: true };
  }

  async testProvider(
    userId: string,
    spaceId: string,
    providerId: string,
    model?: string,
  ) {
    const started = Date.now();
    if (providerId === 'system.env') {
      const env = loadAiEnv();
      if (!env.configured) {
        throw new ServiceUnavailableException({ code: 'AI_NOT_CONFIGURED' });
      }
      const adapter = new OpenAiCompatibleAdapter({
        baseUrl: env.baseUrl,
        apiKey: env.apiKey,
        internalQuota: true,
        defaultModel: env.defaultModel,
      });
      try {
        const result = await adapter.chat({
          model: model ?? env.defaultModel,
          maxTokens: 16,
          temperature: 0,
          messages: [{ role: 'user', content: 'Reply with exactly: ok' }],
        });
        usage.recordUsage({
          userId,
          spaceId,
          providerKind: 'openai_compatible',
          model: result.model || env.defaultModel,
          ok: true,
          latencyMs: Date.now() - started,
          promptTokens: result.usage?.promptTokens ?? null,
          completionTokens: result.usage?.completionTokens ?? null,
          totalTokens: result.usage?.totalTokens ?? null,
          usageUnknown: !result.usage?.totalTokens,
          costBasis: result.usage?.totalTokens ? 'upstream' : 'unknown',
        });
        return {
          ok: true,
          providerId,
          model: result.model,
          content: result.content,
          usage: result.usage,
          latencyMs: Date.now() - started,
        };
      } catch (error) {
        usage.recordUsage({
          userId,
          spaceId,
          providerKind: 'openai_compatible',
          model: model ?? env.defaultModel,
          ok: false,
          latencyMs: Date.now() - started,
          usageUnknown: true,
          costBasis: 'unknown',
          errorCode: 'AI_UPSTREAM_FAILED',
        });
        throw new ServiceUnavailableException({
          code: 'AI_UPSTREAM_FAILED',
          message: error instanceof Error ? error.message : 'unknown',
        });
      }
    }

    const provider = vault.getProvider(providerId, userId, spaceId);
    if (!provider) throw new NotFoundException({ code: 'PROVIDER_NOT_FOUND' });
    const adapter = this.buildAdapter(provider);
    const selected =
      model ??
      vault
        .listModels(userId, spaceId)
        .find((m) => m.providerId === providerId && m.enabled)?.modelId ??
      'unknown';
    try {
      const result = await adapter.chat({
        model: selected === 'unknown' ? undefined : selected,
        maxTokens: 16,
        temperature: 0,
        messages: [{ role: 'user', content: 'Reply with exactly: ok' }],
      });
      vault.updateProvider(providerId, userId, spaceId, {
        lastTestAt: new Date().toISOString(),
        lastTestOk: true,
        lastError: null,
      });
      if (selected !== 'unknown') {
        vault.upsertModel({
          userId,
          spaceId,
          providerId,
          modelId: result.model || selected,
          status: 'verified',
          notes: 'Verified via model-center test',
          capabilities: { streaming: 'unknown', textChat: true },
        });
      }
      usage.recordUsage({
        userId,
        spaceId,
        providerKind: provider.kind,
        model: result.model || selected,
        ok: true,
        latencyMs: Date.now() - started,
        promptTokens: result.usage?.promptTokens ?? null,
        completionTokens: result.usage?.completionTokens ?? null,
        totalTokens: result.usage?.totalTokens ?? null,
        usageUnknown: !result.usage?.totalTokens,
        costBasis: result.usage?.totalTokens ? 'upstream' : 'unknown',
      });
      return {
        ok: true,
        providerId,
        model: result.model,
        content: result.content,
        usage: result.usage,
        latencyMs: Date.now() - started,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown';
      vault.updateProvider(providerId, userId, spaceId, {
        lastTestAt: new Date().toISOString(),
        lastTestOk: false,
        lastError: message.slice(0, 300),
      });
      usage.recordUsage({
        userId,
        spaceId,
        providerKind: provider.kind,
        model: selected,
        ok: false,
        latencyMs: Date.now() - started,
        usageUnknown: true,
        costBasis: 'unknown',
        errorCode: 'AI_UPSTREAM_FAILED',
      });
      throw new ServiceUnavailableException({
        code: 'AI_UPSTREAM_FAILED',
        message,
      });
    }
  }

  async fetchRemoteModels(
    userId: string,
    spaceId: string,
    providerId: string,
  ) {
    if (providerId === 'system.env') {
      return {
        source: 'allowlist',
        models: buildInitialRegistry().map((m) => m.id),
        note: 'System gateway allowlist; not a live /models scrape',
      };
    }
    const provider = vault.getProvider(providerId, userId, spaceId);
    if (!provider) throw new NotFoundException({ code: 'PROVIDER_NOT_FOUND' });
    if (provider.kind === 'ollama') {
      const adapter = new OllamaAdapter({
        baseUrl: provider.baseUrl,
        defaultModel: 'llama3',
      });
      const models = await adapter.listLocalModels();
      for (const id of models) {
        vault.upsertModel({
          userId,
          spaceId,
          providerId,
          modelId: id,
          status: 'candidate',
          notes: 'Listed from local Ollama /api/tags',
        });
      }
      return { source: 'ollama_tags', models };
    }
    // OpenAI-compatible /models — best effort, may be unsupported
    const key = vault.resolveApiKey(provider);
    if (!key) {
      throw new BadRequestException({ code: 'API_KEY_REQUIRED' });
    }
    const urlCheck = validateAiBaseUrl(provider.baseUrl, {
      allowLoopbackHttp: provider.trustedLocal,
    });
    if (!urlCheck.ok) {
      throw new BadRequestException({
        code: urlCheck.code,
        message: urlCheck.message,
      });
    }
    try {
      const response = await fetch(`${provider.baseUrl.replace(/\/$/, '')}/models`, {
        headers: key ? { Authorization: `Bearer ${key}` } : {},
      });
      if (!response.ok) {
        return {
          source: 'unsupported',
          models: [] as string[],
          note: `Upstream /models HTTP ${response.status}; add models manually`,
        };
      }
      const raw = (await response.json()) as Record<string, any>;
      const data = Array.isArray(raw?.data) ? raw.data : [];
      const models = data
        .map((m: any) => String(m?.id ?? ''))
        .filter((id: string) => id.length > 0);
      for (const id of models) {
        vault.upsertModel({
          userId,
          spaceId,
          providerId,
          modelId: id,
          status: 'candidate',
          notes: 'Listed from provider /models',
        });
      }
      return { source: 'provider_models', models };
    } catch (error) {
      return {
        source: 'error',
        models: [] as string[],
        note: error instanceof Error ? error.message : 'unknown',
      };
    }
  }

  usageSummary(userId: string, spaceId: string) {
    return {
      day: usage.summarizeUsage(userId, spaceId),
      budget: usage.getBudget(userId, spaceId),
      gate: usage.checkBudget(userId, spaceId),
    };
  }

  setBudget(
    userId: string,
    spaceId: string,
    patch: Parameters<typeof usage.setBudget>[2],
  ) {
    return usage.setBudget(userId, spaceId, patch);
  }

  private systemModels(env: ReturnType<typeof loadAiEnv>): string[] {
    return [...new Set([env.defaultModel, ...env.models, ...GATEWAY_ALLOWLIST])];
  }

  /** Tap-to-select: persist the chosen provider+model as the active route. */
  selectRoute(userId: string, spaceId: string, providerId: string, modelId: string) {
    const env = loadAiEnv();
    if (providerId === 'system.env') {
      if (!env.configured) {
        throw new ServiceUnavailableException({ code: 'AI_NOT_CONFIGURED' });
      }
      if (!this.systemModels(env).includes(modelId)) {
        throw new BadRequestException({ code: 'MODEL_NOT_IN_REGISTRY', model: modelId });
      }
    } else {
      const provider = vault.getProvider(providerId, userId, spaceId);
      if (!provider?.enabled) throw new NotFoundException({ code: 'PROVIDER_NOT_FOUND' });
      const hit = vault.listModels(userId, spaceId).find(
        (m) => m.providerId === providerId && m.modelId === modelId && m.enabled);
      if (!hit) throw new NotFoundException({ code: 'MODEL_NOT_FOUND' });
      vault.setModelRole(userId, spaceId, hit.id, 'default');
    }
    vault.setSelection(userId, spaceId, providerId, modelId);
    return this.resolveRoute(userId, spaceId);
  }

  /**
   * Deterministic route: explicit model → default role → authorized fallback.
   * Never silently send to another provider without user-configured fallback.
   */
  resolveRoute(userId: string, spaceId: string, requestedModel?: string) {
    const env = loadAiEnv();
    const userModels = vault.listModels(userId, spaceId).filter((m) => m.enabled);
    if (requestedModel) {
      const hit = userModels.find((m) => m.modelId === requestedModel);
      if (hit) {
        const provider = vault.getProvider(hit.providerId, userId, spaceId);
        if (provider?.enabled) {
          return {
            ok: true as const,
            source: 'user_explicit' as const,
            model: hit.modelId,
            providerId: provider.id,
            providerKind: provider.kind,
          };
        }
      }
      if (env.configured && this.systemModels(env).includes(requestedModel)) {
        return {
          ok: true as const,
          source: 'system_explicit' as const,
          model: requestedModel,
          providerId: 'system.env',
          providerKind: 'openai_compatible' as const,
        };
      }
      return {
        ok: false as const,
        reason: 'REQUESTED_MODEL_UNAVAILABLE',
        requestedModel,
      };
    }
    const sel = vault.getSelection(userId, spaceId);
    if (sel) {
      if (sel.providerId === 'system.env' && env.configured &&
          this.systemModels(env).includes(sel.modelId)) {
        return { ok: true as const, source: 'user_selected' as const,
          model: sel.modelId, providerId: 'system.env',
          providerKind: 'openai_compatible' as const };
      }
      const hit = userModels.find(
        (m) => m.providerId === sel.providerId && m.modelId === sel.modelId);
      const provider = hit && vault.getProvider(hit.providerId, userId, spaceId);
      if (hit && provider?.enabled) {
        return { ok: true as const, source: 'user_selected' as const,
          model: hit.modelId, providerId: provider.id, providerKind: provider.kind };
      }
      // Stale selection (provider/model removed): fall through to defaults.
    }
    const def = userModels.find((m) => m.role === 'default');
    if (def) {
      const provider = vault.getProvider(def.providerId, userId, spaceId);
      if (provider?.enabled) {
        return {
          ok: true as const,
          source: 'user_default' as const,
          model: def.modelId,
          providerId: provider.id,
          providerKind: provider.kind,
        };
      }
    }
    if (env.configured) {
      return {
        ok: true as const,
        source: 'system_default' as const,
        model: env.defaultModel,
        providerId: 'system.env',
        providerKind: 'openai_compatible' as const,
      };
    }
    const fallback = userModels.find((m) => m.role === 'fallback');
    if (fallback) {
      const provider = vault.getProvider(fallback.providerId, userId, spaceId);
      if (provider?.enabled) {
        return {
          ok: true as const,
          source: 'user_fallback' as const,
          model: fallback.modelId,
          providerId: provider.id,
          providerKind: provider.kind,
          note: 'Fallback only used when default unavailable; user-configured',
        };
      }
    }
    return { ok: false as const, reason: 'NO_ELIGIBLE_MODEL' };
  }

  /**
   * Gateway for cloud ASR: built-in env gateway first (owner default),
   * otherwise the user's default OpenAI-compatible provider from the vault.
   * Keys are resolved server-side only and never returned to clients.
   */
  resolveAsrGateway(userId: string, spaceId: string): AsrGateway | null {
    const env = loadAiEnv();
    if (env.configured) {
      return { baseUrl: env.baseUrl, apiKey: env.apiKey, source: 'system_env' };
    }
    const compatible = new Set([
      'openai',
      'openai_compatible',
      'deepseek',
      'minimax',
      'gemini_compatible',
      'custom_compatible',
    ]);
    const userModels = vault.listModels(userId, spaceId).filter((m) => m.enabled);
    const ordered = [
      ...userModels.filter((m) => m.role === 'default'),
      ...userModels.filter((m) => m.role !== 'default'),
    ];
    for (const model of ordered) {
      const provider = vault.getProvider(model.providerId, userId, spaceId);
      if (!provider?.enabled || !compatible.has(provider.kind)) continue;
      const key = vault.resolveApiKey(provider);
      if (key) {
        return { baseUrl: provider.baseUrl, apiKey: key, source: 'user_provider' };
      }
    }
    return null;
  }

  buildAdapterForRoute(userId: string, spaceId: string, providerId: string): ProviderAdapter {
    if (providerId === 'system.env') {
      const env = loadAiEnv();
      if (!env.configured) {
        throw new ServiceUnavailableException({ code: 'AI_NOT_CONFIGURED' });
      }
      return new OpenAiCompatibleAdapter({
        baseUrl: env.baseUrl,
        apiKey: env.apiKey,
        internalQuota: true,
        defaultModel: env.defaultModel,
      }) as unknown as ProviderAdapter;
    }
    const provider = vault.getProvider(providerId, userId, spaceId);
    if (!provider || !provider.enabled) {
      throw new NotFoundException({ code: 'PROVIDER_NOT_FOUND' });
    }
    return this.buildAdapter(provider);
  }

  private buildAdapter(provider: vault.StoredProvider): ProviderAdapter {
    const key = vault.resolveApiKey(provider) ?? '';
    switch (provider.kind) {
      case 'anthropic':
        if (!key) {
          throw new BadRequestException({ code: 'API_KEY_REQUIRED' });
        }
        return new AnthropicAdapter({
          baseUrl: provider.baseUrl,
          apiKey: key,
          defaultModel: 'claude-3-5-haiku-latest',
        });
      case 'ollama':
        return new OllamaAdapter({
          baseUrl: provider.baseUrl,
          defaultModel: 'llama3',
        });
      case 'openai':
      case 'openai_compatible':
      case 'deepseek':
      case 'minimax':
      case 'gemini_compatible':
      case 'custom_compatible':
      default:
        if (!key) {
          throw new BadRequestException({ code: 'API_KEY_REQUIRED' });
        }
        return new OpenAiCompatibleAdapter({
          baseUrl: provider.baseUrl,
          apiKey: key,
          defaultModel: 'gpt-4o-mini',
        }) as unknown as ProviderAdapter;
    }
  }
}
