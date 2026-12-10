import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GatewayService } from '../ai/gateway.service';
import * as store from './agent.store';
import type { AgentEvent, AgentLimits, AgentRun, AgentStep } from './agent.types';
import {
  DEFAULT_AGENT_LIMITS,
  isTerminal,
  normalizeStatus,
  PREAUTH_ALLOWLIST_DEFAULT,
} from './agent.types';
import { randomUUID } from 'crypto';

const CONCURRENCY_PER_SPACE = 2;

@Injectable()
export class AgentService {
  constructor(private readonly gatewayService: GatewayService) {}

  policy() {
    return {
      stage: 'Agent Engine (U05-B)',
      defaultAutonomy: 'approve_each',
      limitedPreauth: true,
      highRiskNeverAuto: true,
      defaultAllowlist: [...PREAUTH_ALLOWLIST_DEFAULT],
      statuses: [
        'DRAFT',
        'PLANNING',
        'READY',
        'RUNNING',
        'AWAITING_APPROVAL',
        'PAUSED',
        'RETRYING',
        'SUCCEEDED',
        'FAILED',
        'CANCELLED',
      ],
      limits: DEFAULT_AGENT_LIMITS,
      concurrencyPerSpace: CONCURRENCY_PER_SPACE,
      notes: [
        'Task status is driven only by Capability Gateway tick results',
        'No timer-based fake completion; model text alone never marks SUCCEEDED',
        'High-risk capabilities always require explicit bound approval',
        'Side-effect steps use idempotency keys and do not auto-retry unconditionally',
      ],
    };
  }

  createPreauth(
    spaceId: string,
    userId: string,
    body: {
      allowedCapabilities?: string[];
      maxSteps?: number;
      maxWrites?: number;
      ttlMs?: number;
    },
  ) {
    this.gatewayService.setAutonomy(userId, 'limited_preauth');
    return store.createGrant({
      spaceId,
      userId,
      ...body,
    });
  }

  listPreauth(spaceId: string, userId: string) {
    return { items: store.listGrants(spaceId, userId) };
  }

  revokePreauth(spaceId: string, userId: string, grantId: string) {
    if (!store.revokeGrant(spaceId, userId, grantId)) {
      throw new NotFoundException({ code: 'GRANT_NOT_FOUND' });
    }
    return { ok: true };
  }

  private pushEvent(
    run: AgentRun,
    type: string,
    detail?: Record<string, unknown>,
  ) {
    const ev: AgentEvent = {
      id: randomUUID(),
      at: new Date().toISOString(),
      type,
      detail,
    };
    run.events = [...(run.events ?? []), ev];
  }

  private ensureLimits(run: AgentRun): AgentLimits {
    if (run.limits) {
      run.budget = {
        maxSteps: run.limits.maxSteps,
        maxWrites: run.limits.maxWrites,
        writesUsed: run.limits.writesUsed,
      };
      return run.limits;
    }
    run.limits = {
      ...DEFAULT_AGENT_LIMITS,
      maxSteps: run.budget?.maxSteps ?? DEFAULT_AGENT_LIMITS.maxSteps,
      maxWrites: run.budget?.maxWrites ?? DEFAULT_AGENT_LIMITS.maxWrites,
      writesUsed: run.budget?.writesUsed ?? 0,
      modelCallsUsed: 0,
      toolCallsUsed: 0,
      tokensUsed: 0,
      startedAt: null,
    };
    run.events = run.events ?? [];
    return run.limits;
  }

  private buildLimits(partial?: Partial<AgentLimits>): AgentLimits {
    return {
      ...DEFAULT_AGENT_LIMITS,
      ...partial,
      writesUsed: 0,
      modelCallsUsed: 0,
      toolCallsUsed: 0,
      tokensUsed: 0,
      startedAt: null,
    };
  }

