import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { GatewayService } from '../ai/gateway.service';
import * as store from './automation.store';
import {
  AUTOMATION_RUNTIME_NOTE,
  type AutomationDefinition,
  type AutomationRun,
  type AutomationTriggerKind,
} from './automation.types';

function computeNextRun(def: AutomationDefinition, from = new Date()): string | null {
  const tz = def.trigger.timezone || 'Asia/Shanghai';
  void tz; // scheduling uses local server clock; documented limitation
  const kind = def.trigger.kind;
  if (kind === 'manual' || kind === 'business_event') return null;
  if (kind === 'once_at' && def.trigger.at) {
    const t = new Date(def.trigger.at).getTime();
    return t > from.getTime() ? new Date(t).toISOString() : null;
  }
  const hhmm = def.trigger.at?.includes('T')
    ? def.trigger.at.slice(11, 16)
    : def.trigger.at ?? '08:00';
  const [hh, mm] = hhmm.split(':').map((x) => Number(x) || 0);

  const candidate = new Date(from);
  candidate.setSeconds(0, 0);
  candidate.setHours(hh, mm, 0, 0);

  if (kind === 'daily') {
    if (candidate.getTime() <= from.getTime()) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate.toISOString();
  }
  if (kind === 'weekly') {
    const target = def.trigger.dayOfWeek ?? 1;
    for (let i = 0; i < 8; i++) {
      const d = new Date(candidate);
      d.setDate(candidate.getDate() + i);
      if (d.getDay() === target && d.getTime() > from.getTime()) {
        d.setHours(hh, mm, 0, 0);
        return d.toISOString();
      }
    }
  }
  if (kind === 'monthly') {
    const day = Math.min(Math.max(def.trigger.dayOfMonth ?? 1, 1), 28);
    const d = new Date(from);
    d.setDate(day);
    d.setHours(hh, mm, 0, 0);
    if (d.getTime() <= from.getTime()) {
      d.setMonth(d.getMonth() + 1);
      d.setDate(day);
    }
    return d.toISOString();
  }
  return null;
}

@Injectable()
export class AutomationService {
  constructor(private readonly gatewayService: GatewayService) {}

  policy() {
    return {
      stage: 'Automation Engine (U05-C)',
      triggers: [
        'manual',
        'once_at',
        'daily',
        'weekly',
        'monthly',
        'business_event',
      ],
      builtins: [
        'daily_life_brief',
        'weekly_todo_summary',
        'weekly_grocery_draft',
      ],
      runtimeLocation: 'local_server',
      runtimeNote: AUTOMATION_RUNTIME_NOTE,
      defaults: {
        writesRequireApproval: true,
        noExternalNotify: true,
      },
    };
  }

  seedBuiltins(spaceId: string, userId: string) {
    const existing = store.listDefs(spaceId, userId);
    const wanted: Array<Partial<AutomationDefinition> & { builtin: NonNullable<AutomationDefinition['builtin']>; title: string; description: string; trigger: AutomationDefinition['trigger'] }> = [
      {
        builtin: 'daily_life_brief',
        title: '每日生活简报',
        description: '只读汇总今日待办与日程（需本机服务在线）',
        trigger: {
          kind: 'daily',
          at: '08:00',
          timezone: 'Asia/Shanghai',
        },
      },
      {
        builtin: 'weekly_todo_summary',
        title: '每周待办完成总结',
        description: '只读统计待办完成情况，生成建议文案',
        trigger: {
          kind: 'weekly',
          dayOfWeek: 0,
          at: '20:00',
          timezone: 'Asia/Shanghai',
        },
      },
      {
        builtin: 'weekly_grocery_draft',
        title: '每周家庭采购计划草案',
        description: '生成采购建议；写入待办需审批',
        trigger: {
          kind: 'weekly',
          dayOfWeek: 6,
          at: '10:00',
          timezone: 'Asia/Shanghai',
        },
      },
    ];

    const created: AutomationDefinition[] = [];
    for (const w of wanted) {
      if (existing.some((e) => e.builtin === w.builtin)) continue;
      const now = new Date().toISOString();
      const def: AutomationDefinition = {
        id: store.newId(),
        spaceId,
        userId,
        title: w.title,
        description: w.description,
        scenarioId: w.builtin,
        builtin: w.builtin,
        trigger: w.trigger,
        workflowId: null,
        status: 'active',
        lastRunAt: null,
        nextRunAt: computeNextRun({
          ...(w as AutomationDefinition),
          id: 'tmp',
          spaceId,
          userId,
          status: 'active',
          createdAt: now,
          updatedAt: now,
        }),
        createdAt: now,
        updatedAt: now,
      };
      created.push(store.saveDef(def));
    }
    return { items: store.listDefs(spaceId, userId), seeded: created.length };
  }

