import { detectStudioModuleIntent, proposeFromRequirement } from './studio.propose';

describe('proposeFromRequirement', () => {
  it('builds a fishing log candidate', () => {
    const result = proposeFromRequirement('帮我做一个钓鱼日志模块，记录钓点和鱼种');
    expect(result.ok).toBe(true);
    expect(result.candidate?.testOnly).toBe(true);
    expect(result.candidate?.id).toBe('personal.fishing_log');
    expect(result.candidate?.fields.some((f) => f.id === 'location')).toBe(true);
    expect(result.disclaimer).toMatch(/审批发布/);
  });

  it('detects module creation intent, ignores ordinary chat', () => {
    expect(detectStudioModuleIntent('做成英语学习模块')).toBe(true);
    expect(detectStudioModuleIntent('为我制定七天英语学习计划，做成一个学习打卡模块')).toBe(true);
    expect(detectStudioModuleIntent('创建一个钓鱼日志模块')).toBe(true);
    expect(detectStudioModuleIntent('英语怎么学比较好')).toBe(false);
    expect(detectStudioModuleIntent('模块是什么')).toBe(false);
    expect(detectStudioModuleIntent('不要创建模块')).toBe(false);
  });

  it('builds a 7-day english check-in candidate', () => {
    const result = proposeFromRequirement('做成英语学习模块，每天打卡');
    expect(result.ok).toBe(true);
    expect(result.candidate?.id).toBe('personal.english_checkin');
    expect(result.candidate?.displayName).toBe('英语学习打卡');
    const plan = (result.candidate?.views ?? []).find(
      (v: any) => v?.type === 'checkin_plan',
    ) as any;
    expect(plan.days).toHaveLength(7);
    expect(result.candidate?.fields.some((f) => f.id === 'done')).toBe(true);
  });

  it('keeps confirmed proposal features in the manifest views and fields', () => {
    const result = proposeFromRequirement('创建地球足迹模块方案模块 地球足迹 帮我管理旅游足迹', {
      title: '地球足迹模块方案',
      features: [
        { id: 'globe', label: '动态地球足迹', support: 'composable', selected: true },
        { id: 'album', label: '旅行相册时间轴', support: 'composable', selected: true },
        { id: 'budget', label: '旅行预算', support: 'composable', selected: true },
        { id: 'ai-photo', label: 'AI 自动识别照片地点', support: 'unsupported', selected: false },
      ],
    });
    expect(result.ok).toBe(true);
    expect(result.candidate?.displayName).toBe('地球足迹');
    const view = (result.candidate?.views ?? []).find((v: any) => v?.type === 'genui_features') as any;
    expect(view.features.map((f: any) => f.label)).toEqual(['动态地球足迹', '旅行相册时间轴', '旅行预算']);
    expect(result.candidate?.fields.some((f) => f.id === 'place')).toBe(true);
    expect(result.candidate?.fields.some((f) => f.id === 'amount')).toBe(true);
  });

  it('rejects code/shell style requests', () => {
    const result = proposeFromRequirement('做一个能执行任意代码和 shell 的模块');
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('forbidden_capability_request');
  });

  it('rejects external agent market / wasm style requests (P26)', () => {
    const market = proposeFromRequirement('接入外部 Agent 市场插件');
    expect(market.ok).toBe(false);
    const wasm = proposeFromRequirement('用 wasm 沙箱跑用户脚本');
    expect(wasm.ok).toBe(false);
  });
});
