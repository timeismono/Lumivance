import { createHash, randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { defaultConfig, officialPresetColors } from './personal-config.defaults';
import {
  CORE_NAV,
  LAYOUT_COMPONENT_REGISTRY,
  OFFICIAL_THEME_PRESETS,
  PERSONAL_CONFIG_SCHEMA,
  PROTECTED_NAV,
  type ConfigSnapshot,
  type PersonalConfig,
  type ThemePack,
} from './personal-config.types';

type Bucket = {
  applied: PersonalConfig;
  draft: PersonalConfig | null;
  history: ConfigSnapshot[];
  privateThemes: Array<{ id: string; name: string; config: PersonalConfig }>;
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'personal-config');
const DB_FILE = join(DATA_DIR, 'store.json');

const HEX = /^#[0-9a-fA-F]{6}$/;

function ensureDb(): Db {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) {
    writeFileSync(DB_FILE, '{}', 'utf8');
    return {};
  }
  try {
    return JSON.parse(readFileSync(DB_FILE, 'utf8')) as Db;
  } catch {
    writeFileSync(DB_FILE, '{}', 'utf8');
    return {};
  }
}

function save(db: Db) {
  writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function bucket(db: Db, spaceId: string): Bucket {
  if (!db[spaceId]) {
    db[spaceId] = {
      applied: defaultConfig(spaceId),
      draft: null,
      history: [],
      privateThemes: [],
    };
  }
  return db[spaceId];
}

function clamp(n: number, min: number, max: number) {
  if (typeof n !== 'number' || Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function safeColor(v: unknown, fallback: string) {
  return typeof v === 'string' && HEX.test(v) ? v : fallback;
}

/** Contrast-ish guard: reject identical text/background. */
function ensureReadable(colors: PersonalConfig['colors']) {
  if (colors.text.toLowerCase() === colors.background.toLowerCase()) {
    colors.text = colors.background === '#ffffff' ? '#111111' : '#eef8f6';
  }
  return colors;
}

export function normalizeConfig(
  spaceId: string,
  raw: Partial<PersonalConfig> | null | undefined,
): PersonalConfig {
  const base = defaultConfig(spaceId);
  if (!raw || typeof raw !== 'object') return base;

  const themePresetId =
    typeof raw.themePresetId === 'string' ? raw.themePresetId : base.themePresetId;
  const presetBase =
    themePresetId &&
    (OFFICIAL_THEME_PRESETS as readonly string[]).includes(themePresetId)
      ? officialPresetColors(themePresetId)
      : base.colors;

  const colors = ensureReadable({
    background: safeColor(raw.colors?.background, presetBase.background),
    primary: safeColor(raw.colors?.primary, presetBase.primary),
    secondary: safeColor(raw.colors?.secondary, presetBase.secondary),
    card: safeColor(raw.colors?.card, presetBase.card),
    text: safeColor(raw.colors?.text, presetBase.text),
    border: safeColor(raw.colors?.border, presetBase.border),
    statusOk: safeColor(raw.colors?.statusOk, presetBase.statusOk),
    statusWarn: safeColor(raw.colors?.statusWarn, presetBase.statusWarn),
    statusDanger: safeColor(raw.colors?.statusDanger, presetBase.statusDanger),
  });

  const material = {
    glassOpacity: clamp(Number(raw.material?.glassOpacity ?? base.material.glassOpacity), 0.1, 0.95),
    blurStrength: clamp(Number(raw.material?.blurStrength ?? base.material.blurStrength), 0, 40),
    shadow: clamp(Number(raw.material?.shadow ?? base.material.shadow), 0, 40),
    radius: clamp(Number(raw.material?.radius ?? base.material.radius), 4, 32),
    gradientStrength: clamp(
      Number(raw.material?.gradientStrength ?? base.material.gradientStrength),
      0,
      1,
    ),
    cardElevation: clamp(Number(raw.material?.cardElevation ?? base.material.cardElevation), 0, 8),
  };

  const typography = {
    fontScale: clamp(Number(raw.typography?.fontScale ?? base.typography.fontScale), 0.85, 1.4),
    weightBoost: clamp(Number(raw.typography?.weightBoost ?? base.typography.weightBoost), 0, 2),
    lineHeight: clamp(Number(raw.typography?.lineHeight ?? base.typography.lineHeight), 1.1, 1.8),
    density: raw.typography?.density === 'compact' ? 'compact' as const : 'comfortable' as const,
    cardGap: clamp(Number(raw.typography?.cardGap ?? base.typography.cardGap), 4, 24),
  };

  const orbQuality: PersonalConfig['orb']['quality'] =
    raw.orb?.quality === 'low' || raw.orb?.quality === 'high' ? raw.orb.quality : 'medium';
  const orb = {
    preset: String(raw.orb?.preset ?? base.orb.preset).slice(0, 40),
    primary: safeColor(raw.orb?.primary, base.orb.primary),
    secondary: safeColor(raw.orb?.secondary, base.orb.secondary),
    bandCount: clamp(Number(raw.orb?.bandCount ?? base.orb.bandCount), 1, 8),
    breath: clamp(Number(raw.orb?.breath ?? base.orb.breath), 0, 1),
    speed: clamp(Number(raw.orb?.speed ?? base.orb.speed), 0, 1),
    energyStyle: String(raw.orb?.energyStyle ?? base.orb.energyStyle).slice(0, 24),
    aurora: clamp(Number(raw.orb?.aurora ?? base.orb.aurora), 0, 1),
    quality: orbQuality,
    sizeScale: clamp(Number(raw.orb?.sizeScale ?? base.orb.sizeScale), 0.5, 1.5),
  };

  const pageTransition: PersonalConfig['motion']['pageTransition'] =
    raw.motion?.pageTransition === 'slide' || raw.motion?.pageTransition === 'none'
      ? raw.motion.pageTransition
      : 'fade';
  const motion = {
    reduceMotion: !!(raw.motion?.reduceMotion ?? raw.accessibility?.reduceMotion),
    lowPowerVisuals: !!raw.motion?.lowPowerVisuals,
    speed: clamp(Number(raw.motion?.speed ?? base.motion.speed), 0.25, 1.5),
    haptic: !!raw.motion?.haptic,
    pageTransition,
  };

  const allowedTypes = new Set(LAYOUT_COMPONENT_REGISTRY.map((c) => c.type));
  const layouts: PersonalConfig['layouts'] = Array.isArray(raw.layouts)
    ? raw.layouts
        .filter((l) => l && typeof l.page === 'string')
        .map((l) => ({
          page: l.page as PersonalConfig['layouts'][0]['page'],
          components: (Array.isArray(l.components) ? l.components : [])
            .filter((c) => c && allowedTypes.has(String(c.type)))
            .slice(0, 24)
            .map((c, i) => {
              const size: PersonalConfig['layouts'][0]['components'][0]['size'] =
                c.size === 's' || c.size === 'l' || c.size === 'wide' ? c.size : 'm';
              return {
                id: String(c.id || `c${i}`).slice(0, 40),
                type: String(c.type),
                size,
                hidden: !!c.hidden,
                pinned: !!c.pinned,
                props:
                  c.props && typeof c.props === 'object'
                    ? (c.props as Record<string, unknown>)
                    : {},
              };
            }),
        }))
    : base.layouts;

  let navOrder = Array.isArray(raw.navigation?.order)
    ? raw.navigation!.order.map(String)
    : [...CORE_NAV];
  for (const id of CORE_NAV) if (!navOrder.includes(id)) navOrder.push(id);
  navOrder = navOrder.filter((id, i) => navOrder.indexOf(id) === i);

  let hidden = Array.isArray(raw.navigation?.hidden)
    ? raw.navigation!.hidden.map(String)
    : [];
  hidden = hidden.filter((id) => !(PROTECTED_NAV as readonly string[]).includes(id));

  // Never allow hiding all recovery paths
  if (hidden.length >= CORE_NAV.length - 1) {
    hidden = hidden.filter((id) => id !== 'nav.today');
  }

  const defaultPage = String(raw.navigation?.defaultPage ?? 'today');
  const safeDefault = CORE_NAV.includes(defaultPage as (typeof CORE_NAV)[number])
    ? defaultPage
    : 'today';

  const next: PersonalConfig = {
    schemaVersion: PERSONAL_CONFIG_SCHEMA,
    profileId: typeof raw.profileId === 'string' ? raw.profileId : base.profileId,
    ownerScope:
      raw.ownerScope === 'device' || raw.ownerScope === 'guest_space'
        ? raw.ownerScope
        : 'account_space',
    spaceId,
    themeMode:
      raw.themeMode === 'light' || raw.themeMode === 'dark' ? raw.themeMode : 'system',
    themePresetId,
    colors,
    material,
    typography,
    orb,
    motion,
    layouts,
    navigation: {
      order: navOrder,
      labels:
        raw.navigation?.labels && typeof raw.navigation.labels === 'object'
          ? Object.fromEntries(
              Object.entries(raw.navigation.labels)
                .slice(0, 20)
                .map(([k, v]) => [k, String(v).slice(0, 24)]),
            )
          : {},
      icons:
        raw.navigation?.icons && typeof raw.navigation.icons === 'object'
          ? Object.fromEntries(
              Object.entries(raw.navigation.icons)
                .slice(0, 20)
                .map(([k, v]) => [k, String(v).slice(0, 32)]),
            )
          : {},
      hidden,
      defaultPage: safeDefault,
      style:
        raw.navigation?.style === 'minimal' || raw.navigation?.style === 'glass'
          ? raw.navigation.style
          : 'gooey',
    },
    modulePreferences: {
      hidden: Array.isArray(raw.modulePreferences?.hidden)
        ? raw.modulePreferences!.hidden.map(String).slice(0, 80)
        : [],
      order: Array.isArray(raw.modulePreferences?.order)
        ? raw.modulePreferences!.order.map(String).slice(0, 80)
        : [],
      favorites: Array.isArray(raw.modulePreferences?.favorites)
        ? raw.modulePreferences!.favorites.map(String).slice(0, 40)
        : [],
      pinned: Array.isArray(raw.modulePreferences?.pinned)
        ? raw.modulePreferences!.pinned.map(String).slice(0, 40)
        : [],
      categories:
        raw.modulePreferences?.categories &&
        typeof raw.modulePreferences.categories === 'object'
          ? Object.fromEntries(
              Object.entries(raw.modulePreferences.categories)
                .slice(0, 80)
                .map(([k, v]) => [k, String(v).slice(0, 40)]),
            )
          : {},
      cardSize:
        raw.modulePreferences?.cardSize &&
        typeof raw.modulePreferences.cardSize === 'object'
          ? Object.fromEntries(
              Object.entries(raw.modulePreferences.cardSize)
                .slice(0, 80)
                .map(([k, v]) => [
                  k,
                  v === 's' || v === 'l' ? v : 'm',
                ]),
            )
          : {},
    },
    aiPreferences: {
      primaryModel: raw.aiPreferences?.primaryModel
        ? String(raw.aiPreferences.primaryModel).slice(0, 80)
        : undefined,
      backupModel: raw.aiPreferences?.backupModel
        ? String(raw.aiPreferences.backupModel).slice(0, 80)
        : undefined,
      detailLevel:
        raw.aiPreferences?.detailLevel === 'brief' ||
        raw.aiPreferences?.detailLevel === 'detailed'
          ? raw.aiPreferences.detailLevel
          : 'normal',
      language: String(raw.aiPreferences?.language ?? 'zh-CN').slice(0, 16),
      style: String(raw.aiPreferences?.style ?? 'warm').slice(0, 40),
      preferCards: raw.aiPreferences?.preferCards !== false,
      memoryEnabledPref:
        typeof raw.aiPreferences?.memoryEnabledPref === 'boolean'
          ? raw.aiPreferences.memoryEnabledPref
          : null,
      contextScope:
        raw.aiPreferences?.contextScope === 'minimal' ||
        raw.aiPreferences?.contextScope === 'wide'
          ? raw.aiPreferences.contextScope
          : 'standard',
      autonomy:
        raw.aiPreferences?.autonomy === 'answer_only' ||
        raw.aiPreferences?.autonomy === 'suggest' ||
        raw.aiPreferences?.autonomy === 'limited_preauth'
          ? raw.aiPreferences.autonomy
          : 'approve_each',
      weightsEffective: false,
      weights: undefined,
    },
    interaction: {
      orbTap:
        raw.interaction?.orbTap === 'voice' ||
        raw.interaction?.orbTap === 'agent' ||
        raw.interaction?.orbTap === 'none'
          ? raw.interaction.orbTap
          : 'assistant',
      defaultAssistantMode:
        raw.interaction?.defaultAssistantMode === 'voice_opt_in'
          ? 'voice_opt_in'
          : 'text',
      homePrimaryAction: String(
        raw.interaction?.homePrimaryAction ?? 'open_assistant',
      ).slice(0, 40),
      quickPrompts: Array.isArray(raw.interaction?.quickPrompts)
        ? raw.interaction!.quickPrompts.map((s) => String(s).slice(0, 80)).slice(0, 8)
        : base.interaction.quickPrompts,
      favoriteModules: Array.isArray(raw.interaction?.favoriteModules)
        ? raw.interaction!.favoriteModules.map(String).slice(0, 12)
        : [],
    },
    accessibility: {
      highContrast: !!raw.accessibility?.highContrast,
      largeText: !!raw.accessibility?.largeText || typography.fontScale >= 1.2,
      reduceMotion: !!raw.accessibility?.reduceMotion || motion.reduceMotion,
      minTouchTarget: raw.accessibility?.minTouchTarget !== false,
    },
    version: clamp(Number(raw.version ?? base.version), 1, 1_000_000),
    updatedAt: new Date().toISOString(),
    status: raw.status === 'draft' ? 'draft' : 'applied',
  };

  // Platform safety: accessibility reduceMotion forces motion
  if (next.accessibility.reduceMotion) {
    next.motion.reduceMotion = true;
    next.motion.speed = Math.min(next.motion.speed, 0.5);
  }

  return next;
}

export function getApplied(spaceId: string) {
  const db = ensureDb();
  return normalizeConfig(spaceId, bucket(db, spaceId).applied);
}

export function getDraft(spaceId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  return b.draft ? normalizeConfig(spaceId, b.draft) : null;
}

export function saveDraft(spaceId: string, patch: Partial<PersonalConfig>) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const base = b.draft ?? b.applied;
  const next = normalizeConfig(spaceId, { ...base, ...patch, status: 'draft' });
  b.draft = next;
  save(db);
  return next;
}

export function cancelDraft(spaceId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  b.draft = null;
  save(db);
  return getApplied(spaceId);
}

export function applyDraft(spaceId: string, name?: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const draft = b.draft ?? b.applied;
  const applied = normalizeConfig(spaceId, {
    ...draft,
    status: 'applied',
    version: (b.applied.version || 1) + 1,
  });
  // history snapshot of previous applied
  b.history.unshift({
    id: randomUUID(),
    spaceId,
    name: name ?? `v${b.applied.version}`,
    kind: 'history',
    config: b.applied,
    createdAt: new Date().toISOString(),
  });
  b.history = b.history.slice(0, 30);
  b.applied = applied;
  b.draft = null;
  save(db);
  return applied;
}

export function applyPatch(spaceId: string, patch: Partial<PersonalConfig>, name?: string) {
  saveDraft(spaceId, patch);
  return applyDraft(spaceId, name);
}

export function resetDefaults(spaceId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  b.history.unshift({
    id: randomUUID(),
    spaceId,
    name: 'before-reset',
    kind: 'history',
    config: b.applied,
    createdAt: new Date().toISOString(),
  });
  b.applied = defaultConfig(spaceId);
  b.draft = null;
  save(db);
  return b.applied;
}

export function listHistory(spaceId: string) {
  return bucket(ensureDb(), spaceId).history.map((h) => ({
    id: h.id,
    name: h.name,
    kind: h.kind,
    createdAt: h.createdAt,
    version: h.config.version,
    themePresetId: h.config.themePresetId,
  }));
}

export function restoreHistory(spaceId: string, snapshotId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const snap = b.history.find((h) => h.id === snapshotId);
  if (!snap) return null;
  b.history.unshift({
    id: randomUUID(),
    spaceId,
    name: `before-restore-${snap.name}`,
    kind: 'history',
    config: b.applied,
    createdAt: new Date().toISOString(),
  });
  b.applied = normalizeConfig(spaceId, {
    ...snap.config,
    version: b.applied.version + 1,
    status: 'applied',
  });
  b.draft = null;
  save(db);
  return b.applied;
}

export function applyOfficialPreset(spaceId: string, presetId: string) {
  if (!(OFFICIAL_THEME_PRESETS as readonly string[]).includes(presetId)) {
    throw new Error('unknown_preset');
  }
  return applyPatch(
    spaceId,
    {
      themePresetId: presetId,
      colors: officialPresetColors(presetId),
      orb: {
        ...getApplied(spaceId).orb,
        preset: presetId,
        primary: officialPresetColors(presetId).secondary,
      },
    },
    `preset:${presetId}`,
  );
}

export function savePrivateTheme(spaceId: string, name: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const row = {
    id: randomUUID(),
    name: name.slice(0, 40),
    config: b.applied,
  };
  b.privateThemes.unshift(row);
  b.privateThemes = b.privateThemes.slice(0, 20);
  save(db);
  return row;
}

export function listPrivateThemes(spaceId: string) {
  return bucket(ensureDb(), spaceId).privateThemes.map((t) => ({
    id: t.id,
    name: t.name,
    themePresetId: t.config.themePresetId,
  }));
}

export function applyPrivateTheme(spaceId: string, themeId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const row = b.privateThemes.find((t) => t.id === themeId);
  if (!row) return null;
  return applyPatch(spaceId, row.config, `private:${row.name}`);
}

export function deletePrivateTheme(spaceId: string, themeId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const before = b.privateThemes.length;
  b.privateThemes = b.privateThemes.filter((t) => t.id !== themeId);
  save(db);
  return before !== b.privateThemes.length;
}

export function exportThemePack(spaceId: string, displayName?: string): ThemePack {
  const cfg = getApplied(spaceId);
  return {
    format: 'lumivance.theme.pack',
    formatVersion: '1.0.0',
    exportedAt: new Date().toISOString(),
    compatibleSchema: PERSONAL_CONFIG_SCHEMA,
    displayName: (displayName ?? cfg.themePresetId ?? 'My Theme').slice(0, 60),
    payload: {
      themeMode: cfg.themeMode,
      themePresetId: cfg.themePresetId,
      colors: cfg.colors,
      material: cfg.material,
      typography: cfg.typography,
      orb: cfg.orb,
      motion: cfg.motion,
      layouts: cfg.layouts,
      navigation: {
        order: cfg.navigation.order,
        labels: cfg.navigation.labels,
        icons: cfg.navigation.icons,
        style: cfg.navigation.style,
        defaultPage: cfg.navigation.defaultPage,
      },
    },
  };
}

export function importThemePack(spaceId: string, pack: ThemePack, previewOnly = true) {
  if (pack.format !== 'lumivance.theme.pack') {
    throw new Error('invalid_pack_format');
  }
  // Reject executable-looking fields
  const raw = JSON.stringify(pack);
  if (/script|eval\(|Function\(|javascript:|wasm/i.test(raw)) {
    throw new Error('forbidden_code_in_pack');
  }
  const forbiddenKeys = ['accessToken', 'refreshToken', 'apiKey', 'password', 'secret'];
  for (const k of forbiddenKeys) {
    if (raw.toLowerCase().includes(k.toLowerCase())) {
      throw new Error('forbidden_secret_in_pack');
    }
  }
  const patch: Partial<PersonalConfig> = {
    themeMode: pack.payload.themeMode,
    themePresetId: pack.payload.themePresetId,
    colors: pack.payload.colors,
    material: pack.payload.material,
    typography: pack.payload.typography,
    orb: pack.payload.orb,
    motion: pack.payload.motion,
    layouts: pack.payload.layouts,
    navigation: {
      ...getApplied(spaceId).navigation,
      ...pack.payload.navigation,
      hidden: getApplied(spaceId).navigation.hidden,
    },
  };
  const normalized = normalizeConfig(spaceId, { ...getApplied(spaceId), ...patch });
  if (previewOnly) {
    return { preview: true, config: { ...normalized, status: 'draft' as const } };
  }
  return { preview: false, config: applyPatch(spaceId, patch, `import:${pack.displayName}`) };
}

export function corruptRecover(spaceId: string) {
  // Force defaults if applied fails validation path
  return resetDefaults(spaceId);
}

export function diffConfig(a: PersonalConfig, b: PersonalConfig) {
  const changes: Array<{ path: string; from: unknown; to: unknown }> = [];
  const walk = (pa: unknown, pb: unknown, path: string) => {
    if (typeof pa === 'object' && pa && typeof pb === 'object' && pb && !Array.isArray(pa)) {
      const keys = new Set([...Object.keys(pa as object), ...Object.keys(pb as object)]);
      for (const k of keys) {
        walk(
          (pa as Record<string, unknown>)[k],
          (pb as Record<string, unknown>)[k],
          path ? `${path}.${k}` : k,
        );
      }
      return;
    }
    if (JSON.stringify(pa) !== JSON.stringify(pb)) {
      changes.push({ path, from: pa, to: pb });
    }
  };
  walk(a, b, '');
  return changes.slice(0, 200);
}

export function packHash(pack: ThemePack) {
  return createHash('sha256').update(JSON.stringify(pack.payload)).digest('hex');
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
