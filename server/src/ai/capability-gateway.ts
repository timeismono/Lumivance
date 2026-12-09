import { createHash, randomBytes, randomUUID } from 'crypto';
import * as lifeStore from '../life/life.store';
import * as memoryStore from '../memory/memory.store';
import * as sensitiveStore from '../sensitive/sensitive.store';

export type AutonomyLevel =
  | 'answer_only'
  | 'suggest'
  | 'approve_each'
  | 'limited_preauth';

export type CapabilityRisk = 'low' | 'medium' | 'high';

export type CapabilityDef = {
  id: string;
  description: string;
  dataDomains: string[];
  risk: CapabilityRisk;
  requiresApproval: boolean;
  paramsSchema: Record<string, unknown>;
};

export type ApprovalToken = {
  id: string;
  token: string;
  tokenHash: string;
  userId: string;
  spaceId: string;
  capabilityId: string;
  paramsHash: string;
  artifactVersion: string;
  expiresAt: Date;
  revokedAt?: Date;
  usedAt?: Date;
};

export type AuditEvent = {
  id: string;
  at: string;
  userId: string;
  spaceId: string;
  capabilityId: string;
  decision: 'issued' | 'executed' | 'denied' | 'revoked';
  reason?: string;
  requestId?: string;
};

const CAPABILITIES: CapabilityDef[] = [
  {
    id: 'safe.query.status',
    description: 'Safe status query',
    dataDomains: ['system'],
    risk: 'low',
    requiresApproval: false,
    paramsSchema: { type: 'object', properties: {} },
  },
  {
    id: 'todo.suggest',
    description: 'Generate a candidate todo (no write)',
    dataDomains: ['todo'],
    risk: 'low',
    requiresApproval: false,
    paramsSchema: {
      type: 'object',
      required: ['title'],
      properties: { title: { type: 'string', maxLength: 200 } },
    },
  },
  {
    id: 'todo.create',
    description: 'Persist a todo after explicit approval',
    dataDomains: ['todo'],
    risk: 'medium',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['title'],
      properties: { title: { type: 'string', maxLength: 200 } },
    },
  },
  {
    id: 'finance.expense.create',
    description: 'Create a finance expense after approval',
    dataDomains: ['finance'],
    risk: 'high',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['amountCents', 'category'],
      properties: {
        amountCents: { type: 'number' },
        category: { type: 'string', maxLength: 40 },
        currency: { type: 'string', maxLength: 8 },
        note: { type: 'string', maxLength: 200 },
      },
    },
  },
  {
    id: 'finance.expense.delete',
    description: 'Delete a finance expense after approval',
    dataDomains: ['finance'],
    risk: 'high',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['expenseId'],
      properties: { expenseId: { type: 'string' } },
    },
  },
  {
    id: 'health.metric.create',
    description: 'Create a personal health metric after approval (not diagnosis)',
    dataDomains: ['health'],
    risk: 'high',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['kind'],
      properties: {
        kind: { type: 'string' },
        value: { type: 'number' },
        note: { type: 'string', maxLength: 200 },
      },
    },
  },
  {
    id: 'health.metric.delete',
    description: 'Delete a health metric after approval',
    dataDomains: ['health'],
    risk: 'high',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['metricId'],
      properties: { metricId: { type: 'string' } },
    },
  },
  {
    id: 'memory.write',
    description: 'Write long-term memory after enable + approval',
    dataDomains: ['memory'],
    risk: 'high',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['content'],
      properties: {
        content: { type: 'string', maxLength: 2000 },
        purpose: { type: 'string', maxLength: 80 },
        sensitivity: { type: 'string' },
      },
    },
  },
  {
    id: 'module.publish',
    description: 'Publish a personal test module to production',
    dataDomains: ['modules'],
    risk: 'high',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['moduleId'],
      properties: {
        moduleId: { type: 'string' },
        candidateId: { type: 'string' },
      },
    },
  },
  {
    id: 'module.rollback',
    description: 'Rollback a published personal module',
    dataDomains: ['modules'],
    risk: 'high',
    requiresApproval: true,
    paramsSchema: {
      type: 'object',
      required: ['moduleId'],
      properties: { moduleId: { type: 'string' } },
    },
  },
];

