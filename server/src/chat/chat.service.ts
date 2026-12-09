import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AiService } from '../ai/ai.service';
import { GatewayService } from '../ai/gateway.service';
import type { ChatMessage as ProviderMessage } from '../ai/openai-compatible.adapter';
import { MemoryService } from '../memory/memory.service';
import { StudioService } from '../studio/studio.service';
import * as store from './chat.store';

const CONTEXT_MAX_MESSAGES = 20;

@Injectable()
export class ChatService {
  constructor(
    private readonly aiService: AiService,
    private readonly gatewayService: GatewayService,
    private readonly memoryService: MemoryService,
    private readonly studioService: StudioService,
  ) {}

  create(userId: string, spaceId: string, title?: string) {
    return store.createSession(userId, spaceId, title);
  }

  list(userId: string, spaceId: string) {
    return store.listSessions(userId, spaceId);
  }

  get(sessionId: string, userId: string, spaceId: string) {
    const session = store.getSession(sessionId, userId, spaceId);
    if (!session) throw new NotFoundException({ code: 'NOT_FOUND' });
    return session;
  }

  clear(sessionId: string, userId: string, spaceId: string) {
    if (!store.clearSession(sessionId, userId, spaceId)) {
      throw new NotFoundException({ code: 'NOT_FOUND' });
    }
    return { ok: true };
  }

  remove(sessionId: string, userId: string, spaceId: string) {
    if (!store.deleteSession(sessionId, userId, spaceId)) {
      throw new NotFoundException({ code: 'NOT_FOUND' });
    }
    return { ok: true };
  }

  async send(input: {
    sessionId: string;
    userId: string;
    spaceId: string;
    content: string;
  }) {
    const session = this.get(input.sessionId, input.userId, input.spaceId);
    store.appendMessage(session.id, input.userId, input.spaceId, {
      role: 'user',
      content: input.content,
      source: 'user',
    });

    const decision = this.gatewayService.decideRoute(input.userId, 'text');
    if (!decision.ok || !decision.selectedModel) {
      throw new ServiceUnavailableException({
        code: 'NO_ELIGIBLE_MODEL',
        reason: decision.reason,
      });
    }

    const providerMessages = this.toProviderMessages(
      session.id,
      input.userId,
      input.spaceId,
    );
    const result = await this.aiService.chat(
      providerMessages,
      decision.selectedModel,
    );

    const assistant = store.appendMessage(session.id, input.userId, input.spaceId, {
      role: 'assistant',
      content: result.content,
      model: result.model || decision.selectedModel,
      source: 'model',
    });

    const toolSuggestion = this.maybeTodoSuggestion(input.content, result.content);
    const uiPlan = this.maybeUiPlan(input.content);
    const studioProposal = this.maybeStudioProposal(input.spaceId, input.content);

    return {
      sessionId: session.id,
      model: decision.selectedModel,
      routeReason: decision.reason,
      message: assistant,
      usage: result.usage,
      toolSuggestion,
      uiPlan,
      studioProposal,
    };
  }

  async *streamSend(input: {
    sessionId: string;
    userId: string;
    spaceId: string;
    content: string;
    signal?: AbortSignal;
  }) {
    const session = this.get(input.sessionId, input.userId, input.spaceId);
    store.appendMessage(session.id, input.userId, input.spaceId, {
      role: 'user',
      content: input.content,
      source: 'user',
    });

    const decision = this.gatewayService.decideRoute(input.userId, 'text');
    if (!decision.ok || !decision.selectedModel) {
      yield {
        event: 'error',
        data: { code: 'NO_ELIGIBLE_MODEL', reason: decision.reason },
      };
      return;
    }

    yield {
      event: 'route',
      data: { model: decision.selectedModel, reason: decision.reason },
    };

    const providerMessages = this.toProviderMessages(
      session.id,
      input.userId,
      input.spaceId,
    );

    let full = '';
    let model = decision.selectedModel;
    try {
      for await (const chunk of this.aiService.streamChat(
        providerMessages,
        decision.selectedModel,
        input.signal,
      )) {
        if (chunk.delta) {
          full += chunk.delta;
          yield { event: 'delta', data: { text: chunk.delta } };
        }
        if (chunk.model) model = chunk.model;
        if (chunk.done) break;
      }
    } catch (error) {
      yield {
        event: 'error',
        data: {
          code: 'AI_UPSTREAM_FAILED',
          message: error instanceof Error ? error.message : 'unknown',
        },
      };
      return;
    }

    const assistant = store.appendMessage(session.id, input.userId, input.spaceId, {
      role: 'assistant',
      content: full,
      model,
      source: 'model',
    });
    const toolSuggestion = this.maybeTodoSuggestion(input.content, full);
    const uiPlan = this.maybeUiPlan(input.content);
    const studioProposal = this.maybeStudioProposal(input.spaceId, input.content);
    yield {
      event: 'done',
      data: { message: assistant, toolSuggestion, uiPlan, studioProposal },
    };
  }

