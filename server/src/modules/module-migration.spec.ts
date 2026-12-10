import { planMigration } from './module-migration';
import type { ModuleManifest } from './module-schema.validate';

const base: ModuleManifest = {
  schemaVersion: '0.1.0',
  id: 'personal.fishing_log',
  version: '0.0.1',
  displayName: '钓鱼日志',
  fields: [
    { id: 'location', type: 'string', required: true },
    { id: 'species', type: 'string', required: true },
  ],
  actions: ['record.create', 'record.list'],
  storageNamespace: 'personal.fishing_log',
};

describe('planMigration', () => {
  it('flags additive upgrade as auto-applicable', () => {
    const next: ModuleManifest = {
      ...base,
      version: '0.0.2',
      fields: [
        ...base.fields,
        { id: 'weather', type: 'string' },
        { id: 'bait', type: 'string' },
      ],
    };
    const plan = planMigration(base, next);
    expect(plan.destructive).toBe(false);
    expect(plan.canAutoApply).toBe(true);
    expect(plan.changes.some((c) => c.kind === 'add')).toBe(true);
  });

  it('marks incompatible type change destructive', () => {
    const next: ModuleManifest = {
      ...base,
      version: '0.0.3',
      fields: [
        { id: 'location', type: 'number', required: true },
        { id: 'species', type: 'string', required: true },
      ],
    };
    const plan = planMigration(base, next);
    expect(plan.destructive).toBe(true);
    expect(plan.canAutoApply).toBe(false);
  });
});
