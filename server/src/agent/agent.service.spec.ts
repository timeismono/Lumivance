import { AgentService } from './agent.service';
import { GatewayService } from '../ai/gateway.service';
import { AiService } from '../ai/ai.service';
import { __resetForTests } from './agent.store';
import { __resetForTests as resetLife } from '../life/life.store';

describe('AgentService', () => {
  const ai = {
    listModels: () => [],
    isConfigured: () => false,
  } as unknown as AiService;
  const gateway = new GatewayService(ai);
  const agent = new AgentService(gateway, ai);

  beforeEach(() => {
    __resetForTests();
    resetLife();
  });

  it('runs morning brief low-risk steps to SUCCEEDED', () => {
    const run = agent.createMorningBrief('sp', 'u1');
    const done = agent.tick('sp', 'u1', run.id);
    expect(done.status).toBe('SUCCEEDED');
    expect(done.steps.every((s) => s.status === 'done')).toBe(true);
    expect(done.events.some((e) => e.type === 'task.succeeded')).toBe(true);
  });

  it('awaits approval on todo.create then resumes with token', () => {
    const run = agent.createMorningBrief('sp', 'u1', { includeTodoWrite: true });
    const paused = agent.tick('sp', 'u1', run.id);
    expect(paused.status).toBe('AWAITING_APPROVAL');
    expect(paused.steps.some((s) => s.status === 'needs_approval')).toBe(true);

    const issued = gateway.issueApproval('u1', 'sp', 'todo.create', {
      title: '晨间例行检查',
      idempotencyKey: 'morning-todo-sp',
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;
    const finished = agent.tick('sp', 'u1', run.id, {
      approvalToken: issued.approvalToken,
    });
    expect(finished.status).toBe('SUCCEEDED');
  });

  it('preauth grant auto-runs medium todo.create within budget', () => {
    const grant = agent.createPreauth('sp', 'u1', {
      allowedCapabilities: [
        'safe.query.status',
        'life.records.query',
        'todo.suggest',
        'todo.create',
      ],
      maxWrites: 1,
    });
    const run = agent.createMorningBrief('sp', 'u1', {
      includeTodoWrite: true,
      preauthGrantId: grant.id,
    });
    const done = agent.tick('sp', 'u1', run.id);
    expect(done.status).toBe('SUCCEEDED');
    expect(done.budget.writesUsed).toBe(1);
  });

  it('never auto-runs high risk under preauth', () => {
    const grant = agent.createPreauth('sp', 'u1', {
      allowedCapabilities: ['module.publish', 'safe.query.status'],
      maxWrites: 2,
    });
    const run = agent.createCustomRun('sp', 'u1', {
      title: 'bad',
      preauthGrantId: grant.id,
      maxWrites: 1,
      steps: [
        { capabilityId: 'module.publish', params: { moduleId: 'personal.x' } },
      ],
    });
    const paused = agent.tick('sp', 'u1', run.id);
    expect(paused.status).toBe('AWAITING_APPROVAL');
    expect(paused.steps[0].status).toBe('needs_approval');
  });

  it('supports pause and cancel', () => {
    const run = agent.createMorningBrief('sp', 'u1');
    const paused = agent.pause('sp', 'u1', run.id);
    expect(paused?.status).toBe('PAUSED');
    const cancelled = agent.cancel('sp', 'u1', run.id);
    expect(cancelled?.status).toBe('CANCELLED');
  });

  it('proposes a plan without claiming success', () => {
    const plan = agent.proposePlan('sp', 'u1', '查看今日待办与统计');
    expect(plan.status).toBe('PLANNING');
    expect(plan.plan.some((s) => s.capabilityId === 'todo.query')).toBe(true);
    expect(plan.note).toMatch(/proposal only/i);
  });
});