  /** Build a deterministic morning brief plan (no model required). */
  createMorningBrief(
    spaceId: string,
    userId: string,
    opts?: { preauthGrantId?: string; includeTodoWrite?: boolean },
  ) {
    const steps: AgentStep[] = [
      {
        id: randomUUID(),
        capabilityId: 'safe.query.status',
        params: {},
        status: 'pending',
      },
      {
        id: randomUUID(),
        capabilityId: 'life.records.query',
        params: {},
        status: 'pending',
      },
      {
        id: randomUUID(),
        capabilityId: 'todo.suggest',
        params: { title: '查看今日待办' },
        status: 'pending',
      },
    ];
    if (opts?.includeTodoWrite) {
      steps.push({
        id: randomUUID(),
        capabilityId: 'todo.create',
        params: {
          title: '晨间例行检查',
          idempotencyKey: `morning-todo-${spaceId}`,
        },
        status: 'pending',
        idempotencyKey: `morning-todo-${spaceId}`,
      });
    }
    const limits = this.buildLimits({
      maxSteps: steps.length,
      maxWrites: opts?.includeTodoWrite ? 1 : 0,
      maxToolCalls: steps.length + 2,
    });
    const run = store.createRun({
      spaceId,
      userId,
      title: '晨间简报',
      goal: '汇总今日状态并可选写入晨间检查待办',
      status: 'READY',
      steps,
      budget: {
        maxSteps: limits.maxSteps,
        maxWrites: limits.maxWrites,
        writesUsed: 0,
      },
      limits,
      events: [],
      preauthGrantId: opts?.preauthGrantId ?? null,
    });
    this.pushEvent(run, 'task.created', { kind: 'morning_brief' });
    return store.updateRun(spaceId, run) ?? run;
  }

  listRuns(spaceId: string, userId: string) {
    return {
      items: store.listRuns(spaceId, userId).map((r) => {
        this.ensureLimits(r);
        return { ...r, status: normalizeStatus(r.status) };
      }),
    };
  }

  getRun(spaceId: string, runId: string) {
    const run = store.getRun(spaceId, runId);
    if (!run) throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    this.ensureLimits(run);
    return { ...run, status: normalizeStatus(run.status) };
  }

  private countActive(spaceId: string) {
    const dbRuns = store.listRuns(spaceId, ''); // filtered below
    // listRuns filters by userId — use get all via store internal
    void dbRuns;
    return store
      .listAllRuns(spaceId)
      .filter((r) => {
        const s = normalizeStatus(r.status);
        return s === 'RUNNING' || s === 'AWAITING_APPROVAL' || s === 'RETRYING';
      }).length;
  }

