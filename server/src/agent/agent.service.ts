import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GatewayService } from '../ai/gateway.service';
import * as store from './agent.store';
import type { AgentRun, AgentStep } from './agent.types';
import { PREAUTH_ALLOWLIST_DEFAULT } from './agent.types';
import { randomUUID } from 'crypto';

@Injectable()
export class AgentService {
  constructor(private readonly gatewayService: GatewayService) {}

  policy() {
    return {
      stage: 'Agent Runtime (P25)',
      defaultAutonomy: 'approve_each',
      limitedPreauth: true,
      highRiskNeverAuto: true,
      defaultAllowlist: [...PREAUTH_ALLOWLIST_DEFAULT],
      notes: [
        'limited_preauth only skips tokens for non-high risk caps inside a grant',
        'High-risk (finance/health/publish/memory.write) always need explicit approval',
        'Runs respect maxSteps / maxWrites budgets',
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
    // Force autonomy path available for this user when they mint a grant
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
        capabilityId: 'todo.suggest',
        params: { title: '查看今日待办' },
        status: 'pending',
      },
    ];
    if (opts?.includeTodoWrite) {
      steps.push({
        id: randomUUID(),
        capabilityId: 'todo.create',
        params: { title: '晨间例行检查' },
        status: 'pending',
      });
    }
    return store.createRun({
      spaceId,
      userId,
      title: '晨间简报',
      status: 'queued',
      steps,
      budget: {
        maxSteps: steps.length,
        maxWrites: opts?.includeTodoWrite ? 1 : 0,
        writesUsed: 0,
      },
      preauthGrantId: opts?.preauthGrantId ?? null,
    });
  }

  listRuns(spaceId: string, userId: string) {
    return { items: store.listRuns(spaceId, userId) };
  }

  getRun(spaceId: string, runId: string) {
    const run = store.getRun(spaceId, runId);
    if (!run) throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    return run;
  }

  /**
   * Advance a run: execute pending steps until pause/complete/fail.
   * High-risk without token → needs_approval pause.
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
    if (['completed', 'failed', 'cancelled'].includes(run.status)) {
      return run;
    }

    run.status = 'running';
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
      if (step.status === 'denied') continue;

      if (executed >= run.budget.maxSteps) {
        run.status = 'paused';
        break;
      }

      const cap = this.gatewayService.getCapability(step.capabilityId);
      const isWrite = !!cap?.requiresApproval;
      if (isWrite && run.budget.writesUsed >= run.budget.maxWrites) {
        step.status = 'skipped';
        step.reason = 'write_budget_exhausted';
        continue;
      }

      step.status = 'running';
      const result = this.gatewayService.executeCapability({
        userId,
        spaceId,
        capabilityId: step.capabilityId,
        params: step.params,
        approvalToken: opts?.approvalToken,
        autonomy: grant ? 'limited_preauth' : this.gatewayService.getAutonomy(userId),
        preauth,
      });

      if (!result.ok) {
        if (result.reason === 'approval_required') {
          step.status = 'needs_approval';
          step.reason = 'approval_required';
          run.status = 'paused';
          store.updateRun(spaceId, run);
          return run;
        }
        step.status = 'denied';
        step.reason = result.reason;
        run.status = 'failed';
        store.updateRun(spaceId, run);
        return run;
      }

      step.status = 'done';
      step.result = 'result' in result ? result.result : result;
      if (isWrite) run.budget.writesUsed += 1;
      executed += 1;
      // one approval token is single-use
      if (opts?.approvalToken) opts = { ...opts, approvalToken: undefined };
    }

    const pending = run.steps.some(
      (s) => s.status === 'pending' || s.status === 'needs_approval',
    );
    run.status = pending ? 'paused' : 'completed';
    return store.updateRun(spaceId, run) ?? run;
  }

  cancel(spaceId: string, userId: string, runId: string) {
    const run = this.getRun(spaceId, runId);
    if (run.userId !== userId) throw new NotFoundException({ code: 'RUN_NOT_FOUND' });
    run.status = 'cancelled';
    return store.updateRun(spaceId, run);
  }

  createCustomRun(
    spaceId: string,
    userId: string,
    body: {
      title: string;
      steps: Array<{ capabilityId: string; params?: Record<string, unknown> }>;
      preauthGrantId?: string;
      maxWrites?: number;
    },
  ) {
    if (!body.steps?.length) {
      throw new BadRequestException({ code: 'EMPTY_PLAN' });
    }
    if (body.steps.length > 20) {
      throw new BadRequestException({ code: 'TOO_MANY_STEPS' });
    }
    const steps: AgentStep[] = body.steps.map((s) => ({
      id: randomUUID(),
      capabilityId: s.capabilityId,
      params: s.params ?? {},
      status: 'pending',
    }));
    return store.createRun({
      spaceId,
      userId,
      title: body.title.slice(0, 80),
      status: 'queued',
      steps,
      budget: {
        maxSteps: steps.length,
        maxWrites: Math.min(body.maxWrites ?? 1, 5),
        writesUsed: 0,
      },
      preauthGrantId: body.preauthGrantId ?? null,
    });
  }
}
