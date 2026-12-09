import { SuggestService } from './suggest.service';
import { __resetForTests as resetLife } from '../life/life.store';
import { __resetForTests as resetHome } from '../home/home.store';
import { __resetForTests as resetMemory } from '../memory/memory.store';
import { __resetForTests as resetPersonal } from '../personal/personal.store';
import { __resetForTests as resetSensitive } from '../sensitive/sensitive.store';
import { addShopping } from '../home/home.store';
import { addInterest } from '../personal/personal.store';

describe('SuggestService', () => {
  const svc = new SuggestService();

  beforeEach(() => {
    resetLife();
    resetHome();
    resetMemory();
    resetPersonal();
    resetSensitive();
  });

  it('emits advisory suggestions without auto-execute', () => {
    expect(svc.policy().autoExecute).toBe(false);
    const empty = svc.forToday('sg1');
    expect(empty.items.some((i) => i.id === 's-todo-empty')).toBe(true);
    expect(empty.items.some((i) => i.id === 's-memory-off')).toBe(true);

    addShopping('sg1', '牛奶');
    addShopping('sg1', '面包');
    addShopping('sg1', '鸡蛋');
    addInterest('sg1', '钓鱼');
    const next = svc.forToday('sg1');
    expect(next.items.some((i) => i.kind === 'shopping')).toBe(true);
    expect(next.items.some((i) => i.kind === 'diary')).toBe(true);
  });
});
