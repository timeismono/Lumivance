import { randomUUID } from 'node:crypto';
import { CapabilityGateway } from './capability-gateway';
import { __resetForTests as resetLife } from '../life/life.store';

describe('CapabilityGateway', () => {
  const gw = new CapabilityGateway();

  beforeEach(() => {
    resetLife();
  });

  it('suggests without write and requires approval for create', () => {
    const suggest = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.suggest',
      params: { title: '买菜' },
      autonomy: 'suggest',
    });
    expect(suggest.ok).toBe(true);
    if (suggest.ok) expect(suggest.result.written).toBe(false);

    const denied = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.create',
      params: { title: '买菜' },
      autonomy: 'approve_each',
    });
    expect(denied.ok).toBe(false);
  });

  it('binds approval to params/user/space and rejects tamper/cross-user', () => {
    const issued = gw.issueApproval({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.create',
      params: { title: '买菜' },
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    const tampered = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.create',
      params: { title: '转账' },
      autonomy: 'approve_each',
      approvalToken: issued.approvalToken,
    });
    expect(tampered.ok).toBe(false);

    const cross = gw.execute({
      userId: 'u2',
      spaceId: 's2',
      capabilityId: 'todo.create',
      params: { title: '买菜' },
      autonomy: 'approve_each',
      approvalToken: issued.approvalToken,
    });
    expect(cross.ok).toBe(false);

    const ok = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.create',
      params: { title: '买菜' },
      autonomy: 'approve_each',
      approvalToken: issued.approvalToken,
    });
    expect(ok.ok).toBe(true);
    expect(gw.listTodos('s1')).toHaveLength(1);
    expect(gw.listTodos('s2')).toHaveLength(0);
  });

  it('never allows shell/sql capabilities', () => {
    const denied = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'shell.exec',
      params: {},
      autonomy: 'limited_preauth',
    });
    expect(denied.ok).toBe(false);
  });

  it('limited_preauth skips token for medium risk inside grant', () => {
    const ok = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.create',
      params: { title: '预授权写入' },
      autonomy: 'limited_preauth',
      preauth: {
        grantId: 'g1',
        allowedCapabilities: ['todo.create'],
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      },
    });
    expect(ok.ok).toBe(true);
  });

  it('limited_preauth never skips high risk', () => {
    const denied = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'module.publish',
      params: { moduleId: 'personal.x' },
      autonomy: 'limited_preauth',
      preauth: {
        grantId: 'g1',
        allowedCapabilities: ['module.publish'],
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      },
    });
    expect(denied.ok).toBe(false);
    if (!denied.ok) expect(denied.reason).toBe('approval_required');
  });

  it('requires approval for finance expense create', () => {
    const denied = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'finance.expense.create',
      params: { amountCents: 100, category: '餐饮' },
      autonomy: 'approve_each',
    });
    expect(denied.ok).toBe(false);

    const issued = gw.issueApproval({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'finance.expense.create',
      params: { amountCents: 100, category: '餐饮' },
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;
    const ok = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'finance.expense.create',
      params: { amountCents: 100, category: '餐饮' },
      autonomy: 'approve_each',
      approvalToken: issued.approvalToken,
    });
    expect(ok.ok).toBe(true);
  });

  it('lists capability metadata with riskLevel and approvalPolicy', () => {
    const caps = gw.listCapabilities();
    const schedule = caps.find((c) => c.capabilityId === 'schedule.create');
    expect(schedule?.riskLevel).toBe('MEDIUM');
    expect(schedule?.approvalPolicy).toBe('confirm_params_bound');
    expect(schedule?.version).toBe('1.0.0');
  });

  it('creates schedule via approval and isolates spaces', () => {
    const params = {
      title: '周末家庭活动',
      startAt: '2026-05-10T10:00:00.000Z',
      idempotencyKey: randomUUID(),
    };
    const issued = gw.issueApproval({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'schedule.create',
      params,
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    const ok = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'schedule.create',
      params,
      autonomy: 'approve_each',
      approvalToken: issued.approvalToken,
    });
    expect(ok.ok).toBe(true);
    expect(gw.listSchedules('s1')).toHaveLength(1);
    expect(gw.listSchedules('s2')).toHaveLength(0);

    // re-issue + execute same idempotency key must not duplicate
    const issued2 = gw.issueApproval({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'schedule.create',
      params,
    });
    expect(issued2.ok).toBe(true);
    if (!issued2.ok) return;
    const again = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'schedule.create',
      params,
      autonomy: 'approve_each',
      approvalToken: issued2.approvalToken,
    });
    expect(again.ok).toBe(true);
    if (again.ok) expect(again.idempotent).toBe(true);
    expect(gw.listSchedules('s1')).toHaveLength(1);
  });

  it('supports approval center list/deny without exposing raw token', () => {
    const issued = gw.issueApproval({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.create',
      params: { title: '审批中心' },
    });
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    const pending = gw.listApprovals('u1', 's1', { status: 'pending' });
    expect(pending.length).toBeGreaterThanOrEqual(1);
    expect((pending[0] as { approvalToken?: string }).approvalToken).toBeUndefined();
    expect(pending[0].params).toEqual({ title: '审批中心' });

    const denied = gw.denyApproval(issued.approvalId, 'u1', 'user_cancel');
    expect(denied.ok).toBe(true);

    const exec = gw.execute({
      userId: 'u1',
      spaceId: 's1',
      capabilityId: 'todo.create',
      params: { title: '审批中心' },
      autonomy: 'approve_each',
      approvalToken: issued.approvalToken,
    });
    expect(exec.ok).toBe(false);
  });
});