  /**
   * Advance a run: execute pending steps until pause/complete/fail.
   * Status transitions come only from real gateway outcomes.
   */
  tick(
    spaceId: string,
    userId: string,
    runId: string,
    opts?: { approvalToken?: string; stepId?: string },
  ) {
    const run = store.getRun(spaceId, runId);
    if (!run) throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    if (run.userId !== userId) throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    const limits = this.ensureLimits(run);
    const status = normalizeStatus(run.status);
    if (isTerminal(status)) {
      return { ...run, status };
    }

    if (status === 'PAUSED' && !opts?.approvalToken && !opts?.stepId) {
      // resume requires explicit tick; allow continuing pending steps
    }

    if (this.countActive(spaceId) >= CONCURRENCY_PER_SPACE && status === 'READY') {
      this.pushEvent(run, 'task.concurrency_deferred', {
        limit: CONCURRENCY_PER_SPACE,
      });
      // still allow this tick to proceed once claimed
    }

    run.status = 'RUNNING';
    if (!limits.startedAt) limits.startedAt = new Date().toISOString();
    this.pushEvent(run, 'task.tick', { stepId: opts?.stepId });

    if (
      limits.startedAt &&
      Date.now() - new Date(limits.startedAt).getTime() > limits.maxDurationMs
    ) {
      run.status = 'FAILED';
      run.result = { error: 'max_duration_exceeded' };
      this.pushEvent(run, 'task.failed', { reason: 'max_duration_exceeded' });
      return store.updateRun(spaceId, run) ?? run;
    }

    const grant = run.preauthGrantId
      ? store.getGrant(spaceId, run.preauthGrantId)
      : null;
    const preauth =
      grant && !grant.revokedAt
        ? {
            grantId: grant.id,
            allowedCapabilities: grant.allowedCapabilities,
            expiresAt: grant.expiresAt,
            revoked: false,
          }
        : undefined;

    let executed = 0;
    for (const step of run.steps) {
      if (opts?.stepId && step.id !== opts.stepId) continue;
      if (step.status === 'done' || step.status === 'skipped') continue;
      if (step.status === 'denied' || step.status === 'failed') continue;

      if (executed >= limits.maxSteps || limits.toolCallsUsed >= limits.maxToolCalls) {
        run.status = 'FAILED';
        run.result = { error: 'max_steps_or_tools_exceeded' };
        this.pushEvent(run, 'task.failed', { reason: 'budget_exceeded' });
        store.updateRun(spaceId, run);
        return run;
      }

      if (limits.tokensUsed >= limits.maxTokenBudget) {
        run.status = 'FAILED';
        run.result = { error: 'token_budget_exceeded' };
        this.pushEvent(run, 'task.failed', { reason: 'token_budget_exceeded' });
        store.updateRun(spaceId, run);
        return run;
      }

      const cap = this.gatewayService.getCapability(step.capabilityId);
      const isWrite = !!cap?.requiresApproval;
      if (isWrite && limits.writesUsed >= limits.maxWrites) {
        step.status = 'skipped';
        step.reason = 'write_budget_exhausted';
        this.pushEvent(run, 'step.skipped', {
          stepId: step.id,
          reason: 'write_budget_exhausted',
        });
        continue;
      }

      step.status = 'running';
      step.startedAt = new Date().toISOString();
      step.attempt = (step.attempt ?? 0) + 1;
      limits.toolCallsUsed += 1;

      const params = { ...step.params };
      if (step.idempotencyKey && !params.idempotencyKey) {
        params.idempotencyKey = step.idempotencyKey;
      }

      const result = this.gatewayService.executeCapability({
        userId,
        spaceId,
        capabilityId: step.capabilityId,
        params,
        approvalToken: opts?.approvalToken,
        autonomy: grant
          ? 'limited_preauth'
          : this.gatewayService.getAutonomy(userId),
        preauth,
      });

      if (!result.ok) {
        if (result.reason === 'approval_required') {
          step.status = 'needs_approval';
          step.reason = 'approval_required';
          run.status = 'AWAITING_APPROVAL';
          this.pushEvent(run, 'task.awaiting_approval', {
            stepId: step.id,
            capabilityId: step.capabilityId,
            params,
          });
          store.updateRun(spaceId, run);
          return { ...run, status: 'AWAITING_APPROVAL' };
        }

        // Side-effect failures: do not unconditional retry
        if (isWrite) {
          step.status = 'failed';
          step.reason = result.reason;
          run.status = 'FAILED';
          this.pushEvent(run, 'step.failed', {
            stepId: step.id,
            reason: result.reason,
          });
          store.updateRun(spaceId, run);
          return run;
        }

        if ((step.attempt ?? 1) <= limits.maxRetries) {
          step.status = 'retrying';
          run.status = 'RETRYING';
          this.pushEvent(run, 'step.retrying', {
            stepId: step.id,
            attempt: step.attempt,
            reason: result.reason,
          });
          store.updateRun(spaceId, run);
          // leave as retrying; next tick will re-run
          return run;
        }

        step.status = 'denied';
        step.reason = result.reason;
        run.status = 'FAILED';
        this.pushEvent(run, 'task.failed', { reason: result.reason });
        store.updateRun(spaceId, run);
        return run;
      }

      step.status = 'done';
      step.finishedAt = new Date().toISOString();
      step.result = 'result' in result ? result.result : result;
      if (isWrite) {
        limits.writesUsed += 1;
        run.budget.writesUsed = limits.writesUsed;
      }
      executed += 1;
      this.pushEvent(run, 'step.done', {
        stepId: step.id,
        capabilityId: step.capabilityId,
        idempotent: 'idempotent' in result ? result.idempotent : false,
      });
      if (opts?.approvalToken) opts = { ...opts, approvalToken: undefined };
    }

    const awaiting = run.steps.some((s) => s.status === 'needs_approval');
    const retrying = run.steps.some((s) => s.status === 'retrying');
    const pending = run.steps.some((s) => s.status === 'pending');

    if (awaiting) {
      run.status = 'AWAITING_APPROVAL';
    } else if (retrying) {
      run.status = 'RETRYING';
    } else if (pending) {
      run.status = 'PAUSED';
      this.pushEvent(run, 'task.paused', { reason: 'pending_steps_remain' });
    } else {
      run.status = 'SUCCEEDED';
      run.result = {
        stepsDone: run.steps.filter((s) => s.status === 'done').length,
        writesUsed: limits.writesUsed,
        toolCallsUsed: limits.toolCallsUsed,
      };
      this.pushEvent(run, 'task.succeeded', run.result as Record<string, unknown>);
    }

    return store.updateRun(spaceId, run) ?? run;
  }

