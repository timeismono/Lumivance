import { officialPresetColors } from './personal-config.defaults';
import {
  diffConfig,
  getApplied,
  normalizeConfig,
} from './personal-config.engine';
import type { PersonalConfig } from './personal-config.types';

export type DesignerResult = {
  ok: boolean;
  generationSource: 'model' | 'template_fallback' | 'heuristic';
  patch: Partial<PersonalConfig>;
  preview: PersonalConfig;
  changes: Array<{ path: string; from: unknown; to: unknown }>;
  impact: {
    hidesEntries: string[];
    touchesAccessibility: boolean;
    needsExtraPermission: boolean;
    restoreHint: string;
  };
  modelPreview?: string;
  disclaimer: string;
};

function heuristicPatch(requirement: string, current: PersonalConfig): Partial<PersonalConfig> {
  const t = requirement;
  const patch: Partial<PersonalConfig> = {};

  if (/深海|深蓝|海洋|ocean/i.test(t)) {
    patch.themePresetId = 'Deep Ocean';
    patch.themeMode = 'dark';
    patch.colors = officialPresetColors('Deep Ocean');
    patch.orb = {
      ...current.orb,
      preset: 'Deep Ocean',
      primary: '#3d7ea6',
      secondary: '#75c2d3',
      aurora: 0.45,
    };
    patch.material = {
      ...current.material,
      glassOpacity: 0.55,
      blurStrength: 22,
    };
  }
  if (/简洁|极简|minimal|清爽/.test(t)) {
    const today = current.layouts.find((l) => l.page === 'today');
    if (today) {
      patch.layouts = current.layouts.map((l) =>
        l.page !== 'today'
          ? l
          : {
              ...l,
              components: l.components.map((c) =>
                c.type === 'LifeSuggestions' ? { ...c, hidden: true } : c,
              ),
            },
      );
    }
    patch.typography = { ...current.typography, density: 'compact', cardGap: 8 };
  }
  if (/日程|schedule|前面|置顶/.test(t)) {
    patch.layouts = current.layouts.map((l) => {
      if (l.page !== 'today') return l;
      const comps = [...l.components];
      const idx = comps.findIndex((c) => c.type === 'ScheduleTimeline');
      if (idx > 0) {
        const [item] = comps.splice(idx, 1);
        const insertAt = comps.findIndex((c) => c.type === 'DateGreeting') + 1;
        comps.splice(Math.max(1, insertAt), 0, item);
      }
      return { ...l, components: comps };
    });
  }
  if (/隐藏.*模块|hide.*module|不使用的模块/i.test(t)) {
    const extra: string[] = [];
    if (/家庭|family/i.test(t)) extra.push('family');
    if (/旅行|travel/i.test(t)) extra.push('travel');
    if (/财务|finance/i.test(t)) extra.push('finance');
    if (extra.length === 0 && /不使用/.test(t)) {
      // Only hide clearly optional official modules when user asks generically
      extra.push('travel');
    }
    patch.modulePreferences = {
      ...current.modulePreferences,
      hidden: Array.from(new Set([...current.modulePreferences.hidden, ...extra])).slice(
        0,
        20,
      ),
    };
  }
  if (/钓鱼|fishing/i.test(t) && /快捷|入口|首页|today/i.test(t)) {
    patch.layouts = current.layouts.map((l) => {
      if (l.page !== 'today') return l;
      if (l.components.some((c) => c.type === 'PersonalModuleEntry')) return l;
      return {
        ...l,
        components: [
          ...l.components,
          {
            id: 'mod-fishing',
            type: 'PersonalModuleEntry',
            size: 'm' as const,
            props: { moduleHint: 'fishing' },
          },
        ],
      };
    });
    patch.modulePreferences = {
      ...current.modulePreferences,
      pinned: Array.from(
        new Set([...current.modulePreferences.pinned, 'personal.fishing_log']),
      ),
      favorites: Array.from(
        new Set([...current.modulePreferences.favorites, 'personal.fishing_log']),
      ),
    };
  }
  if (/生命球|orb|减小|降低.*动画|动效/.test(t)) {
    patch.orb = {
      ...current.orb,
      sizeScale: Math.min(current.orb.sizeScale, 0.75),
      breath: Math.min(current.orb.breath, 0.25),
      speed: Math.min(current.orb.speed, 0.25),
      aurora: Math.min(current.orb.aurora, 0.15),
    };
    patch.motion = { ...current.motion, speed: 0.6 };
  }
  if (/大字|字号|阅读|无障碍|accessibility/.test(t)) {
    patch.typography = {
      ...current.typography,
      fontScale: Math.max(current.typography.fontScale, 1.25),
      lineHeight: 1.5,
      density: 'comfortable',
    };
    patch.accessibility = {
      ...current.accessibility,
      largeText: true,
      minTouchTarget: true,
    };
  }
  return patch;
}

function extractJson(text: string): Record<string, unknown> | null {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fence ? fence[1] : text;
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function designerSystemPrompt() {
  return `You are Lumivance Personal Designer. Return ONLY JSON patch for PersonalConfig fields:
{"themePresetId":string?,"themeMode":"light"|"dark"|"system"?,"colors":{...hex}?,"material":{glassOpacity,blurStrength,shadow,radius}?,"typography":{fontScale,density}?,"orb":{sizeScale,breath,speed,aurora}?,"layouts":[{"page":"today","components":[{"id","type","size","hidden"}]}]?,"modulePreferences":{"hidden":[],"pinned":[],"favorites":[]}?}
Rules: hex colors only #RRGGBB; no HTML/JS/CSS/code; cannot hide nav.me; keep Today reachable; clamp values.`;
}

export function buildDesignerResult(
  spaceId: string,
  requirement: string,
  opts?: {
    modelContent?: string;
    modelId?: string;
    usedModel?: boolean;
  },
): DesignerResult {
  const current = getApplied(spaceId);
  const disclaimer =
    'AI 仅生成预览补丁；须用户确认后 apply。禁止任意代码。安全页结构不可改。';

  let generationSource: DesignerResult['generationSource'] = 'heuristic';
  let patch: Partial<PersonalConfig> = heuristicPatch(requirement, current);
  let modelPreview: string | undefined;

  if (opts?.usedModel && opts.modelContent) {
    modelPreview = opts.modelContent.slice(0, 600);
    const parsed = extractJson(opts.modelContent);
    if (parsed) {
      generationSource = 'model';
      patch = { ...patch, ...(parsed as Partial<PersonalConfig>) };
    } else {
      generationSource = 'template_fallback';
    }
  }

  const preview = normalizeConfig(spaceId, {
    ...current,
    ...patch,
    status: 'draft',
  });
  const changes = diffConfig(current, preview);
  const hidesEntries = [
    ...preview.navigation.hidden.filter((h) => !current.navigation.hidden.includes(h)),
    ...preview.modulePreferences.hidden.filter(
      (h) => !current.modulePreferences.hidden.includes(h),
    ),
  ];

  return {
    ok: changes.length > 0 || generationSource === 'model',
    generationSource,
    patch,
    preview,
    changes,
    impact: {
      hidesEntries,
      touchesAccessibility:
        preview.accessibility.largeText !== current.accessibility.largeText ||
        preview.typography.fontScale !== current.typography.fontScale,
      needsExtraPermission: false,
      restoreHint: '使用历史版本或恢复官方默认即可回退，不影响业务数据。',
    },
    modelPreview,
    disclaimer,
  };
}
