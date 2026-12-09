import { ModulesService } from './modules.service';
import { __resetForTests } from './modules.store';

const fishing = {
  schemaVersion: '0.1.0',
  id: 'personal.fishing_log',
  version: '0.0.1',
  displayName: '钓鱼日志',
  fields: [
    { id: 'location', type: 'string', required: true },
    { id: 'species', type: 'string', required: true },
    { id: 'weight', type: 'number', unit: 'kg' },
  ],
  actions: ['record.create', 'record.list', 'record.delete'],
  storageNamespace: 'personal.fishing_log',
};

describe('ModulesService', () => {
  const svc = new ModulesService();

  beforeEach(() => __resetForTests());

  it('installs declarative module and keeps data on uninstall', () => {
    const installed = svc.install('sp1', fishing);
    expect(installed.manifest.id).toBe('personal.fishing_log');
    const rec = svc.createRecord('sp1', 'personal.fishing_log', {
      location: '湖边',
      species: '鲫鱼',
      weight: 0.4,
    });
    expect(rec.values.species).toBe('鲫鱼');
    svc.uninstall('sp1', 'personal.fishing_log', false);
    expect(svc.list('sp1').items).toHaveLength(0);
  });

  it('rejects manifests with code fields', () => {
    expect(() =>
      svc.install('sp1', { ...fishing, script: 'evil()' }),
    ).toThrow();
  });
});