  pause(spaceId: string, userId: string, runId: string) {
    const run = this.getRun(spaceId, runId);
    if (run.userId !== userId) throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    if (isTerminal(run.status)) return run;
    run.status = 'PAUSED';
    this.pushEvent(run, 'task.paused', { reason: 'user' });
    return store.updateRun(spaceId, run) ?? run;
  }

  resume(spaceId: string, userId: string, runId: string) {
    const run = store.getRun(spaceId, runId);
    if (!run || run.userId !== userId) {
      throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    }
    this.ensureLimits(run);
    if (isTerminal(run.status)) return run;
    if (normalizeStatus(run.status) === 'AWAITING_APPROVAL') {
      return run;
    }
    run.status = 'READY';
    this.pushEvent(run, 'task.resumed', {});
    store.updateRun(spaceId, run);
    return this.tick(spaceId, userId, runId);
  }

  cancel(spaceId: string, userId: string, runId: string) {
    const run = this.getRun(spaceId, runId);
    if (run.userId !== userId) throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    run.status = 'CANCELLED';
    this.pushEvent(run, 'task.cancelled', {});
    return store.updateRun(spaceId, run);
  }

  createCustomRun(
    spaceId: string,
    userId: string,
    body: {
      title: string;
      goal?: string;
      steps: Array<{
        capabilityId: string;
        params?: Record<string, unknown>;
        idempotencyKey?: string;
      }>;
      preauthGrantId?: string;
      maxWrites?: number;
      maxSteps?: number;
      maxToolCalls?: number;
      maxRetries?: number;
      maxDurationMs?: number;
      maxTokenBudget?: number;
    },
  ) {
    if (!body.steps?.length) {
      throw new BadRequestException({ code: 'EMPTY_PLAN' });
    }
    if (body.steps.length > DEFAULT_AGENT_LIMITS.maxSteps) {
      throw new BadRequestException({ code: 'TOO_MANY_STEPS' });
    }
    for (const s of body.steps) {
      if (!this.gatewayService.getCapability(s.capabilityId)) {
        throw new BadRequestException({
          code: 'UNKNOWN_CAPABILITY',
          capabilityId: s.capabilityId,
        });
      }
    }
    const steps: AgentStep[] = body.steps.map((s) => ({
      id: randomUUID(),
      capabilityId: s.capabilityId,
      params: s.params ?? {},
      status: 'pending',
      idempotencyKey: s.idempotencyKey,
    }));
    const limits = this.buildLimits({
      maxSteps: Math.min(body.maxSteps ?? steps.length, DEFAULT_AGENT_LIMITS.maxSteps),
      maxWrites: Math.min(body.maxWrites ?? 1, DEFAULT_AGENT_LIMITS.maxWrites),
      maxToolCalls: Math.min(
        body.maxToolCalls ?? DEFAULT_AGENT_LIMITS.maxToolCalls,
        DEFAULT_AGENT_LIMITS.maxToolCalls,
      ),
      maxRetries: Math.min(
        body.maxRetries ?? DEFAULT_AGENT_LIMITS.maxRetries,
        DEFAULT_AGENT_LIMITS.maxRetries,
      ),
      maxDurationMs: Math.min(
        body.maxDurationMs ?? DEFAULT_AGENT_LIMITS.maxDurationMs,
        DEFAULT_AGENT_LIMITS.maxDurationMs,
      ),
      maxTokenBudget: Math.min(
        body.maxTokenBudget ?? DEFAULT_AGENT_LIMITS.maxTokenBudget,
        DEFAULT_AGENT_LIMITS.maxTokenBudget,
      ),
    });
    const run = store.createRun({
      spaceId,
      userId,
      title: body.title.slice(0, 80),
      goal: body.goal?.slice(0, 500),
      status: 'READY',
      steps,
      budget: {
        maxSteps: limits.maxSteps,
        maxWrites: limits.maxWrites,
        writesUsed: 0,
      },
      limits,
      events: [],
      preauthGrantId: body.preauthGrantId ?? null,
    });
    this.pushEvent(run, 'task.created', { kind: 'custom' });
    return store.updateRun(spaceId, run) ?? run;
  }

