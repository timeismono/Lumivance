import { randomUUID } from 'crypto';
import type {
  IntentAnalysis, IntentQuestion, IntentType, ProactivityMode,
  RequirementTask, ResponseBlock, SolutionProposal,
} from './intent.types';
import { PLATFORM_CAPABILITIES } from './capability-catalog';
import { composeFromProposal } from '../genui/composer';

/**
 * Deterministic fallback/routing layer. The model receives the capability
 * prompt for semantic understanding; this layer only decides whether a
 * request is simple/explicit (go straight to model/execution) or vague and
 * complex (clarify first), and builds structured questions/proposals.
 * It never fabricates execution results.
 */

const DOMAIN_HINTS: [RegExp, string][] = [
  [/健身|锻炼|运动|增肌|减脂/, 'fitness'],
  [/家庭|家人|家务|采购|库存/, 'family'],
  [/旅行|旅游|足迹|相册|照片/, 'travel'],
  [/学习|英语|读书|阅读/, 'study'],
  [/记账|财务|预算|开支|账单/, 'finance'],
  [/健康|睡眠|体重|饮食/, 'health'],
  [/生活|日常/, 'life'],
];

export function detectDomain(text: string): string {
  for (const [re, d] of DOMAIN_HINTS) if (re.test(text)) return d;
  return 'general';
}

export function analyzeIntent(text: string, mode: ProactivityMode = 'balanced'): IntentAnalysis {
  const t = String(text || '').trim();
  const intents: IntentType[] = [];
  const add = (i: IntentType) => { if (!intents.includes(i)) intents.push(i); };
  const explicit: string[] = [];
  const inferred: string[] = [];
  const missing: string[] = [];

  if (/^(你好|hi|hello|早上好|晚上好)/i.test(t)) add('CHAT');
  if (/不好用|用不了|报错|失败|打不开|为什么.*(没|不)/.test(t)) add('TROUBLESHOOTING');
  if (/记住|别忘了|以后记得/.test(t)) add('MEMORY_UPDATE');
  if (/我(之前|上次).*(说|记)|回忆|还记得/.test(t)) add('MEMORY_QUERY');
  if (/提醒我|待办|记一下|记录一下/.test(t)) add('RECORD_CREATE');
  if (/改成|修改|更新|删掉|删除/.test(t) && /模块|记录|待办|日程/.test(t)) add('RECORD_UPDATE');
  if (/自动|每天.*提醒|定时/.test(t)) add('AUTOMATION_CREATE');
  if (/首页|布局|界面|主题|放到.*页/.test(t)) add('UI_CUSTOMIZE');
  if (/计划|安排|规划/.test(t)) add('PLANNING');
  if (/分析|统计|完成情况|趋势/.test(t)) add('DATA_ANALYSIS');
  if (/查|看看|有哪些|多少/.test(t) && /待办|日程|记录|模块|记忆/.test(t)) add('DATA_QUERY');
  const moduleCreate = /(创建|做成|生成|新建|帮我做|做|建)(一个|个)?[^，。；;]{0,16}模块/.test(t)
    && !/不要|别创建|不用|怎么|如何|为什么|什么是/.test(t);
  if (moduleCreate) add('MODULE_CREATE');
  if (/修改.*模块|模块.*(加|去掉|删除).*(功能|字段)/.test(t)) add('MODULE_MODIFY');
  if (/建议|怎么办|推荐/.test(t)) add('ADVICE');
  if (/是什么|为什么|怎么|如何|\?|？/.test(t) && !moduleCreate) add('QUESTION');
  if (intents.length === 0) add(t.length <= 12 ? 'CHAT' : 'QUESTION');

  // Explicit parameters the user already gave — never re-ask these.
  const dur = t.match(/(\d+)\s*(分钟|小时|天|周|个月)/g);
  if (dur) explicit.push(...dur.map((d) => `时长/周期:${d}`));
  if (/每天|每周|七天|7天|一周/.test(t)) explicit.push('频率/周期已明确');
  if (/不要|不需要|不用/.test(t)) {
    const m = t.match(/(?:不要|不需要|不用)([^，。；;]{2,12})/);
    if (m) explicit.push(`明确拒绝:${m[1]}`);
  }

  // Simple chat (greeting / emotion / small talk) never clarifies: answer
  // directly instead of turning it into a requirements interview.
  const simpleChat = (/^(你好|hi|hello|早上好|晚上好|谢谢|再见)/i.test(t)
    || /(有点累|好累|难过|开心|心烦|焦虑|无聊)/.test(t))
    && !/(模块|管理|整理|记录|安排|规划|计划|创建|做个|做一个)/.test(t);

  const domain = detectDomain(t);
  const vagueGoal = /帮我(管理|安排|搞定)(生活|家庭|日常)?$|我想(管理)$|帮我管理|管理生活|管理家庭|管理日常/.test(t)
    || (moduleCreate && t.replace(/帮我|创建|做成|生成|新建|一个|模块/g, '').trim().length <= 6 && !explicit.length);
  const complex = (moduleCreate && !/打卡|笔记|日志|清单|记录/.test(t)) || vagueGoal || intents.includes('PLANNING') && vagueGoal
    || (domain !== 'general' && /管理|模块|系统/.test(t) && !explicit.length && !/照片|相册|打卡|笔记|日志|清单/.test(t));
  if (complex && domain !== 'general' && !/打卡|笔记|日志|清单|记录|照片/.test(t)) missing.push('核心目标方向');
  if (moduleCreate && !/打卡|记录|日志|清单|统计|提醒|笔记|照片|相册/.test(t)) missing.push('模块核心操作');

  // Generic vague-request shapes (structural, not tied to specific topics):
  // the direction chosen would change the whole solution, and the user gave
  // no goal, parameters, or core operation yet. Explicit details already
  // given (duration/frequency/specific operation) suppress clarification.
  const specificOps = /打卡|笔记|日志|清单|统计|提醒|照片|相册|保质期|库存|体重|疫苗|价格|分类|时间轴|到期/.test(t);
  // "I want to start <generic activity>" with no direction or schedule.
  const vagueAspiration = /(想|打算|准备|希望).{0,6}(锻炼|健身|运动|学习|读书|阅读)/.test(t)
    && !explicit.length && !/(增肌|减脂|减肥|四级|六级|考研|考试|备考)/.test(t);
  // "Arrange/plan <domain activity> for me" with no goal or time budget.
  const vaguePlanning = /(安排|规划)/.test(t) && domain !== 'general' && !explicit.length
    && !/(四级|六级|考研|考试|备考|增肌|减脂)/.test(t);
  // Vague complaint with no concrete symptom to troubleshoot.
  const vagueComplaint = /(不好用|不顺手|很难用|体验不好|用着别扭)/.test(t)
    && !/(报错|打不开|闪退|卡顿|登录|同步|支付|崩溃|没反应)/.test(t);
  // Long-term record-keeping / organising a collection, core operation unstated.
  const vagueRecordKeeping = (/(想|帮我|我要).{0,4}(记录|整理|管一下|管起来|管理)/.test(t)
    || /(想整理|整理一下|整理整理|管一下|管起来)/.test(t))
    && !specificOps && !explicit.length && !/\d/.test(t)
    && !/(提醒|待办|今天|明天|后天)/.test(t);
  if (vagueAspiration || vaguePlanning) missing.push('核心目标方向');
  if (vagueComplaint) missing.push('具体不好用的方面');
  if (vagueRecordKeeping) missing.push('核心管理方式');

  const needsClarification = mode !== 'concise' && !simpleChat
    && ((complex && missing.length > 0) || vagueAspiration || vaguePlanning
      || vagueComplaint || vagueRecordKeeping)
    && (!intents.includes('TROUBLESHOOTING') || vagueComplaint);
  if (needsClarification) inferred.push(`领域:${domain}（推测，待确认）`);
  return {
    intents,
    complexity: needsClarification ? 'complex' : explicit.length || intents.length === 1 ? 'explicit' : 'simple',
    needsClarification,
    reason: needsClarification ? '目标模糊且不同方向会显著改变方案' : '目标足够明确，直接处理',
    explicit, inferred, missing,
    domain: vagueComplaint ? 'feedback' : domain,
  };
}

