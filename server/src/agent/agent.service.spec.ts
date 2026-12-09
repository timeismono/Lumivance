import { AgentService } from './agent.service';
import { GatewayService } from '../ai/gateway.service';
import { AiService } from '../ai/ai.service';
import { __resetForTests } from './agent.store';

describe('AgentService', () => {
  const gateway = new GatewayService({
    listModels: () => [],
  } as unknown as AiService);
  const agent = new AgentService(gateway);

  beforeEach(() => __resetForTests());

  it('runs morning brief low-risk steps to completion', () => {
    const run = agent.createMorningBrief('sp', 'u1');
    const done = agent.tick('sp', 'u1', run.id);
    expect(done.status).toBe('completed');
    expect(done.steps.every((s) => s.status === 'done')).toBe(true);
  });

  it('pauses on todo.create without preauth/approval then resumes with token', () => {
    const run = agent.createMorningBrief('sp', 'u1', { includeTodoWrite: true });
    const paused = agent.tick('sp', 'u1', run.id);
    expect(paused.status).toBe('paused');
    expect(paused.steps.some((s) => s.status === 'needs_approval')).toBe(true);

    const issued = gateway.issueApproval('u1', 'sp', 'todo.create', {
      title: '晨间例行检查',
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;
    const finished = agent.tick('sp', 'u1', run.id, {
      approvalToken: issued.approvalToken,
    });
    expect(finished.status).toBe('completed');
  });

  it('preauth grant auto-runs medium todo.create within budget', () => {
    const grant = agent.createPreauth('sp', 'u1', {
      allowedCapabilities: ['safe.query.status', 'todo.suggest', 'todo.create'],
      maxWrites: 1,
    });
    const run = agent.createMorningBrief('sp', 'u1', {
      includeTodoWrite: true,
      preauthGrantId: grant.id,
    });
    const done = agent.tick('sp', 'u1', run.id);
    expect(done.status).toBe('completed');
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
    expect(paused.status).toBe('paused');
    expect(paused.steps[0].status).toBe('needs_approval');
  });
});
