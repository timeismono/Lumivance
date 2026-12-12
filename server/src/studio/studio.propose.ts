import { validateModuleManifest } from '../modules/module-schema.validate';
import type { ModuleManifest } from '../modules/module-schema.validate';

function slugify(input: string) {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  // Keep namespace ASCII-safe for personal.* pattern
  const hash = Buffer.from(input, 'utf8').toString('hex').slice(0, 8);
  if (/^[a-z0-9_]+$/.test(ascii) && ascii.length >= 2) return ascii;
  return `mod_${hash}`;
}


/** Chat intent: user asks to create a personal module (not a question about modules). */
export function detectStudioModuleIntent(text: string): boolean {
  const t = String(text || '').trim();
  if (!t || /不要|别创建|不用创建|取消创建|怎么|如何|为什么|什么是/.test(t)) return false;
  return /(创建|做成|生成|新建|帮我做|做|建)(一个|个)?[^，。；;]{0,16}模块/.test(t)
    || /私人功能|Personal Studio/i.test(t);
}

export type CheckinDay = { day: number; title: string; task: string };

export function checkinPlanFor(text: string): CheckinDay[] | null {
  if (!/打卡|习惯|学习计划|英语|学习/.test(text)) return null;
  if (/英语|english/i.test(text)) {
    return [
      { day: 1, title: '认识英语表达', task: '学 20 个高频词，跟读 10 分钟' },
      { day: 2, title: '听力入门', task: '听一段短对话，写下听懂的句子' },
      { day: 3, title: '听力训练', task: '精听 15 分钟，复述主要内容' },
      { day: 4, title: '日常口语', task: '用英语介绍自己和今天的安排' },
      { day: 5, title: '阅读训练', task: '读一篇短文，整理 10 个生词' },
      { day: 6, title: '写作训练', task: '写 80 词英文日记' },
      { day: 7, title: '综合复习', task: '复习本周单词，做一次口语表达' },
    ];
  }
  return Array.from({ length: 7 }, (_, i) => ({
    day: i + 1,
    title: `第 ${i + 1} 天`,
    task: '完成今天的学习任务并打卡',
  }));
}

function inferName(text: string) {
  if (/英语|english/i.test(text) && /打卡|学习/.test(text)) return '英语学习打卡';
  const m =
    text.match(/(?:做成|创建|生成|新建|做|建)(?:一个|个)?(.+?)(?:模块|日志|记录|本|助手)/) ??
    text.match(/我想记(.+?)(?:的|，|,|。|$)/) ??
    text.match(/(.+?)日志/);
  if (m?.[1]) return m[1].trim().slice(0, 40);
  if (/钓鱼|fish/i.test(text)) return '钓鱼日志';
  if (/习惯|打卡|habit/i.test(text)) return '习惯打卡';
  if (/阅读|读书|book/i.test(text)) return '阅读笔记';
  return '私人记录';
}

function inferFields(text: string, displayName: string) {
  const fields: ModuleManifest['fields'] = [];
  const push = (id: string, type: string, required = false, unit?: string) => {
    if (!fields.some((f) => f.id === id)) {
      fields.push({ id, type, required, unit });
    }
  };

  if (checkinPlanFor(text) || /打卡/.test(displayName)) {
    push('day', 'number', true);
    push('task', 'string', true);
    push('done', 'boolean', true);
    push('date', 'date', false);
    push('note', 'string', false);
  } else if (/钓鱼|钓点|鱼种|fish/i.test(text) || displayName.includes('钓鱼')) {
    push('location', 'string', true);
    push('species', 'string', true);
    push('weight', 'number', false, 'kg');
    push('weather', 'string', false);
    push('photo', 'attachment', false);
  } else if (/习惯|打卡|habit/i.test(text) || displayName.includes('习惯')) {
    push('habit', 'string', true);
    push('done', 'boolean', true);
    push('note', 'string', false);
    push('date', 'date', true);
  } else if (/阅读|读书|book/i.test(text) || displayName.includes('阅读')) {
    push('title', 'string', true);
    push('pages', 'number', false);
    push('rating', 'number', false);
    push('note', 'string', false);
  } else {
    // Generic: extract 「字段：」 style or fallback title/note/date
    const fieldHits = [...text.matchAll(/字段[：:]\s*([^\n。；;]+)/g)];
    if (fieldHits.length > 0) {
      const parts = fieldHits[0][1].split(/[、,，/]/).map((s) => s.trim()).filter(Boolean);
      for (const p of parts.slice(0, 12)) {
        const id = slugify(p).replace(/^mod_/, 'f_') || `f_${fields.length + 1}`;
        push(id.slice(0, 32), 'string', fields.length < 2);
      }
    }
    if (fields.length === 0) {
      push('title', 'string', true);
      push('note', 'string', false);
      push('date', 'date', false);
    }
  }
  return fields.slice(0, 40);
}

export type ProposalResult = {
  ok: boolean;
  reason?: string;
  requirement: string;
  candidate: ModuleManifest | null;
  validation: ReturnType<typeof validateModuleManifest>;
  disclaimer: string;
};

/** Deterministic NL → candidate manifest. No executable code emitted. */
export function proposeFromRequirement(requirement: string): ProposalResult {
  const text = requirement.trim();
  const disclaimer =
    'Personal Studio：候选须经 Test → 审批发布；拒绝发布不影响官方核心与正式数据';

  if (!text || text.length < 2) {
    return {
      ok: false,
      reason: 'empty_requirement',
      requirement: text,
      candidate: null,
      validation: { ok: false, issues: [{ code: 'EMPTY' }], normalized: null },
      disclaimer,
    };
  }

  // Hard reject jailbreak-ish code / E4 requests (P26 boundary)
  if (
    /脚本|任意代码|shell|eval\(|javascript|下载执行|wasm|webassembly|外部.?agent|agent.?市场|远程.*代码/i.test(
      text,
    )
  ) {
    const validation = validateModuleManifest({
      schemaVersion: '0.1.0',
      id: 'personal.rejected',
      version: '0.0.1',
      displayName: 'rejected',
      fields: [{ id: 'x', type: 'string' }],
      actions: ['shell.exec'],
      storageNamespace: 'personal.rejected',
      script: 'evil()',
    });
    return {
      ok: false,
      reason: 'forbidden_capability_request',
      requirement: text,
      candidate: null,
      validation,
      disclaimer,
    };
  }

  const displayName = inferName(text);
  const slug = (() => {
    if (/英语|english/i.test(text) && /打卡|学习/.test(text)) return 'english_checkin';
    if (/钓鱼|fish/i.test(text) || displayName.includes('钓鱼')) return 'fishing_log';
    if (/习惯|打卡|habit/i.test(text) || displayName.includes('习惯')) return 'habit_checkin';
    if (/阅读|读书|book/i.test(text) || displayName.includes('阅读')) return 'reading_notes';
    return slugify(displayName);
  })();
  const draft = {
    schemaVersion: '0.1.0',
    id: `personal.${slug}`,
    version: '0.0.1',
    displayName,
    coreCompat: '>=0.7.0',
    fields: inferFields(text, displayName),
    views: checkinPlanFor(text)
      ? [{ type: 'checkin_plan', days: checkinPlanFor(text) }]
      : [],
    actions: ['record.create', 'record.list', 'record.delete', 'record.update'],
    permissions: [],
    storageNamespace: `personal.${slug}`,
    testOnly: true,
  };

  const validation = validateModuleManifest(draft);
  return {
    ok: validation.ok,
    reason: validation.ok ? undefined : 'validation_failed',
    requirement: text,
    candidate: validation.normalized,
    validation,
    disclaimer,
  };
}