const QUESTIONS: Record<string, { title: string; options: [string, string][] }> = {
  fitness: { title: '你主要想增肌、减脂，还是记录日常运动？', options: [['增肌', '训练计划+饮食+围度'], ['减脂', '有氧+热量+体重趋势'], ['记录日常运动', '打卡+时长统计']] },
  family: { title: '家庭管理你最想先解决哪一块？', options: [['家庭日程', '全家共享安排'], ['账单与采购', '开支+购物清单+库存'], ['家务分工', '任务分配与提醒']] },
  travel: { title: '旅行模块你最看重什么？', options: [['地球足迹', '动态地球+城市点亮'], ['旅行相册', '照片时间轴'], ['预算与行程', '花费+日程规划']] },
  study: { title: '学习模块的核心目标是什么？', options: [['每日打卡', '计划+连续天数'], ['笔记整理', '记录+复习提醒'], ['进度统计', '完成率与趋势']] },
  finance: { title: '财务管理主要记什么？', options: [['日常开支', '分类记账'], ['预算控制', '月预算+超支提醒'], ['家庭账单', '共享开支']] },
  health: { title: '健康记录主要关注什么？', options: [['睡眠', '时长与规律'], ['体重饮食', '趋势记录'], ['运动健康', '与锻炼联动']] },
  life: { title: '你想先管理生活的哪一部分？', options: [['日程待办', '安排与提醒'], ['习惯打卡', '坚持一件事'], ['记录生活', '日记与记忆']] },
  feedback: { title: '主要是哪方面不好用？', options: [['操作太绕', '步骤多、找不到入口'], ['功能不对', '想要的做不到'], ['速度或报错', '慢、卡、打不开']] },
  general: { title: '你最想先实现哪种管理方式？', options: [['记录与查找', '随手记+按条件找'], ['提醒与到期', '到期/定期提醒'], ['清单与统计', '条目管理+数量统计']] },
};

