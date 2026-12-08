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
});
