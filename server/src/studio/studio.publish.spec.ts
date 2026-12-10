import { StudioService } from './studio.service';
import { ModulesService } from '../modules/modules.service';
import { GatewayService } from '../ai/gateway.service';
import { AiService } from '../ai/ai.service';
import { __resetForTests as resetStudio } from './studio.store';
import { __resetForTests as resetModules, listRecords } from '../modules/modules.store';

describe('Studio publish / rollback', () => {
  const modules = new ModulesService();
  // AiService needs env; GatewayService only needs it for routing — construct lightly
  const ai = {
    listModels: () => [],
    isConfigured: () => false,
  } as unknown as AiService;
  const gateway = new GatewayService(ai);
  const studio = new StudioService(modules, gateway, ai);

  beforeEach(() => {
    resetStudio();
    resetModules();
  });

  it('isolates test records and publishes only after approval', () => {
    const proposal = studio.propose('u-space', '帮我做一个钓鱼日志模块');
    const candidateId = proposal.candidateId as string;
    studio.installTest('u-space', candidateId);

    const testRec = modules.createRecord('u-space', 'personal.fishing_log', {
      location: '湖边',
      species: '鲫鱼',
    });
    expect(testRec.env).toBe('test');

    expect(() =>
      studio.publish('u-space', 'user-1', candidateId, undefined),
    ).toThrow();

    const issued = gateway.issueApproval(
      'user-1',
      'u-space',
      'module.publish',
      { moduleId: 'personal.fishing_log', candidateId },
    );
    expect(issued.ok).toBe(true);
    if (!issued.ok) return;

    const published = studio.publish(
      'u-space',
      'user-1',
      candidateId,
      issued.approvalToken,
    );
    expect(published.module.status).toBe('active');
    expect(published.module.manifest.testOnly).toBe(false);
    expect(listRecords('u-space', 'personal.fishing_log', 'test')).toHaveLength(1);
    expect(listRecords('u-space', 'personal.fishing_log', 'prod')).toHaveLength(0);

    const prodRec = modules.createRecord('u-space', 'personal.fishing_log', {
      location: '河边',
      species: '鲤鱼',
    });
    expect(prodRec.env).toBe('prod');

    const rb = gateway.issueApproval('user-1', 'u-space', 'module.rollback', {
      moduleId: 'personal.fishing_log',
    });
    expect(rb.ok).toBe(true);
    if (!rb.ok) return;
    const rolled = studio.rollback(
      'u-space',
      'user-1',
      'personal.fishing_log',
      rb.approvalToken,
    );
    expect(rolled.module.status).toBe('test');
    expect(listRecords('u-space', 'personal.fishing_log', 'prod')).toHaveLength(1);
  });

  it('reject leaves core unchanged', () => {
    const proposal = studio.propose('u-space', '帮我做一个习惯打卡模块');
    const rejected = studio.reject('u-space', proposal.candidateId as string);
    expect(rejected.officialCoreUnchanged).toBe(true);
    expect(modules.list('u-space').items).toHaveLength(0);
  });
});
