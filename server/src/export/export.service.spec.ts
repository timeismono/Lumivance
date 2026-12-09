import { ExportService } from './export.service';
import { createTodo } from '../life/life.store';
import { __resetForTests as resetLife } from '../life/life.store';
import { createExpense } from '../sensitive/sensitive.store';
import { __resetForTests as resetSensitive } from '../sensitive/sensitive.store';
import { wipeSpaceData } from '../privacy/space-wipe';

describe('ExportService (P28)', () => {
  const svc = new ExportService();

  beforeEach(() => {
    resetLife();
    resetSensitive();
  });

  it('archive keeps todo titles but not expense bodies', () => {
    createTodo({ spaceId: 's1', title: '买菜' });
    createExpense({
      spaceId: 's1',
      amountCents: 3800,
      category: '餐饮',
      note: '秘密午餐',
    });
    const arch = svc.buildArchive('u1', 's1');
    expect(arch.payload.todos[0].title).toBe('买菜');
    expect(arch.payload.sensitive.expensesCount).toBe(1);
    expect(arch.payload.sensitive.bodiesIncluded).toBe(false);
    expect(JSON.stringify(arch)).not.toContain('秘密午餐');
    expect(JSON.stringify(arch)).not.toContain('3800');
  });

  it('requires confirm phrase to wipe', () => {
    expect(() => svc.wipeSpace('u1', 's1', 'nope')).toThrow();
    createTodo({ spaceId: 's1', title: 'x' });
    const wiped = svc.wipeSpace('u1', 's1', 'DELETE_MY_SPACE');
    expect(wiped.ok).toBe(true);
    expect(svc.buildPreview('u1', 's1').entities.todos).toBe(0);
  });

  afterAll(() => {
    wipeSpaceData('s1');
  });
});