  private toProviderMessages(
    sessionId: string,
    userId: string,
    spaceId: string,
  ): ProviderMessage[] {
    const session = this.get(sessionId, userId, spaceId);
    const usable = session.messages
      .filter((m) => m.role === 'system' || m.role === 'user' || m.role === 'assistant')
      .slice(-CONTEXT_MAX_MESSAGES);
    const messages: ProviderMessage[] = usable.map((m) => ({
      role: m.role as 'system' | 'user' | 'assistant',
      content: m.content,
    }));

    // Only inject confirmed memories when user explicitly enabled memory.
    const mem = this.memoryService.context(spaceId);
    if (mem.enabled && mem.items.length > 0) {
      const block = mem.items
        .map((m) => `- [${m.purpose}] ${m.content}`)
        .join('\n');
      messages.splice(1, 0, {
        role: 'system',
        content:
          'Authorized long-term memory snippets (user-enabled; revoked excluded):\n' +
          block,
      });
    }
    return messages;
  }

  private maybeTodoSuggestion(userText: string, assistantText: string) {
    const combined = `${userText}\n${assistantText}`;
    const match =
      combined.match(/(?:待办|提醒我|帮我记)\s*[：: ]?\s*([^\n。！？]{2,40})/) ??
      combined.match(/create a todo[:\s]+([^\n.]{2,40})/i);
    if (!match) return null;
    const title = match[1].trim();
    return {
      capabilityId: 'todo.create',
      params: { title },
      requiresApproval: true,
      note: 'Candidate only — not written until approved via capability gateway',
    };
  }

  private maybeUiPlan(userText: string) {
    if (!/周末|预算/.test(userText)) return null;
    return {
      schemaVersion: '0.1.0',
      planId: 'chat-weekend-budget',
      components: [
        {
          id: 't1',
          type: 'TextBlock',
          source: 'model',
          props: { text: '已生成周末预算草案（金额为估计）' },
        },
        {
          id: 'budget1',
          type: 'BudgetTable',
          source: 'estimate',
          props: {
            currency: 'CNY',
            totalEstimate: 800,
            rows: [
              { item: '交通', amount: 120, confidence: 'estimate' },
              { item: '餐饮', amount: 320, confidence: 'estimate' },
              { item: '活动', amount: 260, confidence: 'estimate' },
              { item: '机动', amount: 100, confidence: 'estimate' },
            ],
          },
        },
        {
          id: 'btn1',
          type: 'ButtonBlock',
          source: 'system',
          props: { label: '确认写入待办' },
          action: {
            actionId: 'todo.create',
            capabilityId: 'todo.create',
            params: { title: '周末家庭活动' },
            requiresApproval: true,
          },
        },
      ],
    };
  }

  private maybeStudioProposal(spaceId: string, userText: string) {
    if (!/(做|创建|生成).{0,8}(模块|日志)|私人功能|Personal Studio/i.test(userText)) {
      return null;
    }
    try {
      const proposal = this.studioService.propose(spaceId, userText);
      return {
        candidateId: proposal.candidateId,
        displayName: proposal.candidate?.displayName,
        moduleId: proposal.candidate?.id,
        fieldCount: proposal.candidate?.fields.length ?? 0,
        publishAvailable: false,
        disclaimer: proposal.disclaimer,
        note: '候选已生成；可 /v1/studio/candidates/:id/install-test 装入 Test（非发布）',
      };
    } catch {
      return {
        ok: false,
        publishAvailable: false,
        note: '需求未能生成合法候选，或包含禁止能力',
      };
    }
  }
}