export function buildQuestion(task: RequirementTask, domain: string): IntentQuestion {
  const q = QUESTIONS[domain] ?? QUESTIONS.general;
  return {
    questionId: randomUUID(), conversationId: task.conversationId, taskId: task.taskId,
    kind: 'SINGLE_CHOICE', title: q.title,
    description: '选一个最接近的，也可以直接用一句话告诉我。',
    options: q.options.map(([label, description], i) => ({
      id: `opt${i + 1}`, label, description, recommended: i === 0,
    })),
    required: false, allowSkip: true, allowCustom: true, status: 'pending',
    expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
  };
}

export function designSolution(task: RequirementTask): SolutionProposal {
  const answer = Object.values(task.answered)[0] ?? '';
  const rejected = task.rejected.join(' ');
  const feat = (id: string, label: string, support: SolutionProposal['features'][0]['support'], note?: string) => ({
    id, label, support, note,
    selected: support !== 'unsupported' && !rejected.includes(label),
  });
  const byDomain: Record<string, SolutionProposal['features']> = {
    travel: [
      feat('globe', '动态地球足迹', 'partial' as never, '地球可打开，照片仅 Android 本机'),
      feat('album', '旅行相册时间轴', 'composable'),
      feat('budget', '旅行预算', 'composable'),
      feat('ai-photo', 'AI 自动识别照片地点', 'unsupported', '图片理解未接入'),
    ],
    family: [
      feat('schedule', '家庭日程', 'supported'), feat('shopping', '采购清单与库存', 'composable'),
      feat('chores', '家务分工', 'composable'), feat('budget', '家庭账单', 'composable'),
    ],
    fitness: [
      feat('plan', '训练计划打卡', 'supported'), feat('stats', '进度统计', 'composable'),
      feat('diet', '饮食记录', 'composable'),
    ],
  };
  const features = (byDomain[detectDomain(task.originalGoal)] ?? [
    feat('record', '记录与查找', 'supported'), feat('checkin', '每日打卡', 'supported'),
    feat('stats', '完成统计', 'composable'),
  ]).map((f) => ({ ...f, support: (f.support as string) === 'partial' ? 'composable' as const : f.support }));
  return {
    title: `${answer || '私人'}模块方案`,
    positioning: `围绕「${task.originalGoal}」的私人模块`,
    scenarios: [answer || '日常使用'],
    features,
    pages: ['模块首页', '记录列表', '统计'],
    flow: ['打开模块', '完成核心操作', '查看统计'],
    purpose: answer ? `解决「${answer}」的日常记录与查看` : '把模糊目标变成可执行的日常工具',
    coreOps: ['新增一条记录', '勾选/完成当日项', '按时间查看与统计'],
    dataModel: ['记录：标题/日期/状态/备注', '统计：完成数/连续天数'],
    logic: ['拒绝的功能不加入', '确认方案不等于授权写入，发布单独审批'],
    visual: 'Liquid Interaction 玻璃卡片，选中态明确',
    permissions: ['写入需你确认后发布'],
    limitations: features.filter((f) => f.support === 'unsupported').map((f) => `${f.label}：${f.note ?? '当前不支持'}`),
  };
}

export function clarificationBlocks(task: RequirementTask, question: IntentQuestion): ResponseBlock[] {
  return [
    { type: 'TEXT', text: `好，我先确认一个最影响方案的问题。`, taskId: task.taskId, state: task.state },
    { type: 'CLARIFICATION', question, taskId: task.taskId, state: task.state },
  ];
}

export function proposalBlocks(task: RequirementTask): ResponseBlock[] {
  return [
    { type: 'TEXT', text: '方案草案好了，你可以确认、修改或取消。确认方案不等于授权写入，发布时还会单独确认。', taskId: task.taskId, state: task.state },
    { type: 'MODULE_PROPOSAL', proposal: task.proposal, taskId: task.taskId, state: task.state, genui: task.proposal ? composeFromProposal(task.proposal).normalized : undefined },
  ];
}

/** Versioned response contract; parse failure keeps plain text. */
export const RESPONSE_CONTRACT_VERSION = 'h02.1';
export function wrapBlocks(blocks: ResponseBlock[]) {
  return { contractVersion: RESPONSE_CONTRACT_VERSION, blocks };
}
export function parseBlocks(raw: unknown, fallbackText: string): ResponseBlock[] {
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const blocks = (obj as any)?.blocks;
    if (Array.isArray(blocks) && blocks.every((b: any) => b && typeof b.type === 'string')) return blocks;
  } catch { /* fall through */ }
  return fallbackText ? [{ type: 'TEXT', text: fallbackText }] : [];
}
export { PLATFORM_CAPABILITIES };
