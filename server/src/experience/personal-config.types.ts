export const PERSONAL_CONFIG_SCHEMA = '1.0.0' as const;

export type ThemeColors = {
  background: string;
  primary: string;
  secondary: string;
  card: string;
  text: string;
  border: string;
  statusOk: string;
  statusWarn: string;
  statusDanger: string;
};

export type ThemeMaterial = {
  glassOpacity: number; // 0.1–0.95
  blurStrength: number; // 0–40
  shadow: number; // 0–40
  radius: number; // 4–32
  gradientStrength: number; // 0–1
  cardElevation: number; // 0–8
};

export type TypographyPrefs = {
  fontScale: number; // 0.85–1.4
  weightBoost: number; // 0–2
  lineHeight: number; // 1.1–1.8
  density: 'comfortable' | 'compact';
  cardGap: number; // 4–24
};

export type OrbPrefs = {
  preset: string;
  primary: string;
  secondary: string;
  bandCount: number; // 1–8
  breath: number; // 0–1
  speed: number; // 0–1
  energyStyle: string;
  aurora: number; // 0–1
  quality: 'low' | 'medium' | 'high';
  sizeScale: number; // 0.5–1.5
};

export type MotionPrefs = {
  reduceMotion: boolean;
  lowPowerVisuals: boolean;
  speed: number; // 0.25–1.5
  haptic: boolean;
  pageTransition: 'fade' | 'slide' | 'none';
};

export type LayoutComponent = {
  id: string;
  type: string;
  size: 's' | 'm' | 'l' | 'wide';
  hidden?: boolean;
  pinned?: boolean;
  props?: Record<string, unknown>;
};

export type PageLayout = {
  page: 'today' | 'life' | 'assistant' | 'memory' | 'me';
  components: LayoutComponent[];
};

export type NavPrefs = {
  order: string[];
  labels: Record<string, string>;
  icons: Record<string, string>;
  hidden: string[];
  defaultPage: string;
  style: 'gooey' | 'minimal' | 'glass';
};

export type ModulePrefs = {
  hidden: string[];
  order: string[];
  favorites: string[];
  pinned: string[];
  categories: Record<string, string>;
  cardSize: Record<string, 's' | 'm' | 'l'>;
};

export type AiPrefs = {
  primaryModel?: string;
  backupModel?: string;
  detailLevel: 'brief' | 'normal' | 'detailed';
  language: string;
  style: string;
  preferCards: boolean;
  memoryEnabledPref: boolean | null;
  contextScope: 'minimal' | 'standard' | 'wide';
  autonomy: 'answer_only' | 'suggest' | 'approve_each' | 'limited_preauth';
  /** Weights only effective when router uses them — marked explicitly */
  weightsEffective: boolean;
  weights?: Record<string, number>;
};

export type InteractionPrefs = {
  orbTap: 'assistant' | 'voice' | 'agent' | 'none';
  defaultAssistantMode: 'text' | 'voice_opt_in';
  homePrimaryAction: string;
  quickPrompts: string[];
  favoriteModules: string[];
};

export type AccessibilityPrefs = {
  highContrast: boolean;
  largeText: boolean;
  reduceMotion: boolean;
  minTouchTarget: boolean;
};

export type PersonalConfig = {
  schemaVersion: typeof PERSONAL_CONFIG_SCHEMA;
  profileId: string;
  ownerScope: 'device' | 'guest_space' | 'account_space';
  spaceId: string;
  themeMode: 'system' | 'light' | 'dark';
  themePresetId: string | null;
  colors: ThemeColors;
  material: ThemeMaterial;
  typography: TypographyPrefs;
  orb: OrbPrefs;
  motion: MotionPrefs;
  layouts: PageLayout[];
  navigation: NavPrefs;
  modulePreferences: ModulePrefs;
  aiPreferences: AiPrefs;
  interaction: InteractionPrefs;
  accessibility: AccessibilityPrefs;
  version: number;
  updatedAt: string;
  status: 'applied' | 'draft';
};

export type ConfigSnapshot = {
  id: string;
  spaceId: string;
  name: string;
  kind: 'draft' | 'applied' | 'history' | 'snapshot';
  config: PersonalConfig;
  createdAt: string;
  note?: string;
};

export type ThemePack = {
  format: 'lumivance.theme.pack';
  formatVersion: '1.0.0';
  exportedAt: string;
  compatibleSchema: string;
  displayName: string;
  /** Safe subset only — no tokens/secrets/business data */
  payload: {
    themeMode: PersonalConfig['themeMode'];
    themePresetId: string | null;
    colors: ThemeColors;
    material: ThemeMaterial;
    typography: TypographyPrefs;
    orb: OrbPrefs;
    motion: MotionPrefs;
    layouts: PageLayout[];
    navigation: Pick<NavPrefs, 'order' | 'labels' | 'icons' | 'style' | 'defaultPage'>;
  };
};

/** Trusted layout component registry (U06-C). */
export const LAYOUT_COMPONENT_REGISTRY: Array<{
  type: string;
  title: string;
  pages: string[];
  available: boolean;
  note?: string;
}> = [
  { type: 'LumiOrb', title: 'Lumi Orb', pages: ['today', 'assistant'], available: true },
  { type: 'DateGreeting', title: '日期与问候', pages: ['today'], available: true },
  { type: 'TodayTodos', title: '今日待办', pages: ['today'], available: true },
  { type: 'ScheduleTimeline', title: '日程时间线', pages: ['today'], available: true },
  { type: 'LifeSuggestions', title: '生活建议', pages: ['today'], available: true },
  { type: 'RecentMemory', title: '近期记忆', pages: ['today', 'memory'], available: true },
  { type: 'AiQuickAsk', title: 'AI 快捷提问', pages: ['today', 'assistant'], available: true },
  { type: 'PersonalModuleEntry', title: '私人模块入口', pages: ['today', 'life'], available: true },
  { type: 'AgentStatus', title: 'Agent 状态', pages: ['today', 'assistant'], available: true },
  { type: 'StatsCard', title: '统计卡片', pages: ['today', 'me'], available: true },
  { type: 'AutomationShortcut', title: '自动化快捷入口', pages: ['today', 'me'], available: true },
  { type: 'ImageCard', title: '图片卡片', pages: ['memory', 'today'], available: false, note: '附件引用能力有限' },
  { type: 'TextCard', title: '文本卡片', pages: ['today', 'me'], available: true },
  { type: 'LifeModuleGrid', title: 'Life 模块网格', pages: ['life'], available: true },
];

export const OFFICIAL_THEME_PRESETS = [
  'Living Light',
  'Deep Ocean',
  'Aurora',
  'Golden Hour',
  'Obsidian',
  'Minimal',
] as const;

export const PROTECTED_NAV = ['nav.me'] as const;
export const CORE_NAV = [
  'nav.today',
  'nav.life',
  'nav.assistant',
  'nav.memory',
  'nav.me',
] as const;
