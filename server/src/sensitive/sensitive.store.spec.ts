import {
  __resetForTests,
  createExpense,
  createHealthMetric,
  deleteExpense,
  listExpenses,
  listHealth,
  redactSensitive,
} from './sensitive.store';

describe('sensitive.store', () => {
  beforeEach(() => __resetForTests());

  it('stores expenses and health metrics locally', () => {
    const e = createExpense({
      spaceId: 's1',
      amountCents: 1250,
      category: '餐饮',
      note: '午饭',
    });
    expect(listExpenses('s1')[0].id).toBe(e.id);

    const h = createHealthMetric({
      spaceId: 's1',
      kind: 'steps',
      value: 8000,
    });
    expect(listHealth('s1')[0].id).toBe(h.id);
    expect(deleteExpense('s1', e.id)).toBe(true);
  });

  it('redacts sensitive strings for audit-safe digests', () => {
    const a = redactSensitive('午饭花了38.5');
    const b = redactSensitive('午饭花了38.5');
    const c = redactSensitive('其他');
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toHaveLength(12);
  });
});
