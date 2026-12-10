import { AutomationService } from './automation.service';
import { GatewayService } from '../ai/gateway.service';
import { AiService } from '../ai/ai.service';
import { __resetForTests } from './automation.store';
import { __resetForTests as resetLife } from '../life/life.store';

describe('AutomationService', () => {
  const gateway = new GatewayService({
    listModels: () => [],
  } as unknown as AiService);
  const auto = new AutomationService(gateway);

  beforeEach(() => {
    __resetForTests();
    resetLife();
  });

  it('seeds three builtin scenarios and runs them read-only', () => {
    const seeded = auto.seedBuiltins('sp', 'u1');
    expect(seeded.items.length).toBeGreaterThanOrEqual(3);

    const brief = seeded.items.find((i) => i.builtin === 'daily_life_brief')!;
    const summary = seeded.items.find((i) => i.builtin === 'weekly_todo_summary')!;
    const grocery = seeded.items.find((i) => i.builtin === 'weekly_grocery_draft')!;

    const r1 = auto.execute('sp', 'u1', brief.id);
    expect(r1.status).toBe('SUCCEEDED');
    expect((r1.output as { readOnly?: boolean }).readOnly).toBe(true);

    const r2 = auto.execute('sp', 'u1', summary.id);
    expect(r2.status).toBe('SUCCEEDED');

    const r3 = auto.execute('sp', 'u1', grocery.id);
    expect(r3.status).toBe('SUCCEEDED');
    expect((r3.output as { written?: boolean }).written).toBe(false);

    const policy = auto.policy();
    expect(policy.runtimeNote).toMatch(/local Lumivance server/i);
  });

  it('requires approval when grocery write requested', () => {
    const seeded = auto.seedBuiltins('sp', 'u1');
    const grocery = seeded.items.find((i) => i.builtin === 'weekly_grocery_draft')!;
    const r = auto.execute('sp', 'u1', grocery.id, { writeGroceryTodo: true });
    expect(r.status).toBe('AWAITING_APPROVAL');
  });
});
