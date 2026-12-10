import { randomUUID } from 'crypto';
import {
  CORE_NAV,
  PERSONAL_CONFIG_SCHEMA,
  type PersonalConfig,
  type ThemeColors,
} from './personal-config.types';

export function livingLightColors(): ThemeColors {
  return {
    background: '#e9ede8',
    primary: '#335e50',
    secondary: '#6caa92',
    card: '#f7f7f2',
    text: '#202925',
    border: '#c5d0c8',
    statusOk: '#3d8b6e',
    statusWarn: '#c9a227',
    statusDanger: '#c45c4a',
  };
}

export function officialPresetColors(id: string | null): ThemeColors {
  if (id === 'Deep Ocean') {
    return {
      background: '#0b1c28',
      primary: '#3d7ea6',
      secondary: '#1e4d6b',
      card: '#132836',
      text: '#e6f2f8',
      border: '#2a4a5c',
      statusOk: '#3d9b8a',
      statusWarn: '#d4a017',
      statusDanger: '#d46a5c',
    };
  }
  if (id === 'Aurora') {
    return {
      background: '#101820',
      primary: '#7ad4c8',
      secondary: '#9b7dff',
      card: '#17222c',
      text: '#eef8f6',
      border: '#2a3a48',
      statusOk: '#3d9b8a',
      statusWarn: '#d4a017',
      statusDanger: '#d46a5c',
    };
  }
  if (id === 'Golden Hour') {
    return {
      background: '#f6efe4',
      primary: '#b87a3d',
      secondary: '#d6b881',
      card: '#fff8ef',
      text: '#3a2a1a',
      border: '#e2d3bc',
      statusOk: '#5a8f4a',
      statusWarn: '#c9a227',
      statusDanger: '#c45c4a',
    };
  }
  if (id === 'Obsidian') {
    return {
      background: '#0e0f12',
      primary: '#9aa3ad',
      secondary: '#5c6570',
      card: '#181a1f',
      text: '#e8eaed',
      border: '#2a2e35',
      statusOk: '#4caf8a',
      statusWarn: '#c9a227',
      statusDanger: '#e57373',
    };
  }
  if (id === 'Minimal') {
    return {
      background: '#f5f5f5',
      primary: '#222222',
      secondary: '#666666',
      card: '#ffffff',
      text: '#111111',
      border: '#dddddd',
      statusOk: '#2e7d32',
      statusWarn: '#ed6c02',
      statusDanger: '#c62828',
    };
  }
  return livingLightColors();
}

export function defaultConfig(spaceId: string): PersonalConfig {
  return {
    schemaVersion: PERSONAL_CONFIG_SCHEMA,
    profileId: randomUUID(),
    ownerScope: 'account_space',
    spaceId,
    themeMode: 'system',
    themePresetId: 'Living Light',
    colors: officialPresetColors('Living Light'),
    material: {
      glassOpacity: 0.72,
      blurStrength: 18,
      shadow: 12,
      radius: 18,
      gradientStrength: 0.35,
      cardElevation: 2,
    },
    typography: {
      fontScale: 1,
      weightBoost: 0,
      lineHeight: 1.35,
      density: 'comfortable',
      cardGap: 12,
    },
    orb: {
      preset: 'Living Light',
      primary: '#6caa92',
      secondary: '#75c2d3',
      bandCount: 4,
      breath: 0.45,
      speed: 0.4,
      energyStyle: 'soft',
      aurora: 0.3,
      quality: 'medium',
      sizeScale: 1,
    },
    motion: {
      reduceMotion: false,
      lowPowerVisuals: false,
      speed: 1,
      haptic: false,
      pageTransition: 'fade',
    },
    layouts: [
      {
        page: 'today',
        components: [
          { id: 'orb', type: 'LumiOrb', size: 'm' },
          { id: 'greet', type: 'DateGreeting', size: 'wide' },
          { id: 'todos', type: 'TodayTodos', size: 'wide' },
          { id: 'sched', type: 'ScheduleTimeline', size: 'wide' },
          { id: 'suggest', type: 'LifeSuggestions', size: 'm' },
        ],
      },
      {
        page: 'life',
        components: [{ id: 'grid', type: 'LifeModuleGrid', size: 'wide' }],
      },
    ],
    navigation: {
      order: [...CORE_NAV],
      labels: {},
      icons: {},
      hidden: [],
      defaultPage: 'today',
      style: 'gooey',
    },
    modulePreferences: {
      hidden: [],
      order: [],
      favorites: [],
      pinned: [],
      categories: {},
      cardSize: {},
    },
    aiPreferences: {
      detailLevel: 'normal',
      language: 'zh-CN',
      style: 'warm',
      preferCards: true,
      memoryEnabledPref: null,
      contextScope: 'standard',
      autonomy: 'approve_each',
      weightsEffective: false,
    },
    interaction: {
      orbTap: 'assistant',
      defaultAssistantMode: 'text',
      homePrimaryAction: 'open_assistant',
      quickPrompts: ['今天有什么安排？', '帮我整理待办'],
      favoriteModules: [],
    },
    accessibility: {
      highContrast: false,
      largeText: false,
      reduceMotion: false,
      minTouchTarget: true,
    },
    version: 1,
    updatedAt: new Date().toISOString(),
    status: 'applied',
  };
}