  /**
   * Parse a simple natural-language goal into a structured plan (deterministic + registry).
   * Does not call the model for success judgment — only proposes steps.
   */
  proposePlan(spaceId: string, userId: string, goal: string) {
    const g = goal.trim();
    if (!g) throw new BadRequestException({ code: 'EMPTY_GOAL' });
    const steps: Array<{ capabilityId: string; params: Record<string, unknown> }> =
      [];
    steps.push({ capabilityId: 'safe.query.status', params: {} });
    if (/待办|todo/i.test(g)) {
      steps.push({ capabilityId: 'todo.query', params: { limit: 20 } });
    }
    if (/日程|schedule|日历/i.test(g)) {
      steps.push({ capabilityId: 'schedule.query', params: {} });
    }
    if (/统计|完成率|summary/i.test(g)) {
      steps.push({ capabilityId: 'stats.query', params: {} });
    }
    if (/记忆|memory/i.test(g)) {
      steps.push({ capabilityId: 'memory.query', params: { query: '' } });
    }
    if (/生活|今日|today|简报/i.test(g)) {
      steps.push({ capabilityId: 'life.records.query', params: {} });
    }
    if (/模块|module/i.test(g)) {
      steps.push({ capabilityId: 'module.query', params: {} });
    }
    if (steps.length === 1) {
      steps.push({ capabilityId: 'life.records.query', params: {} });
      steps.push({ capabilityId: 'todo.query', params: { limit: 10 } });
    }
    return {
      status: 'PLANNING' as const,
      goal: g.slice(0, 500),
      spaceId,
      userId,
      plan: steps,
      note: 'Plan is a proposal only. Confirm to create a READY task; success requires gateway execution.',
    };
  }

  createFromGoal(
    spaceId: string,
    userId: string,
    body: { goal: string; title?: string; includeWrite?: boolean },
  ) {
    const proposal = this.proposePlan(spaceId, userId, body.goal);
    const steps = [...proposal.plan];
    if (body.includeWrite && /待办/.test(body.goal)) {
      steps.push({
        capabilityId: 'todo.create',
        params: {
          title: `跟进：${body.goal.slice(0, 40)}`,
          idempotencyKey: `goal-todo-${hashShort(body.goal)}`,
        },
      });
    }
    return this.createCustomRun(spaceId, userId, {
      title: (body.title ?? body.goal).slice(0, 80),
      goal: body.goal,
      steps,
      maxWrites: body.includeWrite ? 1 : 0,
    });
  }
}

function hashShort(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h.toString(16);
}
