import { createHash, randomBytes, randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import * as lifeStore from '../life/life.store';
import * as memoryStore from '../memory/memory.store';
import * as modulesStore from '../modules/modules.store';
import * as sensitiveStore from '../sensitive/sensitive.store';
import {
  CAPABILITIES,
  DISALLOWED_CAPABILITIES,
  type AutonomyLevel,
  type CapabilityDef,
  type CapabilityRisk,
} from './capability-registry';

export type {
  AutonomyLevel,
  CapabilityDef,
  CapabilityRisk,
} from './capability-registry';

export type ApprovalStatus =
  | 'pending'
  | 'used'
  | 'revoked'
  | 'expired'
  | 'denied';

export type ApprovalToken = {
  id: string;
  token: string;
  tokenHash: string;
  userId: string;
  spaceId: string;
  capabilityId: string;
  params: Record<string, unknown>;
  paramsHash: string;
  artifactVersion: string;
  resourceScope: string[];
  riskLevel: CapabilityRisk;
  expiresAt: Date;
  revokedAt?: Date;
  usedAt?: Date;
  deniedAt?: Date;
  denyReason?: string;
  createdAt: Date;
};

export type AuditEvent = {
  id: string;
  at: string;
  userId: string;
  spaceId: string;
  capabilityId: string;
  decision:
    | 'issued'
    | 'executed'
    | 'denied'
    | 'revoked'
    | 'expired'
    | 'idempotent_hit';
  reason?: string;
  requestId?: string;
};

function hash(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function stableParamsHash(params: Record<string, unknown>) {
  const keys = Object.keys(params).sort();
  const ordered: Record<string, unknown> = {};
  for (const k of keys) ordered[k] = params[k];
  return hash(JSON.stringify(ordered));
}

function isHighOrDisallowed(risk: CapabilityRisk) {
  return risk === 'HIGH' || risk === 'DISALLOWED';
}

function defaultStartAt() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  d.setHours(10, 0, 0, 0);
  return d.toISOString();
}

const IDEM_DIR = join(process.cwd(), 'data', 'gateway');
const IDEM_FILE = join(IDEM_DIR, 'idempotency.json');

function loadIdempotency(): Map<string, { result: unknown; at: string }> {
  try {
    if (!existsSync(IDEM_FILE)) return new Map();
    const raw = JSON.parse(readFileSync(IDEM_FILE, 'utf8')) as Record<
      string,
      { result: unknown; at: string }
    >;
    return new Map(Object.entries(raw || {}));
  } catch {
    return new Map();
  }
}

function saveIdempotency(map: Map<string, { result: unknown; at: string }>) {
  if (!existsSync(IDEM_DIR)) mkdirSync(IDEM_DIR, { recursive: true });
  const obj: Record<string, { result: unknown; at: string }> = {};
  // Cap growth: keep newest 2000 keys
  const entries = [...map.entries()].sort((a, b) => (a[1].at < b[1].at ? 1 : -1)).slice(0, 2000);
  for (const [k, v] of entries) obj[k] = v;
  writeFileSync(IDEM_FILE, JSON.stringify(obj), 'utf8');
}

export class CapabilityGateway {
  private approvals = new Map<string, ApprovalToken>();
  private audit: AuditEvent[] = [];
  private todos = new Map<string, Array<{ id: string; title: string; spaceId: string }>>();
  /** client_key → result for write idempotency (file-backed across restarts) */
  private idempotency = loadIdempotency();

  listCapabilities() {
    return CAPABILITIES.map((c) => ({
      capabilityId: c.id,
      version: c.version,
      title: c.title,
      description: c.description,
      inputSchema: c.inputSchema,
      outputSchema: c.outputSchema,
      permissionScope: c.permissionScope,
      resourceScope: c.resourceScope,
      riskLevel: c.risk,
      approvalPolicy: c.approvalPolicy,
      timeout: c.timeoutMs,
      retryPolicy: c.retryPolicy,
      idempotencyPolicy: c.idempotencyPolicy,
      auditPolicy: c.auditPolicy,
      requiresApproval: c.requiresApproval,
      dataDomains: c.dataDomains,
      // legacy fields for older clients / agent
      id: c.id,
      risk: c.legacyRisk,
      paramsSchema: c.paramsSchema,
    }));
  }

  getCapability(id: string): CapabilityDef | undefined {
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
    if (capability.risk === 'DISALLOWED' || capability.approvalPolicy === 'disallowed') {
      return { ok: false as const, reason: 'capability_disallowed' };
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
      params: { ...input.params },
      paramsHash: stableParamsHash(input.params),
      artifactVersion: input.artifactVersion ?? 'v0',
      resourceScope: capability.resourceScope,
      riskLevel: capability.risk,
      expiresAt: new Date(Date.now() + (input.ttlMs ?? 10 * 60 * 1000)),
      createdAt: new Date(),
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
      capabilityId: row.capabilityId,
      riskLevel: row.riskLevel,
      params: row.params,
      resourceScope: row.resourceScope,
      artifactVersion: row.artifactVersion,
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

  denyApproval(approvalId: string, userId: string, reason?: string) {
    const row = this.approvals.get(approvalId);
    if (!row || row.userId !== userId) {
      return { ok: false as const, reason: 'approval_not_found' };
    }
    if (row.usedAt) return { ok: false as const, reason: 'approval_used' };
    row.deniedAt = new Date();
    row.denyReason = reason ?? 'user_denied';
    row.revokedAt = new Date();
    this.pushAudit({
      userId,
      spaceId: row.spaceId,
      capabilityId: row.capabilityId,
      decision: 'denied',
      reason: row.denyReason,
    });
    return { ok: true as const };
  }

  private statusOf(row: ApprovalToken): ApprovalStatus {
    if (row.deniedAt) return 'denied';
    if (row.revokedAt) return 'revoked';
    if (row.usedAt) return 'used';
    if (row.expiresAt.getTime() < Date.now()) return 'expired';
    return 'pending';
  }

  listApprovals(userId: string, spaceId: string, filter?: { status?: ApprovalStatus }) {
    const now = Date.now();
    const items = [...this.approvals.values()]
      .filter((a) => a.userId === userId && a.spaceId === spaceId)
      .map((a) => {
        const status = this.statusOf(a);
        if (status === 'expired' && !a.revokedAt && !a.usedAt && !a.deniedAt) {
          // soft-mark for audit once
          if (!this.audit.some((e) => e.capabilityId === a.capabilityId && e.decision === 'expired' && e.reason === a.id)) {
            this.pushAudit({
              userId: a.userId,
              spaceId: a.spaceId,
              capabilityId: a.capabilityId,
              decision: 'expired',
              reason: a.id,
            });
          }
        }
        return {
          approvalId: a.id,
          capabilityId: a.capabilityId,
          status,
          params: a.params,
          resourceScope: a.resourceScope,
          riskLevel: a.riskLevel,
          artifactVersion: a.artifactVersion,
          expiresAt: a.expiresAt.toISOString(),
          createdAt: a.createdAt.toISOString(),
          usedAt: a.usedAt?.toISOString() ?? null,
          revokedAt: a.revokedAt?.toISOString() ?? null,
          deniedAt: a.deniedAt?.toISOString() ?? null,
          denyReason: a.denyReason ?? null,
          // never expose raw token in list
          expired: a.expiresAt.getTime() < now,
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (filter?.status) {
      return items.filter((i) => i.status === filter.status);
    }
    return items;
  }

  getApproval(approvalId: string, userId: string, spaceId: string) {
    const row = this.approvals.get(approvalId);
    if (!row || row.userId !== userId || row.spaceId !== spaceId) return null;
    return {
      approvalId: row.id,
      capabilityId: row.capabilityId,
      status: this.statusOf(row),
      params: row.params,
      resourceScope: row.resourceScope,
      riskLevel: row.riskLevel,
      artifactVersion: row.artifactVersion,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    };
  }

  execute(input: {
    userId: string;
    spaceId: string;
    capabilityId: string;
    params: Record<string, unknown>;
    autonomy: AutonomyLevel;
    approvalToken?: string;
    requestId?: string;
    preauth?: {
      grantId: string;
      allowedCapabilities: string[];
      expiresAt: string;
      revoked?: boolean;
    };
  }) {
    if (
      (DISALLOWED_CAPABILITIES as readonly string[]).includes(input.capabilityId) ||
      ['sql.execute', 'shell.exec', 'net.fetch_arbitrary'].includes(input.capabilityId)
    ) {
      this.pushAudit({
        ...input,
        decision: 'denied',
        reason: 'forbidden_capability',
      });
      return { ok: false as const, reason: 'forbidden_capability' };
    }

    const capability = this.getCapability(input.capabilityId);
    if (!capability) {
      this.pushAudit({
        ...input,
        decision: 'denied',
        reason: 'unknown_capability',
      });
      return { ok: false as const, reason: 'unknown_capability' };
    }

    if (capability.risk === 'DISALLOWED') {
      this.pushAudit({
        ...input,
        decision: 'denied',
        reason: 'capability_disallowed',
      });
      return { ok: false as const, reason: 'capability_disallowed' };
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
        !isHighOrDisallowed(capability.risk);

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
    }

    // Idempotency for write caps with client_key
    if (
      capability.idempotencyPolicy === 'client_key' &&
      typeof input.params.idempotencyKey === 'string' &&
      input.params.idempotencyKey.length > 0
    ) {
      const key = `${input.spaceId}:${input.capabilityId}:${input.params.idempotencyKey}`;
      const hit = this.idempotency.get(key);
      if (hit) {
        this.pushAudit({
          ...input,
          decision: 'idempotent_hit',
          reason: key,
        });
        return { ok: true as const, result: hit.result, idempotent: true as const };
      }
      const result = this.dispatch(capability, input);
      if (result.ok) {
        this.idempotency.set(key, {
          result: result.result,
          at: new Date().toISOString(),
        });
        saveIdempotency(this.idempotency);
      }
      return result;
    }

    return this.dispatch(capability, input);
  }

  private dispatch(
    capability: CapabilityDef,
    input: {
      userId: string;
      spaceId: string;
      capabilityId: string;
      params: Record<string, unknown>;
      requestId?: string;
    },
  ) {
    const id = input.capabilityId;

    if (id === 'safe.query.status') {
      return { ok: true as const, result: { status: 'ok' } };
    }

    if (id === 'todo.suggest') {
      return {
        ok: true as const,
        result: {
          candidate: { title: String(input.params.title) },
          written: false,
        },
      };
    }

    if (id === 'todo.query') {
      const limit =
        typeof input.params.limit === 'number' ? Math.min(100, input.params.limit) : 50;
      const items = lifeStore.listTodos(input.spaceId).slice(0, limit);
      return { ok: true as const, result: { items, written: false } };
    }

    if (id === 'todo.create') {
      const todo = lifeStore.createTodo({
        spaceId: input.spaceId,
        title: String(input.params.title),
        dueDate:
          typeof input.params.dueDate === 'string' ? input.params.dueDate : null,
        source: 'ai_approved',
      });
      const list = this.todos.get(input.spaceId) ?? [];
      list.unshift({ id: todo.id, title: todo.title, spaceId: todo.spaceId });
      this.todos.set(input.spaceId, list);
      this.pushAudit({ ...input, decision: 'executed' });
      return { ok: true as const, result: { todo, written: true } };
    }

    if (id === 'todo.update') {
      const patch: { title?: string; done?: boolean; dueDate?: string | null } = {};
      if (typeof input.params.title === 'string') patch.title = input.params.title;
      if (typeof input.params.done === 'boolean') patch.done = input.params.done;
      if (typeof input.params.dueDate === 'string' || input.params.dueDate === null) {
        patch.dueDate = input.params.dueDate as string | null;
      }
      const todo = lifeStore.updateTodo(
        input.spaceId,
        String(input.params.todoId),
        patch,
      );
      if (!todo) {
        this.pushAudit({
          ...input,
          decision: 'denied',
          reason: 'todo_not_found_or_cross_space',
        });
        return { ok: false as const, reason: 'todo_not_found' };
      }
      this.pushAudit({ ...input, decision: 'executed' });
      return { ok: true as const, result: { todo, written: true } };
    }

    if (id === 'schedule.query') {
      const items = lifeStore.listSchedules(input.spaceId);
      return { ok: true as const, result: { items, written: false } };
    }

    if (id === 'schedule.create') {
      const startAt =
        typeof input.params.startAt === 'string' && input.params.startAt
          ? input.params.startAt
          : defaultStartAt();
      const schedule = lifeStore.createSchedule({
        spaceId: input.spaceId,
        title: String(input.params.title),
        startAt,
        endAt:
          typeof input.params.endAt === 'string' ? input.params.endAt : null,
        note: typeof input.params.note === 'string' ? input.params.note : null,
        source: 'ai_approved',
      });
      this.pushAudit({ ...input, decision: 'executed' });
      return { ok: true as const, result: { schedule, written: true } };
    }

    if (id === 'memory.query') {
      if (!memoryStore.getSettings(input.spaceId).enabled) {
        return {
          ok: true as const,
          result: { items: [], written: false, memoryEnabled: false },
        };
      }
      const q =
        typeof input.params.query === 'string' ? input.params.query.trim() : '';
      const all = memoryStore.listMemories(input.spaceId);
      const items = q
        ? all.filter((m) => m.content.includes(q) || m.purpose.includes(q))
        : all;
      return {
        ok: true as const,
        result: {
          items: items.map((m) => ({
            id: m.id,
            purpose: m.purpose,
            content: m.content,
            status: m.status,
          })),
          written: false,
          memoryEnabled: true,
        },
      };
    }

    if (id === 'memory.write') {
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
      return {
        ok: true as const,
        result: { memoryId: memory.id, written: true },
      };
    }

    if (id === 'life.records.query') {
      const today = lifeStore.today(input.spaceId);
      const counts = lifeStore.counts(input.spaceId);
      return {
        ok: true as const,
        result: { today, counts, written: false },
      };
    }

    if (id === 'stats.query') {
      const todos = lifeStore.listTodos(input.spaceId);
      const done = todos.filter((t) => t.done).length;
      return {
        ok: true as const,
        result: {
          todosTotal: todos.length,
          todosDone: done,
          todosOpen: todos.length - done,
          schedules: lifeStore.listSchedules(input.spaceId).length,
          written: false,
        },
      };
    }

    if (id === 'plan.save') {
      const title = String(input.params.title);
      const summary =
        typeof input.params.summary === 'string' ? input.params.summary : '';
      const todo = lifeStore.createTodo({
        spaceId: input.spaceId,
        title: summary ? `${title} — ${summary.slice(0, 80)}` : title,
        source: 'ai_approved',
      });
      this.pushAudit({ ...input, decision: 'executed' });
      return { ok: true as const, result: { todo, written: true } };
    }

    if (id === 'module.query') {
      const items = modulesStore.listModules(input.spaceId).map((m) => ({
        moduleId: m.manifest.id,
        title: m.manifest.displayName,
        version: m.manifest.version,
        status: m.status,
        namespace: m.manifest.storageNamespace,
      }));
      return { ok: true as const, result: { items, written: false } };
    }

    if (id === 'module.record.create') {
      const moduleId = String(input.params.moduleId);
      const mod = modulesStore.getModule(input.spaceId, moduleId);
      if (!mod) {
        this.pushAudit({
          ...input,
          decision: 'denied',
          reason: 'module_not_found',
        });
        return { ok: false as const, reason: 'module_not_found' };
      }
      const values =
        input.params.values && typeof input.params.values === 'object'
          ? (input.params.values as Record<string, unknown>)
          : {};
      const record = modulesStore.createRecord({
        spaceId: input.spaceId,
        moduleId,
        namespace: mod.manifest.storageNamespace,
        env: mod.status === 'test' ? 'test' : 'prod',
        values,
      });
      this.pushAudit({ ...input, decision: 'executed' });
      return { ok: true as const, result: { record, written: true } };
    }

    if (id === 'finance.expense.create') {
      const expense = sensitiveStore.createExpense({
        spaceId: input.spaceId,
        amountCents: Number(input.params.amountCents),
        currency:
          typeof input.params.currency === 'string'
            ? input.params.currency
            : 'CNY',
        category: String(input.params.category),
        note: typeof input.params.note === 'string' ? input.params.note : null,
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

    if (id === 'finance.expense.delete') {
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: 'expense_delete_authorized',
      });
      return {
        ok: true as const,
        result: {
          authorized: true,
          expenseId: String(input.params.expenseId),
        },
      };
    }

    if (id === 'health.metric.create') {
      const metric = sensitiveStore.createHealthMetric({
        spaceId: input.spaceId,
        kind: String(input.params.kind) as
          | 'weight_kg'
          | 'steps'
          | 'sleep_hours'
          | 'note',
        value: typeof input.params.value === 'number' ? input.params.value : null,
        note: typeof input.params.note === 'string' ? input.params.note : null,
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

    if (id === 'health.metric.delete') {
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: 'health_delete_authorized',
      });
      return {
        ok: true as const,
        result: {
          authorized: true,
          metricId: String(input.params.metricId),
        },
      };
    }

    if (id === 'module.publish') {
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: 'publish_authorized',
      });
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

    if (id === 'module.rollback') {
      this.pushAudit({
        ...input,
        decision: 'executed',
        reason: 'rollback_authorized',
      });
      return {
        ok: true as const,
        result: { authorized: true, moduleId: String(input.params.moduleId) },
      };
    }

    void capability;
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

  listSchedules(spaceId: string) {
    return lifeStore.listSchedules(spaceId);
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
    if (row.deniedAt) return { ok: false as const, reason: 'approval_denied' };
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
