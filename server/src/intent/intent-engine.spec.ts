import { analyzeIntent, buildQuestion, designSolution, parseBlocks } from './intent-engine';
import { PLATFORM_CAPABILITIES, capabilityPromptBlock } from './capability-catalog';

// 60+ behavior cases: [text, expectClarify]
const CASES: [string, boolean][] = [
  ['你好', false], ['你好，今天有什么建议？', false], ['什么是光合作用', false],
  ['给我制定一个每天30分钟、持续七天的英语学习计划', false],
  ['帮我管理生活', true], ['我想管理家庭日常事务', true],
  ['帮我做一个旅游足迹模块', true], ['帮我做一个健身模块', true],
  ['我最近想锻炼', true], ['帮我安排学习', true],
  ['提醒我明天交作业', false], ['创建待办：买牛奶', false],
  ['不要创建模块', false], ['模块是什么', false], ['怎么创建模块', false],
  ['做成英语学习打卡模块', false], ['创建一个钓鱼日志模块', false],
  ['帮我做一个家庭模块', true], ['我想管理我的旅行照片', false],
  ['我觉得现在的软件不好用', true], ['为什么打不开', false],
  ['记住我喜欢喝茶', false], ['还记得我上次说的吗', false],
  ['查一下我的待办', false], ['分析我一周完成情况', false],
  ['把模块放到首页', false], ['每天提醒我喝水', false],
  ['帮我做一个记账模块', true], ['帮我做一个健康模块', true],
  ['帮我做一个学习模块', true], ['帮我管理家庭', true],
  ['给我一个七天计划', false], ['英语怎么学比较好', false],
  ['今天天气怎么样', false], ['讲个笑话', false],
  ['帮我做一个习惯打卡模块，每天30分钟', false],
  ['创建一个阅读笔记模块', false], ['新建一个购物清单模块', false],
  ['我想锻炼', true], ['帮我管理日常', true],
  ['做一个旅行模块', true], ['做一个家庭记账模块，再把它放到首页', true],
  ['不需要预算统计', false], ['取消', false], ['确认', false],
  ['增肌', false], ['减脂', false], ['地球足迹', false],
  ['帮我做一个睡眠模块', true], ['帮我做一个饮食模块', true],
  ['制定计划', false], ['安排一下周末', false],
  ['查询我的日程', false], ['删除这个待办', false],
  ['修改模块加一个字段', false], ['推荐一本书', false],
  ['什么是模块', false], ['帮我做一个宠物模块', true],
  ['帮我做一个植物养护模块', true], ['帮我做一个汽车保养模块', true],
  ['你好吗', false], ['谢谢', false], ['再见', false],
  // 2026-12-13 real-model eval CHECK classes, paraphrased (not acceptance wording):
  ['我有点累', false], ['我想开始运动', true], ['帮我规划一下阅读', true],
  ['这个应用用着不顺手', true], ['帮我整理一下我的邮票', true],
  ['想记录狗狗的成长', true], ['家里有很多书想整理', true],
  ['我想增肌', false], ['帮我安排每天30分钟学习', false],
  ['软件登录时报错', false], ['记录一下今天体重70公斤', false],
];

describe('H02 intent engine behavior eval (automated, no real model)', () => {
  it.each(CASES)('%s clarify=%s', (text, clarify) => {
    expect(analyzeIntent(text).needsClarification).toBe(clarify);
  });
  it('concise mode never clarifies', () => {
    expect(analyzeIntent('帮我管理生活', 'concise').needsClarification).toBe(false);
  });
  it('multi-intent module + layout', () => {
    const a = analyzeIntent('创建一个家庭记账模块，再把它放到首页');
    expect(a.intents).toContain('MODULE_CREATE');
    expect(a.intents).toContain('UI_CUSTOMIZE');
  });
  it('explicit params recorded, not re-asked', () => {
    const a = analyzeIntent('每天30分钟持续七天英语计划');
    expect(a.explicit.length).toBeGreaterThan(0);
    expect(a.needsClarification).toBe(false);
  });
  it('capability catalog honest: image unavailable, payment unavailable', () => {
    expect(PLATFORM_CAPABILITIES.find((c) => c.id === 'image.understand')?.status).toBe('BLOCKED');
    expect(capabilityPromptBlock()).toContain('禁止承诺 UNSUPPORTED/BLOCKED');
  });
  it('question protocol fields', () => {
    const task: any = { taskId: 't1', conversationId: 'c1', originalGoal: '健身模块', answered: {}, rejected: [] };
    const q = buildQuestion(task, 'fitness');
    expect(q.questionId).toBeTruthy(); expect(q.options?.length).toBeGreaterThan(1);
    expect(q.allowCustom).toBe(true);
  });
  it('solution marks unsupported and respects rejection', () => {
    const task: any = { originalGoal: '旅游足迹模块', answered: { q: '地球足迹' }, rejected: ['旅行预算'] };
    const p = designSolution(task);
    expect(p.features.find((f) => f.id === 'ai-photo')?.support).toBe('unsupported');
    expect(p.features.find((f) => f.id === 'budget')?.selected).toBe(false);
  });
  it('stranger vague module requests clarify generically, no dedicated template', () => {
    for (const t of ['帮我做一个茶叶管理模块','帮我做一个冰箱库存模块','帮我做一个收藏品模块','帮我做一个租房记录模块'])
      expect(analyzeIntent(t).needsClarification).toBe(true);
  });
  it('explicit stranger request does not over-ask', () => {
    expect(analyzeIntent('创建一个茶叶品鉴日志模块，每天记录一次').needsClarification).toBe(false);
  });
  it('proposal carries purpose/ops/data/logic/limitations', () => {
    const p = designSolution({ originalGoal: '旅游足迹模块', answered: { q: '地球足迹' }, rejected: [] } as any);
    expect(p.purpose).toBeTruthy(); expect(p.coreOps?.length).toBeGreaterThan(0);
    expect(p.dataModel?.length).toBeGreaterThan(0); expect(p.limitations.length).toBeGreaterThan(0);
  });
  it('parse failure keeps text', () => {
    expect(parseBlocks('not json', '正文')[0].text).toBe('正文');
  });
});
