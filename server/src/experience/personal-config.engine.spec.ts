import {
  __resetForTests,
  applyOfficialPreset,
  applyPatch,
  cancelDraft,
  exportThemePack,
  getApplied,
  importThemePack,
  normalizeConfig,
  resetDefaults,
  saveDraft,
  applyDraft,
} from './personal-config.engine';
import { buildDesignerResult } from './personal-designer';

describe('PersonalConfigEngine', () => {
  beforeEach(() => __resetForTests());

  it('clamps unsafe ranges and rejects unreadable text=bg', () => {
    const n = normalizeConfig('s1', {
      colors: {
        background: '#ffffff',
        primary: '#000000',
        secondary: '#111111',
        card: '#eeeeee',
        text: '#ffffff',
        border: '#cccccc',
        statusOk: '#00ff00',
        statusWarn: '#ffff00',
        statusDanger: '#ff0000',
      },
      material: { glassOpacity: 9, blurStrength: 999, shadow: -1, radius: 1, gradientStrength: 2, cardElevation: 99 },
      typography: { fontScale: 9, weightBoost: 9, lineHeight: 9, density: 'comfortable', cardGap: 99 },
      orb: {
        preset: 'x',
        primary: 'nope',
        secondary: '#abcdef',
        bandCount: 99,
        breath: 9,
        speed: 9,
        energyStyle: 'soft',
        aurora: 9,
        quality: 'medium',
        sizeScale: 9,
      },
    } as any);
    expect(n.colors.text).not.toBe('#ffffff');
    expect(n.material.glassOpacity).toBeLessThanOrEqual(0.95);
    expect(n.typography.fontScale).toBeLessThanOrEqual(1.4);
    expect(n.orb.bandCount).toBeLessThanOrEqual(8);
    expect(n.orb.primary).toMatch(/^#/);
  });

  it('never hides nav.me', () => {
    const n = normalizeConfig('s1', {
      navigation: {
        order: ['nav.today', 'nav.me'],
        labels: {},
        icons: {},
        hidden: ['nav.me', 'nav.today'],
        defaultPage: 'life',
        style: 'gooey',
      },
    } as any);
    expect(n.navigation.hidden).not.toContain('nav.me');
  });

  it('draft apply creates history and cancel restores', () => {
    saveDraft('s1', { themeMode: 'dark', themePresetId: 'Deep Ocean' });
    const applied = applyDraft('s1', 'ocean');
    expect(applied.themeMode).toBe('dark');
    expect(applied.version).toBeGreaterThan(1);
    saveDraft('s1', { themeMode: 'light' });
    const back = cancelDraft('s1');
    expect(back.themeMode).toBe('dark');
  });

  it('official presets and theme pack roundtrip without secrets', () => {
    applyOfficialPreset('s1', 'Aurora');
    const pack = exportThemePack('s1', 'My Aurora');
    expect(pack.format).toBe('lumivance.theme.pack');
    expect(JSON.stringify(pack)).not.toMatch(/token|apiKey|password/i);
    resetDefaults('s2');
    const preview = importThemePack('s2', pack, true);
    expect(preview.preview).toBe(true);
    const applied = importThemePack('s2', pack, false);
    expect(applied.config.themePresetId).toBe('Aurora');
  });

  it('rejects packs with executable-looking content', () => {
    const pack = exportThemePack('s1');
    (pack as any).payload.evil = 'javascript:alert(1)';
    expect(() => importThemePack('s1', pack, true)).toThrow(/forbidden/);
  });

  it('account spaces are isolated', () => {
    applyPatch('alice', { themePresetId: 'Obsidian', themeMode: 'dark' });
    applyPatch('bob', { themePresetId: 'Minimal', themeMode: 'light' });
    expect(getApplied('alice').themePresetId).toBe('Obsidian');
    expect(getApplied('bob').themePresetId).toBe('Minimal');
  });

  it('designer returns draft patch without applying', () => {
    const before = getApplied('s1');
    const r = buildDesignerResult('s1', '把整体界面换成深海蓝色');
    expect(r.preview.themePresetId).toBe('Deep Ocean');
    expect(getApplied('s1').themePresetId).toBe(before.themePresetId);
    expect(r.impact.restoreHint.length).toBeGreaterThan(5);
  });
});
