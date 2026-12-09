import {
  __resetForTests,
  getPrefs,
  resetPrefs,
  setPrefs,
} from './experience.store';

describe('experience.store', () => {
  beforeEach(() => __resetForTests());

  it('defaults to system theme and full nav', () => {
    const prefs = getPrefs('e1');
    expect(prefs.themeMode).toBe('system');
    expect(prefs.navOrder).toContain('nav.me');
    expect(prefs.hiddenNav).toEqual([]);
  });

  it('never allows hiding nav.me and can reset', () => {
    const updated = setPrefs('e1', {
      themeMode: 'dark',
      density: 'compact',
      hiddenNav: ['nav.memory', 'nav.me'],
      navOrder: ['nav.assistant', 'nav.today'],
    });
    expect(updated.themeMode).toBe('dark');
    expect(updated.hiddenNav).toEqual(['nav.memory']);
    expect(updated.navOrder[0]).toBe('nav.assistant');
    expect(updated.navOrder).toContain('nav.me');

    const reset = resetPrefs('e1');
    expect(reset.themeMode).toBe('system');
    expect(reset.hiddenNav).toEqual([]);
  });
});
