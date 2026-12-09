import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type ThemeMode = 'system' | 'light' | 'dark';
export type Density = 'comfortable' | 'compact';

export type ExperiencePrefs = {
  spaceId: string;
  themeMode: ThemeMode;
  density: Density;
  /** Ordered nav ids; omitted entries append in default order. */
  navOrder: string[];
  /** Hidden nav ids — never includes nav.me */
  hiddenNav: string[];
  homeSections: string[];
  updatedAt: string;
};

const DEFAULT_NAV = [
  'nav.today',
  'nav.life',
  'nav.assistant',
  'nav.memory',
  'nav.me',
];

const DEFAULT_HOME = ['greeting', 'suggestions', 'todos', 'schedules'];

const DATA_DIR = join(process.cwd(), 'data', 'experience');
const DB_FILE = join(DATA_DIR, 'store.json');

type Db = Record<string, ExperiencePrefs>;

function ensureDb(): Db {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) {
    writeFileSync(DB_FILE, '{}', 'utf8');
    return {};
  }
  return JSON.parse(readFileSync(DB_FILE, 'utf8')) as Db;
}

function save(db: Db) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function defaults(spaceId: string): ExperiencePrefs {
  return {
    spaceId,
    themeMode: 'system',
    density: 'comfortable',
    navOrder: [...DEFAULT_NAV],
    hiddenNav: [],
    homeSections: [...DEFAULT_HOME],
    updatedAt: new Date().toISOString(),
  };
}

function normalize(spaceId: string, prefs: Partial<ExperiencePrefs>): ExperiencePrefs {
  const base = defaults(spaceId);
  const themeMode =
    prefs.themeMode === 'light' || prefs.themeMode === 'dark'
      ? prefs.themeMode
      : 'system';
  const density = prefs.density === 'compact' ? 'compact' : 'comfortable';

  let navOrder = Array.isArray(prefs.navOrder) ? prefs.navOrder.filter(Boolean) : base.navOrder;
  for (const id of DEFAULT_NAV) {
    if (!navOrder.includes(id)) navOrder.push(id);
  }
  navOrder = navOrder.filter((id, i) => navOrder.indexOf(id) === i);

  let hiddenNav = Array.isArray(prefs.hiddenNav)
    ? prefs.hiddenNav.filter((id) => id !== 'nav.me')
    : [];
  hiddenNav = hiddenNav.filter((id, i) => hiddenNav.indexOf(id) === i);

  let homeSections = Array.isArray(prefs.homeSections)
    ? prefs.homeSections.filter(Boolean)
    : base.homeSections;
  if (homeSections.length === 0) homeSections = [...DEFAULT_HOME];

  return {
    spaceId,
    themeMode,
    density,
    navOrder,
    hiddenNav,
    homeSections,
    updatedAt: new Date().toISOString(),
  };
}

export function getPrefs(spaceId: string) {
  const db = ensureDb();
  return db[spaceId] ?? defaults(spaceId);
}

export function setPrefs(spaceId: string, patch: Partial<ExperiencePrefs>) {
  const db = ensureDb();
  const merged = normalize(spaceId, { ...getPrefs(spaceId), ...patch, spaceId });
  db[spaceId] = merged;
  save(db);
  return merged;
}

export function resetPrefs(spaceId: string) {
  const db = ensureDb();
  const next = defaults(spaceId);
  db[spaceId] = next;
  save(db);
  return next;
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}

export { DEFAULT_NAV, DEFAULT_HOME };
