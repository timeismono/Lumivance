import { COMPONENT_REGISTRY } from './registry';
import { validateGenUi } from './schema';
import { composeFromGoal } from './composer';

describe('H03 GenUI', () => {
  it('registers 12 components with full metadata', () => {
    expect(COMPONENT_REGISTRY).toHaveLength(12);
    for (const c of COMPONENT_REGISTRY) {
      expect(c.componentVersion).toBeTruthy();
      expect(c.supportedPlatforms.length).toBeGreaterThan(0);
      expect(c.fallbackBehavior).toBeTruthy();
    }
  });
  it('unknown component downgrades, never executes', () => {
    const r = validateGenUi({ schemaVersion: '2.0.0', documentId: 'd', title: 't', layout: 'single', permissions: [], fallback: 'x',
      nodes: [{ id: 'a', component: 'EvilWidget', props: { html: '<script>1</script>' } }] });
    expect(r.normalized!.nodes[0].component).toBe('InteractiveCard');
    expect(r.normalized!.nodes[0].state).toBe('unsupported');
  });
  it('forbidden action capability is stripped and blocks', () => {
    const r = validateGenUi({ schemaVersion: '2.0.0', documentId: 'd', title: 't', layout: 'single', permissions: [], fallback: 'x',
      nodes: [{ id: 'a', component: 'TaskBoard', actions: [{ actionId: 'x', capabilityId: 'shell.exec' }] }] });
    expect(r.ok).toBe(false);
    expect(r.normalized!.nodes[0].actions).toHaveLength(0);
  });
  it('composes stranger need from feature semantics, not a scene template', () => {
    const r = composeFromGoal('管理我的茶叶', ['库存编辑', '品鉴时间轴', '冲泡统计']);
    const comps = r.normalized!.nodes.map((n) => n.component);
    expect(comps).toContain('AiProposalPanel');
    expect(comps).toContain('DataEditor');
    expect(comps).toContain('Timeline');
    expect(comps).toContain('SmartChart');
    expect(r.ok).toBe(true);
  });
  it('travel/family/fitness/finance/study compose with real bindings', () => {
    for (const feats of [['动态地球足迹', '旅行相册时间轴'], ['家庭日程', '采购清单'], ['训练计划打卡', '进度统计'], ['消费统计', '预算进度'], ['课程安排', '学习任务清单']]) {
      const r = composeFromGoal('目标', feats);
      expect(r.ok).toBe(true);
      expect(r.normalized!.nodes.some((n) => n.binding)).toBe(true);
    }
  });
});