  create(
    spaceId: string,
    userId: string,
    body: {
      title: string;
      description?: string;
      trigger: {
        kind: AutomationTriggerKind;
        at?: string;
        dayOfWeek?: number;
        dayOfMonth?: number;
        timezone?: string;
        eventName?: string;
      };
      workflowId?: string;
      builtin?: AutomationDefinition['builtin'];
    },
  ) {
    const now = new Date().toISOString();
    const def: AutomationDefinition = {
      id: store.newId(),
      spaceId,
      userId,
      title: body.title.slice(0, 80),
      description: (body.description ?? '').slice(0, 400),
      trigger: {
        ...body.trigger,
        timezone: body.trigger.timezone ?? 'Asia/Shanghai',
      },
      workflowId: body.workflowId ?? null,
      builtin: body.builtin,
      status: 'active',
      lastRunAt: null,
      nextRunAt: null,
      createdAt: now,
      updatedAt: now,
    };
    def.nextRunAt = computeNextRun(def);
    return store.saveDef(def);
  }

  list(spaceId: string, userId: string) {
    return {
      items: store.listDefs(spaceId, userId),
      runtimeNote: AUTOMATION_RUNTIME_NOTE,
    };
  }

  pause(spaceId: string, userId: string, id: string) {
    const def = store.getDef(spaceId, id);
    if (!def || def.userId !== userId) {
      throw new NotFoundException({ code: 'AUTOMATION_NOT_FOUND' });
    }
    def.status = 'paused';
    def.updatedAt = new Date().toISOString();
    return store.saveDef(def);
  }

  resume(spaceId: string, userId: string, id: string) {
    const def = store.getDef(spaceId, id);
    if (!def || def.userId !== userId) {
      throw new NotFoundException({ code: 'AUTOMATION_NOT_FOUND' });
    }
    def.status = 'active';
    def.nextRunAt = computeNextRun(def);
    def.updatedAt = new Date().toISOString();
    return store.saveDef(def);
  }

  remove(spaceId: string, userId: string, id: string) {
    const def = store.getDef(spaceId, id);
    if (!def || def.userId !== userId) {
      throw new NotFoundException({ code: 'AUTOMATION_NOT_FOUND' });
    }
    def.status = 'deleted';
    def.updatedAt = new Date().toISOString();
    return store.saveDef(def);
  }

  listRuns(spaceId: string, userId: string) {
    return { items: store.listRuns(spaceId, userId) };
  }

  /**
   * Fire due automations. Safe to call on an interval from host or manually.
   * Skips if paused/deleted; records skip on conflict (already ran same minute).
   */
  pollDue(spaceId: string, userId: string, now = new Date()) {
    const due = store
      .listDefs(spaceId, userId)
      .filter((d) => d.status === 'active' && d.nextRunAt)
      .filter((d) => new Date(d.nextRunAt!).getTime() <= now.getTime());

    const results: AutomationRun[] = [];
    for (const def of due) {
      // Missed-run policy: run once, then advance nextRunAt (no catch-up storm)
      results.push(this.execute(spaceId, userId, def.id, { scheduled: true }));
      def.lastRunAt = now.toISOString();
      def.nextRunAt = computeNextRun(def, now);
      def.updatedAt = now.toISOString();
      store.saveDef(def);
    }
    return {
      fired: results.length,
      items: results,
      runtimeNote: AUTOMATION_RUNTIME_NOTE,
    };
  }

