import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type HomeProfile = {
  spaceId: string;
  displayName: string;
  members: Array<{ id: string; name: string; role: 'self' | 'member' }>;
  sharingMode: 'single_local';
  updatedAt: string;
};

export type ShoppingItem = {
  id: string;
  spaceId: string;
  title: string;
  qty?: string | null;
  done: boolean;
  createdAt: string;
  updatedAt: string;
};

type Bucket = {
  profile: HomeProfile;
  shopping: ShoppingItem[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'home');
const DB_FILE = join(DATA_DIR, 'store.json');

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

function defaultProfile(spaceId: string): HomeProfile {
  return {
    spaceId,
    displayName: '我的居家',
    members: [{ id: 'self', name: '我', role: 'self' }],
    sharingMode: 'single_local',
    updatedAt: new Date().toISOString(),
  };
}

function bucket(db: Db, spaceId: string): Bucket {
  if (!db[spaceId]) {
    db[spaceId] = {
      profile: defaultProfile(spaceId),
      shopping: [],
    };
  }
  return db[spaceId];
}

export function getProfile(spaceId: string) {
  const db = ensureDb();
  return bucket(db, spaceId).profile;
}

export function updateProfile(
  spaceId: string,
  patch: Partial<Pick<HomeProfile, 'displayName'>>,
) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  b.profile = {
    ...b.profile,
    displayName: patch.displayName?.trim() || b.profile.displayName,
    sharingMode: 'single_local',
    updatedAt: new Date().toISOString(),
  };
  save(db);
  return b.profile;
}

export function listShopping(spaceId: string) {
  const db = ensureDb();
  return [...bucket(db, spaceId).shopping].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function addShopping(spaceId: string, title: string, qty?: string | null) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const item: ShoppingItem = {
    id: randomUUID(),
    spaceId,
    title: title.trim(),
    qty: qty ?? null,
    done: false,
    createdAt: now,
    updatedAt: now,
  };
  bucket(db, spaceId).shopping.unshift(item);
  save(db);
  return item;
}

export function updateShopping(
  spaceId: string,
  id: string,
  patch: Partial<Pick<ShoppingItem, 'title' | 'qty' | 'done'>>,
) {
  const db = ensureDb();
  const list = bucket(db, spaceId).shopping;
  const idx = list.findIndex((i) => i.id === id);
  if (idx < 0) return null;
  list[idx] = {
    ...list[idx],
    ...patch,
    title: patch.title?.trim() ?? list[idx].title,
    updatedAt: new Date().toISOString(),
  };
  save(db);
  return list[idx];
}

export function deleteShopping(spaceId: string, id: string) {
  const db = ensureDb();
  const before = bucket(db, spaceId).shopping.length;
  db[spaceId].shopping = bucket(db, spaceId).shopping.filter((i) => i.id !== id);
  if (db[spaceId].shopping.length === before) return false;
  save(db);
  return true;
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
