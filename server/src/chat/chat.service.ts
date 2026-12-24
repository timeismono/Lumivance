import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  Optional,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { AiService } from '../ai/ai.service';
import { GatewayService } from '../ai/gateway.service';
import { ModelCenterService } from '../ai/model-center.service';
import * as usage from '../ai/usage-ledger';
import type { ChatMessage as ProviderMessage } from '../ai/openai-compatible.adapter';
import { MemoryService } from '../memory/memory.service';
import { StudioService } from '../studio/studio.service';
import { detectStudioModuleIntent } from '../studio/studio.propose';
import * as store from './chat.store';
import { analyzeIntent, buildQuestion, clarificationBlocks, designSolution, proposalBlocks, wrapBlocks } from '../intent/intent-engine';
import { capabilityPromptBlock } from '../intent/capability-catalog';
import * as reqStore from '../intent/requirement.store';
import type { ProactivityMode, ResponseBlock } from '../intent/intent.types';
import { StreamSequencer } from './stream-events';

const CONTEXT_MAX_MESSAGES = 64;
const CONTEXT_HISTORY_CHARS = 16000;

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private readonly activeRequests = new Map<string, AbortController>();

  constructor(
    private readonly aiService: AiService,
    private readonly gatewayService: GatewayService,
    private readonly memoryService: MemoryService,
    private readonly studioService: StudioService,
    @Optional() private readonly modelCenter?: ModelCenterService,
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

  rename(sessionId: string, userId: string, spaceId: string, title: string) {
    const session = store.renameSession(sessionId, userId, spaceId, title);
    if (!session) throw new NotFoundException({ code: 'NOT_FOUND' });
    return { id: session.id, title: session.title };
  }

  setModel(sessionId: string, userId: string, spaceId: string, model?: string) {
    const session = store.setPreferredModel(sessionId, userId, spaceId, model);
    if (!session) throw new NotFoundException({ code: 'NOT_FOUND' });
    return { id: session.id, modelPreferred: session.modelPreferred };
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

  cancel(requestId: string, userId: string) {
    const key = `${userId}:${requestId}`;
    const ac = this.activeRequests.get(key);
    if (!ac) return { ok: false, code: 'REQUEST_NOT_FOUND' };
    ac.abort();
    return { ok: true, requestId };
  }

  async send(input: {
    sessionId: string;
    userId: string;
    spaceId: string;
    content: string;
    model?: string;
    mode?: ProactivityMode;
  }) {
    const budget = usage.checkBudget(input.userId, input.spaceId);
    if (!budget.allowed) {
      throw new ServiceUnavailableException({
        code: 'BUDGET_EXCEEDED',
        warning: budget.warning,
      });
    }

    const session = this.get(input.sessionId, input.userId, input.spaceId);
    store.appendMessage(session.id, input.userId, input.spaceId, {
      role: 'user',
      content: input.content,
      source: 'user',
    });

    const intentTurn = this.handleIntent(input);
    if (intentTurn) {
      const assistant = store.appendMessage(session.id, input.userId, input.spaceId, {
        role: 'assistant', content: intentTurn.text, source: 'model',
      });
      return { sessionId: session.id, model: 'intent-engine', message: assistant,
        studioProposal: intentTurn.studioProposal ?? null, intent: wrapBlocks(intentTurn.blocks) };
    }

    const route = this.resolveModel(
      input.userId,
      input.spaceId,
      input.model ?? session.modelPreferred,
    );
    if (!route.ok || !route.selectedModel) {
      throw new ServiceUnavailableException({
        code: 'NO_ELIGIBLE_MODEL',
        reason: route.reason,
      });
    }

    const providerMessages = this.toProviderMessages(
      session.id,
      input.userId,
      input.spaceId,
    );
    const started = Date.now();
    let result;
    try {
      if (this.modelCenter && route.providerId) {
        const adapter = this.modelCenter.buildAdapterForRoute(
          input.userId,
          input.spaceId,
          route.providerId,
        );
        result = await adapter.chat({
          messages: providerMessages,
          model: route.selectedModel,
          maxTokens: 4096,
        });
      } else {
        result = await this.aiService.chat(
          providerMessages,
          route.selectedModel,
        );
      }
    } catch (error) {
      usage.recordUsage({
        userId: input.userId,
        spaceId: input.spaceId,
        providerKind: route.providerKind ?? 'openai_compatible',
        model: route.selectedModel,
        conversationId: session.id,
        ok: false,
        latencyMs: Date.now() - started,
        usageUnknown: true,
        costBasis: 'unknown',
        errorCode: 'AI_UPSTREAM_FAILED',
      });
      throw error;
    }

    if (!String(result.content ?? '').trim()) {
      this.logger.warn(`empty_reply category=non_stream_empty model=${route.selectedModel} retry=1`);
      try {
        result = this.modelCenter && route.providerId
          ? await this.modelCenter.buildAdapterForRoute(input.userId, input.spaceId, route.providerId)
              .chat({ messages: providerMessages, model: route.selectedModel, maxTokens: 4096 })
          : await this.aiService.chat(providerMessages, route.selectedModel);
      } catch { /* fall through to EMPTY_REPLY below */ }
    }
    if (!String(result.content ?? '').trim()) {
      this.logger.warn(`empty_reply category=non_stream_empty_after_retry model=${route.selectedModel}`);
      throw new ServiceUnavailableException({ code: 'EMPTY_REPLY', message: '模型返回了空内容，请重新发送。' });
    }
    usage.recordUsage({
      userId: input.userId,
      spaceId: input.spaceId,
      providerKind: route.providerKind ?? 'openai_compatible',
      model: result.model || route.selectedModel,
      conversationId: session.id,
      ok: true,
      latencyMs: Date.now() - started,
      promptTokens: result.usage?.promptTokens ?? null,
      completionTokens: result.usage?.completionTokens ?? null,
      totalTokens: result.usage?.totalTokens ?? null,
      usageUnknown: !result.usage?.totalTokens,
      costBasis: result.usage?.totalTokens ? 'upstream' : 'unknown',
    });

    const uiPlan = this.maybeUiPlan(input.content);
    const assistant = store.appendMessage(session.id, input.userId, input.spaceId, {
      role: 'assistant',
      content: result.content,
      model: result.model || route.selectedModel,
      source: 'model',
      uiPlan: uiPlan ?? undefined,
    });

    const toolSuggestion = this.maybeTodoSuggestion(input.content, result.content);
    const studioProposal = this.maybeStudioProposal(input.spaceId, input.content);

    return {
      sessionId: session.id,
      model: route.selectedModel,
      routeReason: route.reason,
      routeSource: route.source,
      message: assistant,
      usage: result.usage,
      toolSuggestion,
      uiPlan,
      studioProposal,
      budgetWarning: budget.warning,
    };
  }

  async *streamSend(input: {
    sessionId: string;
    userId: string;
    spaceId: string;
    content: string;
    model?: string;
    signal?: AbortSignal;
    requestId?: string;
    mode?: ProactivityMode;
  }) {
    const requestId = input.requestId ?? randomUUID();
    const seq = new StreamSequencer(input.sessionId, requestId);
    const key = `${input.userId}:${requestId}`;
    if (this.activeRequests.has(key)) {
      yield seq.next('response.failed', { code: 'REQUEST_IN_PROGRESS' });
      return;
    }
    const budget = usage.checkBudget(input.userId, input.spaceId);
    if (!budget.allowed) {
      yield seq.next('response.failed', {
        code: 'BUDGET_EXCEEDED',
        warning: budget.warning,
      });
      return;
    }

    const session = this.get(input.sessionId, input.userId, input.spaceId);
    store.appendMessage(session.id, input.userId, input.spaceId, {
      role: 'user',
      content: input.content,
      source: 'user',
      requestId,
    });

    const intentTurn = this.handleIntent(input);
    if (intentTurn) {
      yield seq.next('response.started', { model: 'intent-engine', source: 'h02' });
      yield seq.next('response.text.delta', { text: intentTurn.text });
      const assistant = store.appendMessage(session.id, input.userId, input.spaceId, {
        role: 'assistant', content: intentTurn.text, source: 'model', requestId,
      });
      yield seq.next('response.completed', {
        message: assistant, studioProposal: intentTurn.studioProposal ?? null,
        intent: wrapBlocks(intentTurn.blocks), truncated: false,
      });
      return;
    }

    const route = this.resolveModel(
      input.userId,
      input.spaceId,
      input.model ?? session.modelPreferred,
    );
    if (!route.ok || !route.selectedModel) {
      yield seq.next('response.failed', {
        code: 'NO_ELIGIBLE_MODEL',
        reason: route.reason,
      });
      return;
    }

    const providerMessages = this.toProviderMessages(
      session.id,
      input.userId,
      input.spaceId,
    );

    const ac = new AbortController();
    this.activeRequests.set(key, ac);
    const onAbort = () => ac.abort();
    input.signal?.addEventListener('abort', onAbort);

    try {
      yield seq.next('response.started', {
        model: route.selectedModel,
        source: route.source,
      });
      yield seq.next('response.route', {
        model: route.selectedModel,
        reason: route.reason,
        source: route.source,
        providerId: route.providerId,
      });

      if (input.signal?.aborted) ac.abort();
      if (ac.signal.aborted) {
        yield seq.next('response.cancelled', { partial: false });
        return;
      }
      let attempt = 0;
      const traceAttempt = (kind: string) => {
        const id = /^[a-zA-Z0-9_-]{1,100}$/.test(requestId) ? requestId : 'redacted';
        this.logger.log(`provider_attempt requestId=${id} attemptId=${randomUUID()} ordinal=${++attempt} kind=${kind}`);
      };
      let full = '';
      let sawReasoningOnly = false;
      let finishReason: string | undefined;
      let truncated = false;
      let model = route.selectedModel;
      const started = Date.now();
      const makeStream = (messages: ProviderMessage[]) =>
        this.modelCenter && route.providerId
          ? this.modelCenter
              .buildAdapterForRoute(input.userId, input.spaceId, route.providerId)
              .streamChat({
                messages,
                model: route.selectedModel,
                maxTokens: 4096,
                signal: ac.signal,
              })
          : this.aiService.streamChat(messages, route.selectedModel, ac.signal);
      try {
        // Up to 2 legs: if upstream stops with finish_reason=length, continue
        // once from the partial text instead of ending mid-sentence.
        for (let leg = 0; leg < 2; leg++) {
          const messages: ProviderMessage[] =
            leg === 0
              ? providerMessages
              : [
                  ...providerMessages,
                  { role: 'assistant', content: full },
                  {
                    role: 'user',
                    content:
                      '请从上文中断处直接继续，不要重复已写内容，不要加任何开场白。',
                  },
                ];
          finishReason = undefined;
          if (ac.signal.aborted) {
            yield seq.next('response.cancelled', { partial: full.length > 0 });
            return;
          }
          traceAttempt(leg === 0 ? 'stream' : 'continue');
          for await (const chunk of makeStream(messages)) {
            if (ac.signal.aborted) {
              yield seq.next('response.cancelled', { partial: full.length > 0 });
              return;
            }
            if (chunk.delta) {
              full += chunk.delta;
              yield seq.next('response.text.delta', { text: chunk.delta });
            }
            if ((chunk as any).reasoningOnly) sawReasoningOnly = true;
            if ((chunk as any).finishReason) finishReason = (chunk as any).finishReason;
            if (chunk.model) model = chunk.model;
            if (chunk.done) break;
          }
          if (finishReason !== 'length' || !full.trim()) break;
          if (leg === 0) {
            this.logger.warn(`truncated_reply category=length_continue model=${model} chars=${full.length}`);
          } else {
            truncated = true;
            this.logger.warn(`truncated_reply category=length_after_continue model=${model} chars=${full.length}`);
          }
        }
      } catch (error) {
        if (ac.signal.aborted) {
          yield seq.next('response.cancelled', { partial: full.length > 0 });
          return;
        }
        if (full.trim()) {
          // Mid-stream break with partial text: keep it, mark truncated so the
          // client offers 继续生成 instead of discarding the reply.
          truncated = true;
          this.logger.warn(
            `truncated_reply category=stream_break model=${model} chars=${full.length} requestId=${requestId}`,
          );
        } else {
        usage.recordUsage({
          userId: input.userId,
          spaceId: input.spaceId,
          providerKind: route.providerKind ?? 'openai_compatible',
          model: route.selectedModel,
          conversationId: session.id,
          requestId,
          ok: false,
          latencyMs: Date.now() - started,
          usageUnknown: true,
          costBasis: 'unknown',
          errorCode: 'AI_UPSTREAM_FAILED',
        });
        const reason = error instanceof Error ? error.message : '';
        const code = ['MODEL_AUTH_FAILED','MODEL_RATE_LIMITED','MODEL_QUOTA_EXCEEDED','PROVIDER_PROTOCOL_ERROR'].includes(reason)
          ? reason : reason === 'stream_idle_timeout' ? 'MODEL_TIMEOUT'
          : reason === 'upstream_incomplete_stream' ? 'STREAM_INTERRUPTED' : 'AI_UPSTREAM_FAILED';
        yield seq.next('response.failed', { code, message: code });
        return;
        }
      }

      const uiPlanEarly = this.maybeUiPlan(input.content);
      if (!full.trim() && !ac.signal.aborted) {
        const category = sawReasoningOnly ? 'reasoning_only' : finishReason ? `finish_${finishReason}` : 'no_text_frames';
        this.logger.warn(`empty_reply category=${category} model=${model} retry=non_stream`);
        try {
          traceAttempt('non_stream_recovery');
          const retry = this.modelCenter && route.providerId
            ? await this.modelCenter.buildAdapterForRoute(input.userId, input.spaceId, route.providerId)
                .chat({ messages: providerMessages, model: route.selectedModel, maxTokens: 4096 })
            : await this.aiService.chat(providerMessages, route.selectedModel);
          if (ac.signal.aborted) {
            yield seq.next('response.cancelled', {partial: false});
            return;
          }
          if (String(retry.content ?? '').trim()) {
            full = String(retry.content);
            if (retry.model) model = retry.model;
            yield seq.next('response.text.delta', { text: full });
          }
        } catch (e) {
          this.logger.warn(`empty_reply category=retry_failed model=${model} error=${e instanceof Error ? e.name : 'unknown'}`);
        }
      }
      if (ac.signal.aborted) {
        yield seq.next('response.cancelled', {partial: !!full.trim()});
        return;
      }
      if (!full.trim() && !uiPlanEarly?.components?.length) {
        this.logger.warn(`empty_reply category=empty_after_retry model=${model}`);
        usage.recordUsage({
          userId: input.userId, spaceId: input.spaceId,
          providerKind: route.providerKind ?? 'openai_compatible', model,
          conversationId: session.id, requestId, ok: false,
          latencyMs: Date.now() - started, usageUnknown: true,
          costBasis: 'unknown', errorCode: 'EMPTY_REPLY',
        });
        yield seq.next('response.failed', {
          code: 'EMPTY_REPLY',
          message: '模型返回了空内容，请重新发送一次。',
        });
        return;
      }
      usage.recordUsage({
        userId: input.userId,
        spaceId: input.spaceId,
        providerKind: route.providerKind ?? 'openai_compatible',
        model,
        conversationId: session.id,
        requestId,
        ok: true,
        latencyMs: Date.now() - started,
        usageUnknown: true,
        costBasis: 'unknown',
      });

      const uiPlan = uiPlanEarly;
      // If upstream yields empty text but we have a validated UI plan, surface plan text.
      let assistantContent = full;
      if (!assistantContent.trim() && uiPlan?.components?.length) {
        const textComp = uiPlan.components.find(
          (c: any) =>
            (c.type === 'TextBlock' || c.type === 'Text') &&
            typeof c?.props?.text === 'string',
        ) as { props?: { text?: string } } | undefined;
        assistantContent =
          textComp?.props?.text?.trim() ||
          '已生成结构化卡片（模型未返回额外正文）。';
      }
      let assistant;
      try {
        assistant = store.appendMessage(session.id, input.userId, input.spaceId, {
          role: 'assistant',
          content: assistantContent,
          model,
          source: 'model',
          requestId,
          uiPlan: uiPlan ?? undefined,
        });
      } catch {
        // Never expose filesystem paths or provider content in an error.
      }
      if (!assistant) {
        yield seq.next('response.failed', {
          code: 'CHAT_SAVE_FAILED',
          message: '回答未能保存。请保留当前显示的正文并检查本地存储。',
        });
        return;
      }
      const toolSuggestion = this.maybeTodoSuggestion(input.content, full);
      const studioProposal = this.maybeStudioProposal(input.spaceId, input.content);
      if (uiPlan) {
        yield seq.next('response.artifact.created', {
          kind: 'ui_plan',
          uiPlan,
        });
      }
      if (toolSuggestion) {
        yield seq.next('response.tool.started', {
          suggestion: true,
          ...toolSuggestion,
        });
      }
      yield seq.next('response.completed', {
        message: assistant,
        toolSuggestion,
        uiPlan,
        studioProposal,
        truncated,
        finishReason,
      });
    } finally {
      input.signal?.removeEventListener('abort', onAbort);
      this.activeRequests.delete(key);
    }
  }

  /** H02: clarification / proposal turns handled without a model call. */
  private handleIntent(input: {sessionId:string;userId:string;spaceId:string;content:string;mode?:ProactivityMode}):
    { text: string; blocks: ResponseBlock[]; studioProposal?: any } | null {
    const mode = input.mode ?? 'balanced';
    const text = input.content.trim();
    if (text.startsWith("【行动规划】目标：")) return null;
    const active = reqStore.activeTask(input.userId, input.spaceId, input.sessionId);
    if (active) {
      if (/^(取消|不用了|算了|停止)/.test(text)) {
        active.state = 'CANCELLED'; reqStore.updateTask(active, 'cancelled');
        return { text: '好，这个需求先取消了，随时可以重新开始。', blocks: [{type:'TEXT',text:'好，这个需求先取消了。',taskId:active.taskId,state:active.state}] };
      }
      const reject = text.match(/(?:不要|不需要|不用)([^，。；;]{2,12})/);
      if (reject && active.proposal) {
        active.rejected.push(reject[1]); active.state = 'REVISING';
        active.proposal = designSolution(active); active.state = 'REVIEWING';
        reqStore.updateTask(active, 'rejected_feature');
        return { text: `好，去掉「${reject[1]}」，方案已更新。`, blocks: proposalBlocks(active) };
      }
      if (/^(确认|就这样|可以|好，就|采用)/.test(text) && active.proposal) {
        active.state = 'CONFIRMED'; reqStore.updateTask(active, 'confirmed');
        const studioProposal = this.maybeStudioProposal(input.spaceId,
          `创建${active.proposal.title}模块 ${Object.values(active.answered).join(' ')} ${active.originalGoal}`, active.proposal);
        active.state = 'HANDOFF'; reqStore.updateTask(active, 'studio_handoff');
        return { text: '方案已确认，已交给 Studio 生成模块候选，发布前还会请你审批。',
          blocks: [{type:'TEXT',text:'方案已确认，等待发布审批。',taskId:active.taskId,state:active.state}], studioProposal };
      }
      // Natural-language answer to the pending question.
      const q = active.openQuestions.find((x) => x.status === 'pending');
      if (q) { q.status = 'answered'; q.answer = text; active.answered[q.questionId] = text; }
      active.confirmed.push(text); active.state = 'DESIGNING';
      active.proposal = designSolution(active); active.state = 'REVIEWING';
      reqStore.updateTask(active, 'answered');
      return { text: '明白了，方案草案如下。', blocks: proposalBlocks(active) };
    }
    const analysis = analyzeIntent(text, mode);
    if (!analysis.needsClarification) return null;
    const task = reqStore.createTask({
      userId: input.userId, spaceId: input.spaceId, conversationId: input.sessionId,
      originalGoal: text, intents: analysis.intents, state: 'CLARIFYING',
      explicit: analysis.explicit, inferred: analysis.inferred, suggestions: [],
      confirmed: [], rejected: [], openQuestions: [], answered: {},
    });
    const question = buildQuestion(task, analysis.domain);
    task.openQuestions.push(question); reqStore.updateTask(task, 'clarifying');
    return { text: question.title, blocks: clarificationBlocks(task, question) };
  }

  private resolveModel(
    userId: string,
    spaceId: string,
    requested?: string,
  ): {
    ok: boolean;
    selectedModel?: string;
    reason: string;
    source?: string;
    providerId?: string;
    providerKind?: string;
  } {
    if (this.modelCenter) {
      const r = this.modelCenter.resolveRoute(userId, spaceId, requested);
      if (r.ok) {
        return {
          ok: true,
          selectedModel: r.model,
          reason: r.source,
          source: r.source,
          providerId: r.providerId,
          providerKind: r.providerKind,
        };
      }
      return { ok: false, reason: r.reason };
    }
    const decision = this.gatewayService.decideRoute(userId, 'text');
    return {
      ok: decision.ok,
      selectedModel: requested ?? decision.selectedModel,
      reason: decision.reason,
      source: 'gateway_weights',
      providerId: 'system.env',
      providerKind: 'openai_compatible',
    };
  }

  private toProviderMessages(
    sessionId: string,
    userId: string,
    spaceId: string,
  ): ProviderMessage[] {
    const session = this.get(sessionId, userId, spaceId);
    const initial = session.messages.find(m => m.role === 'system');
    const recent: typeof session.messages = [];
    let available = CONTEXT_HISTORY_CHARS;
    for (let i = session.messages.length - 1; i >= 0; i--) {
      const message = session.messages[i];
      if (message.role !== 'user' && message.role !== 'assistant') continue;
      // Always include the current question. Trim older turns to the local budget.
      if (recent.length && message.content.length > available) break;
      recent.push(message);
      available -= message.content.length;
      if (recent.length >= CONTEXT_MAX_MESSAGES - (initial ? 1 : 0)) break;
    }
    recent.reverse();
    const usable = initial ? [initial, ...recent] : recent;
    const messages: ProviderMessage[] = usable.map((m) => ({
      role: m.role as 'system' | 'user' | 'assistant',
      content: m.content,
    }));

    messages.unshift({ role: 'system', content: capabilityPromptBlock() });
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
    if (userText.startsWith("【行动规划】目标：")) return null;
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
    if (userText.startsWith("【行动规划】目标：")) return null;
    if (/周末|预算/.test(userText)) {
      return {
        schemaVersion: '0.1.0',
        planId: 'chat-weekend-budget',
        components: [
          {
            id: 't1',
            type: 'TextBlock',
            source: 'model',
            props: {
              text: '已生成周末家庭活动草案（金额为估算，未验证实时价格）',
            },
          },
          {
            id: 'tl1',
            type: 'TimelineBlock',
            source: 'estimate',
            props: {
              items: [
                { time: '周六 10:00', title: '户外公园 / 轻徒步' },
                { time: '周六 12:30', title: '家庭午餐' },
                { time: '周日 14:00', title: '室内展览或亲子工坊' },
              ],
            },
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
            id: 'check1',
            type: 'ListBlock',
            source: 'model',
            props: {
              style: 'checklist',
              items: ['确认出行人数', '预约场馆', '准备防晒/雨具', '预留机动金'],
            },
          },
          {
            id: 'btn1',
            type: 'ButtonBlock',
            source: 'system',
            props: { label: '保存方案到待办（需确认）' },
            action: {
              actionId: 'todo.create',
              capabilityId: 'todo.create',
              params: {
                title: '周末家庭活动（预算800）',
                idempotencyKey: 'genui-weekend-todo-v1',
              },
              requiresApproval: true,
              note: 'artifact.created ≠ executed; must approve via Capability Gateway',
            },
          },
          {
            id: 'btn2',
            type: 'ButtonBlock',
            source: 'system',
            props: { label: '写入 Today 日程（需确认）' },
            action: {
              actionId: 'schedule.create',
              capabilityId: 'schedule.create',
              params: {
                title: '周末家庭活动',
                startAt: new Date(
                  Date.now() + ((6 - new Date().getDay() + 7) % 7 || 7) * 86400000,
                )
                  .toISOString()
                  .replace(/T.*/, 'T10:00:00.000Z'),
                idempotencyKey: 'genui-weekend-schedule-v1',
              },
              requiresApproval: true,
              note: 'artifact.created ≠ executed; must approve via Capability Gateway',
            },
          },
        ],
      };
    }
    if (/学习计划|七天|未来7天|未来七天/.test(userText)) {
      return {
        schemaVersion: '0.1.0',
        planId: 'chat-study-7day',
        source: 'model_heuristic',
        components: [
          {
            id: 't1',
            type: 'TextBlock',
            source: 'estimate',
            props: {
              text: '已生成未来七天学习计划草案（时长为估算，需你确认后写入待办）。',
            },
          },
          {
            id: 'list1',
            type: 'ListBlock',
            source: 'estimate',
            props: {
              style: 'checklist',
              items: [
                'D1 明确目标与材料',
                'D2 核心概念精读',
                'D3 练习题 30 分钟',
                'D4 错题复盘',
                'D5 小结输出',
                'D6 模拟检测',
                'D7 复盘与调整',
              ],
            },
          },
          {
            id: 'btn1',
            type: 'ButtonBlock',
            source: 'system',
            props: { label: '确认创建「七天学习计划」待办' },
            action: {
              actionId: 'todo.create',
              capabilityId: 'todo.create',
              params: {
                title: '七天学习计划',
                idempotencyKey: 'genui-study-7day-todo-v1',
              },
              requiresApproval: true,
              note: 'artifact.created ≠ executed; must approve via Capability Gateway',
            },
          },
        ],
      };
    }
    if (/待办|完成情况|一周/.test(userText)) {
      return {
        schemaVersion: '0.1.0',
        planId: 'chat-todo-summary',
        source: 'auth_gated',
        components: [
          {
            id: 't1',
            type: 'TextBlock',
            source: 'system',
            props: {
              text: '将在获得授权后读取真实待办数据。未授权前不编造统计。',
            },
          },
          {
            id: 'stat1',
            type: 'StatCard',
            source: 'pending_auth',
            props: {
              label: '待办完成率',
              value: '—',
              note: '需本机授权读取待办投影',
            },
          },
          {
            id: 'btn1',
            type: 'ButtonBlock',
            source: 'system',
            props: { label: '保存「复盘一周待办」提醒到待办' },
            action: {
              actionId: 'todo.create',
              capabilityId: 'todo.create',
              params: { title: '复盘一周待办完成情况' },
              requiresApproval: true,
            },
          },
        ],
      };
    }
    return null;
  }

  private maybeStudioProposal(spaceId: string, userText: string, solution?: any) {
    if (userText.startsWith("【行动规划】目标：")) return null;
    if (!detectStudioModuleIntent(userText)) return null;
    try {
      const proposal = this.studioService.propose(spaceId, userText, solution);
      const plan = (proposal.candidate?.views ?? []).find(
        (v: any) => v?.type === 'checkin_plan',
      ) as { days?: unknown[] } | undefined;
      return {
        ok: true,
        candidateId: proposal.candidateId,
        displayName: proposal.candidate?.displayName,
        moduleId: proposal.candidate?.id,
        fieldCount: proposal.candidate?.fields.length ?? 0,
        checkinDays: Array.isArray(plan?.days) ? plan.days.length : 0,
        publishAvailable: true,
        disclaimer: proposal.disclaimer,
        note: '模块候选已生成，确认后经审批发布到生活页私人分类',
      };
    } catch {
      return {
        ok: false,
        publishAvailable: true,
        note: '需求未能生成合法候选，或包含禁止能力',
      };
    }
  }
}