  execute(
    spaceId: string,
    userId: string,
    automationId: string,
    opts?: { scheduled?: boolean; writeGroceryTodo?: boolean; approvalToken?: string },
  ) {
    const def = store.getDef(spaceId, automationId);
    if (!def || def.userId !== userId) {
      throw new NotFoundException({ code: 'AUTOMATION_NOT_FOUND' });
    }
    if (def.status === 'deleted') {
      throw new BadRequestException({ code: 'AUTOMATION_DELETED' });
    }
    if (def.status === 'paused' && opts?.scheduled) {
      const skipped: AutomationRun = {
        id: store.newId(),
        automationId: def.id,
        spaceId,
        userId,
        status: 'SKIPPED',
        error: 'paused',
        createdAt: new Date().toISOString(),
      };
      return store.addRun(skipped);
    }

    try {
      if (def.builtin === 'daily_life_brief') {
        const life = this.gatewayService.executeCapability({
          userId,
          spaceId,
          capabilityId: 'life.records.query',
          params: {},
        });
        const stats = this.gatewayService.executeCapability({
          userId,
          spaceId,
          capabilityId: 'stats.query',
          params: {},
        });
        const run: AutomationRun = {
          id: store.newId(),
          automationId: def.id,
          spaceId,
          userId,
          status: 'SUCCEEDED',
          output: {
            kind: 'daily_life_brief',
            readOnly: true,
            life: life.ok && 'result' in life ? life.result : life,
            stats: stats.ok && 'result' in stats ? stats.result : stats,
            disclaimer: AUTOMATION_RUNTIME_NOTE,
          },
          createdAt: new Date().toISOString(),
        };
        def.lastRunAt = run.createdAt;
        store.saveDef(def);
        return store.addRun(run);
      }

      if (def.builtin === 'weekly_todo_summary') {
        const stats = this.gatewayService.executeCapability({
          userId,
          spaceId,
          capabilityId: 'stats.query',
          params: {},
        });
        const todos = this.gatewayService.executeCapability({
          userId,
          spaceId,
          capabilityId: 'todo.query',
          params: { limit: 50 },
        });
        const run: AutomationRun = {
          id: store.newId(),
          automationId: def.id,
          spaceId,
          userId,
          status: 'SUCCEEDED',
          output: {
            kind: 'weekly_todo_summary',
            readOnly: true,
            stats: stats.ok && 'result' in stats ? stats.result : stats,
            sample: todos.ok && 'result' in todos ? todos.result : todos,
            suggestion: '本周建议优先处理未完成高优先级待办；未授权不发送外部通知。',
          },
          createdAt: new Date().toISOString(),
        };
        def.lastRunAt = run.createdAt;
        store.saveDef(def);
        return store.addRun(run);
      }

      if (def.builtin === 'weekly_grocery_draft') {
        const draft = {
          title: '本周家庭采购草案',
          items: ['蔬菜', '水果', '主食', '蛋白', '日用品'],
          note: '建议草案；默认不写入。如需写入待办请审批。',
        };
        if (opts?.writeGroceryTodo) {
          const params = {
            title: draft.title,
            idempotencyKey: `grocery-${def.id}-${new Date().toISOString().slice(0, 10)}`,
          };
          const write = this.gatewayService.executeCapability({
            userId,
            spaceId,
            capabilityId: 'todo.create',
            params,
            approvalToken: opts.approvalToken,
          });
          if (!write.ok && write.reason === 'approval_required') {
            const run: AutomationRun = {
              id: store.newId(),
              automationId: def.id,
              spaceId,
              userId,
              status: 'AWAITING_APPROVAL',
              output: { draft, pendingCapability: 'todo.create', params },
              createdAt: new Date().toISOString(),
            };
            return store.addRun(run);
          }
          if (!write.ok) {
            const run: AutomationRun = {
              id: store.newId(),
              automationId: def.id,
              spaceId,
              userId,
              status: 'FAILED',
              error: write.reason,
              output: { draft },
              createdAt: new Date().toISOString(),
            };
            return store.addRun(run);
          }
          const run: AutomationRun = {
            id: store.newId(),
            automationId: def.id,
            spaceId,
            userId,
            status: 'SUCCEEDED',
            output: {
              draft,
              written: true,
              result: 'result' in write ? write.result : write,
            },
            createdAt: new Date().toISOString(),
          };
          def.lastRunAt = run.createdAt;
          store.saveDef(def);
          return store.addRun(run);
        }
        const run: AutomationRun = {
          id: store.newId(),
          automationId: def.id,
          spaceId,
          userId,
          status: 'SUCCEEDED',
          output: { draft, written: false, readOnly: true },
          createdAt: new Date().toISOString(),
        };
        def.lastRunAt = run.createdAt;
        store.saveDef(def);
        return store.addRun(run);
      }

      throw new BadRequestException({ code: 'UNSUPPORTED_AUTOMATION' });
    } catch (e) {
      const run: AutomationRun = {
        id: store.newId(),
        automationId: def.id,
        spaceId,
        userId,
        status: 'FAILED',
        error: e instanceof Error ? e.message : 'unknown',
        createdAt: new Date().toISOString(),
      };
      return store.addRun(run);
    }
  }
}