function hash(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function stableParamsHash(params: Record<string, unknown>) {
  return hash(JSON.stringify(params, Object.keys(params).sort()));
}

export class CapabilityGateway {
  private approvals = new Map<string, ApprovalToken>();
  private audit: AuditEvent[] = [];
  private todos = new Map<string, Array<{ id: string; title: string; spaceId: string }>>();

  listCapabilities() {
    return CAPABILITIES;
  }

  getCapability(id: string) {
    return CAPABILITIES.find((c) => c.id === id);
  }

  issueApproval(input: {
    userId: string;
    spaceId: string;
    capabilityId: string;
    params: Record<string, unknown>;
    artifactVersion?: string;
    ttlMs?: number;
  }) {
    const capability = this.getCapability(input.capabilityId);
    if (!capability) {
      return { ok: false as const, reason: 'unknown_capability' };
    }
    if (!capability.requiresApproval) {
      return { ok: false as const, reason: 'approval_not_required' };
    }
    this.validateParams(capability, input.params);

    const token = randomBytes(24).toString('hex');
    const row: ApprovalToken = {
      id: randomUUID(),
      token,
      tokenHash: hash(token),
      userId: input.userId,
      spaceId: input.spaceId,
      capabilityId: input.capabilityId,
      paramsHash: stableParamsHash(input.params),
      artifactVersion: input.artifactVersion ?? 'v0',
      expiresAt: new Date(Date.now() + (input.ttlMs ?? 10 * 60 * 1000)),
    };
    this.approvals.set(row.id, row);
    this.pushAudit({
      userId: input.userId,
      spaceId: input.spaceId,
      capabilityId: input.capabilityId,
      decision: 'issued',
    });
    return {
      ok: true as const,
      approvalId: row.id,
      approvalToken: token,
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  revokeApproval(approvalId: string, userId: string) {
    const row = this.approvals.get(approvalId);
    if (!row || row.userId !== userId) return false;
    row.revokedAt = new Date();
    this.pushAudit({
      userId,
      spaceId: row.spaceId,
      capabilityId: row.capabilityId,
      decision: 'revoked',
    });
    return true;
  }

  execute(input: {
    userId: string;
    spaceId: string;
    capabilityId: string;
    params: Record<string, unknown>;
    autonomy: AutonomyLevel;
    approvalToken?: string;
    requestId?: string;
    /** When set with limited_preauth, may skip per-call token for non-high risk. */
    preauth?: {
      grantId: string;
      allowedCapabilities: string[];
      expiresAt: string;
      revoked?: boolean;
    };
  }) {
    const capability = this.getCapability(input.capabilityId);
    if (!capability) {
      this.pushAudit({
        ...input,
        decision: 'denied',
        reason: 'unknown_capability',
      });
      return { ok: false as const, reason: 'unknown_capability' };
    }

    // Forbidden raw powers — never registered
    if (
      ['sql.execute', 'shell.exec', 'net.fetch_arbitrary'].includes(
        input.capabilityId,
      )
    ) {
      this.pushAudit({
        ...input,
        decision: 'denied',
        reason: 'forbidden_capability',
      });
      return { ok: false as const, reason: 'forbidden_capability' };
    }

    this.validateParams(capability, input.params);

    if (capability.requiresApproval) {
      if (input.autonomy === 'answer_only' || input.autonomy === 'suggest') {
        this.pushAudit({
          ...input,
          decision: 'denied',
          reason: 'autonomy_forbids_write',
        });
        return { ok: false as const, reason: 'autonomy_forbids_write' };
      }

      const preauthOk =
        input.autonomy === 'limited_preauth' &&
        !!input.preauth &&
        !input.preauth.revoked &&
        new Date(input.preauth.expiresAt).getTime() > Date.now() &&
        input.preauth.allowedCapabilities.includes(input.capabilityId) &&
        capability.risk !== 'high';

      if (!preauthOk) {
        if (!input.approvalToken) {
          this.pushAudit({
            ...input,
            decision: 'denied',
            reason: 'approval_required',
          });
          return { ok: false as const, reason: 'approval_required' };
        }
        const approved = this.consumeApproval({
          token: input.approvalToken,
          userId: input.userId,
          spaceId: input.spaceId,
          capabilityId: input.capabilityId,
          params: input.params,
        });
        if (!approved.ok) {
          this.pushAudit({
            ...input,
            decision: 'denied',
            reason: approved.reason,
          });
          return approved;
        }
      }
      // preauthOk: skip per-call token; high risk already excluded above
    }

    if (input.capabilityId === 'todo.suggest') {
      return {
        ok: true as const,
        result: {
          candidate: { title: String(input.params.title) },
          written: false,
        },
      };
    }

    if (input.capabilityId === 'todo.create') {
      const todo = lifeStore.createTodo({
        spaceId: input.spaceId,
        title: String(input.params.title),
        dueDate:
          typeof input.params.dueDate === 'string'
            ? input.params.dueDate
            : null,
        source: 'ai_approved',
      });
      // Keep gateway mirror for legacy /v1/gateway/todos callers
      const list = this.todos.get(input.spaceId) ?? [];
      list.unshift({
        id: todo.id,
        title: todo.title,
        spaceId: todo.spaceId,
      });
      this.todos.set(input.spaceId, list);
      this.pushAudit({ ...input, decision: 'executed' });
      return { ok: true as const, result: { todo, written: true } };
    }

    if (input.capabilityId === 'finance.expense.create') {
      const expense = sensitiveStore.createExpense({
        spaceId: input.spaceId,
        amountCents: Number(input.params.amountCents),
        currency:
          typeof input.params.currency === 'string'
            ? input.params.currency
            : 'CNY',
        category: String(input.params.category),
        note:
          typeof input.params.note === 'string' ? input.params.note : null,
        source: 'ai_approved',
      });
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: `expense:${sensitiveStore.redactSensitive(expense.id)}`,
      });
      return {
        ok: true as const,
        result: {
          expenseId: expense.id,
          written: true,
          amountRedacted: true,
        },
      };
    }

    if (input.capabilityId === 'finance.expense.delete') {
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: 'expense_delete_authorized',
      });
      return {
        ok: true as const,
        result: { authorized: true, expenseId: String(input.params.expenseId) },
      };
    }

    if (input.capabilityId === 'health.metric.create') {
      const metric = sensitiveStore.createHealthMetric({
        spaceId: input.spaceId,
        kind: String(input.params.kind) as
          | 'weight_kg'
          | 'steps'
          | 'sleep_hours'
          | 'note',
        value:
          typeof input.params.value === 'number' ? input.params.value : null,
        note:
          typeof input.params.note === 'string' ? input.params.note : null,
        source: 'ai_approved',
      });
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: `health:${sensitiveStore.redactSensitive(metric.id)}`,
      });
      return {
        ok: true as const,
        result: { metricId: metric.id, written: true, valueRedacted: true },
      };
    }

    if (input.capabilityId === 'health.metric.delete') {
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: 'health_delete_authorized',
      });
      return {
        ok: true as const,
        result: { authorized: true, metricId: String(input.params.metricId) },
      };
    }

    if (input.capabilityId === 'memory.write') {
      if (!memoryStore.getSettings(input.spaceId).enabled) {
        this.pushAudit({
          ...input,
          decision: 'denied',
          reason: 'memory_disabled',
        });
        return { ok: false as const, reason: 'memory_disabled' };
      }
      const memory = memoryStore.createMemory({
        spaceId: input.spaceId,
        content: String(input.params.content),
        purpose:
          typeof input.params.purpose === 'string'
            ? input.params.purpose
            : 'general',
        sensitivity:
          input.params.sensitivity === 'low' ||
          input.params.sensitivity === 'high'
            ? input.params.sensitivity
            : 'medium',
        source: 'ai_approved',
        status: 'confirmed',
      });
      this.pushAudit({ ...input, decision: 'executed' });
      return { ok: true as const, result: { memoryId: memory.id, written: true } };
    }

    if (input.capabilityId === 'module.publish') {
      this.pushAudit({ ...input, decision: 'executed', reason: 'publish_authorized' });
      return {
        ok: true as const,
        result: {
          authorized: true,
          moduleId: String(input.params.moduleId),
          candidateId: input.params.candidateId
            ? String(input.params.candidateId)
            : undefined,
        },
      };
    }

    if (input.capabilityId === 'module.rollback') {
      this.pushAudit({ ...input, decision: 'executed', reason: 'rollback_authorized' });
      return {
        ok: true as const,
        result: { authorized: true, moduleId: String(input.params.moduleId) },
      };
    }

    if (input.capabilityId === 'safe.query.status') {
      return { ok: true as const, result: { status: 'ok' } };
    }

    return { ok: false as const, reason: 'unhandled_capability' };
  }

  listTodos(spaceId: string) {
    const persisted = lifeStore.listTodos(spaceId).map((t) => ({
      id: t.id,
      title: t.title,
      spaceId: t.spaceId,
      done: t.done,
    }));
    if (persisted.length > 0) return persisted;
    return this.todos.get(spaceId) ?? [];
  }

  listAudit(userId: string) {
    return this.audit.filter((e) => e.userId === userId);
  }

  private consumeApproval(input: {
    token: string;
    userId: string;
    spaceId: string;
    capabilityId: string;
    params: Record<string, unknown>;
  }) {
    const tokenHash = hash(input.token);
    const row = [...this.approvals.values()].find(
      (a) => a.tokenHash === tokenHash,
    );
    if (!row) return { ok: false as const, reason: 'approval_not_found' };
    if (row.revokedAt) return { ok: false as const, reason: 'approval_revoked' };
    if (row.usedAt) return { ok: false as const, reason: 'approval_used' };
    if (row.expiresAt.getTime() < Date.now()) {
      return { ok: false as const, reason: 'approval_expired' };
    }
    if (row.userId !== input.userId || row.spaceId !== input.spaceId) {
      return { ok: false as const, reason: 'approval_subject_mismatch' };
    }
    if (row.capabilityId !== input.capabilityId) {
      return { ok: false as const, reason: 'approval_capability_mismatch' };
    }
    if (row.paramsHash !== stableParamsHash(input.params)) {
      return { ok: false as const, reason: 'approval_params_tampered' };
    }
    row.usedAt = new Date();
    return { ok: true as const };
  }

  private validateParams(
    capability: CapabilityDef,
    params: Record<string, unknown>,
  ) {
    const required = (capability.paramsSchema.required as string[]) ?? [];
    for (const key of required) {
      if (params[key] === undefined || params[key] === null || params[key] === '') {
        throw new Error(`missing_param:${key}`);
      }
    }
    if (typeof params.title === 'string' && params.title.length > 200) {
      throw new Error('title_too_long');
    }
  }

  private pushAudit(
    event: Omit<AuditEvent, 'id' | 'at'> & { requestId?: string },
  ) {
    this.audit.unshift({
      id: randomUUID(),
      at: new Date().toISOString(),
      userId: event.userId,
      spaceId: event.spaceId,
      capabilityId: event.capabilityId,
      decision: event.decision,
      reason: event.reason,
      requestId: event.requestId,
    });
  }
}
