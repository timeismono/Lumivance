import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type DiaryEntry = {
  id: string;
  spaceId: string;
  title: string;
  body: string;
  mood?: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Metadata only — no binary media stored or uploaded by default. */
export type AlbumItem = {
  id: string;
  spaceId: string;
  localUriHint: string;
  caption?: string | null;
  createdAt: string;
  updatedAt: string;
  uploadEnabled: false;
};

export type Interest = {
  id: string;
  spaceId: string;
  name: string;
  createdAt: string;
};

type Bucket = {
  diaries: DiaryEntry[];
  album: AlbumItem[];
  interests: Interest[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'personal');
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

function bucket(db: Db, spaceId: string): Bucket {
  if (!db[spaceId]) db[spaceId] = { diaries: [], album: [], interests: [] };
  return db[spaceId];
}

export function listDiaries(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).diaries].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function createDiary(input: {
  spaceId: string;
  title: string;
  body: string;
  mood?: string | null;
}) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: DiaryEntry = {
    id: randomUUID(),
    spaceId: input.spaceId,
    title: input.title.trim().slice(0, 120),
    body: input.body.trim().slice(0, 4000),
    mood: input.mood?.slice(0, 40) ?? null,
    createdAt: now,
    updatedAt: now,
  };
  bucket(db, input.spaceId).diaries.unshift(row);
  save(db);
  return row;
}

export function updateDiary(
  spaceId: string,
  id: string,
  input: { title: string; body: string; mood?: string | null },
) {
  const db = ensureDb();
  const row = bucket(db, spaceId).diaries.find((d) => d.id === id);
  if (!row) return null;
  row.title = input.title.trim().slice(0, 120);
  row.body = input.body.trim().slice(0, 4000);
  if (input.mood !== undefined) row.mood = input.mood?.slice(0, 40) ?? null;
  row.updatedAt = new Date().toISOString();
  save(db);
  return row;
}

export function deleteDiary(spaceId: string, id: string) {
  const db = ensureDb();
  const before = bucket(db, spaceId).diaries.length;
  db[spaceId].diaries = bucket(db, spaceId).diaries.filter((d) => d.id !== id);
  if (db[spaceId].diaries.length === before) return false;
  save(db);
  return true;
}

export function listAlbum(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).album].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export function addAlbumMeta(input: {
  spaceId: string;
  localUriHint: string;
  caption?: string | null;
}) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: AlbumItem = {
    id: randomUUID(),
    spaceId: input.spaceId,
    localUriHint: input.localUriHint.trim().slice(0, 300),
    caption: input.caption?.slice(0, 200) ?? null,
    createdAt: now,
    updatedAt: now,
    uploadEnabled: false,
  };
  bucket(db, input.spaceId).album.unshift(row);
  save(db);
  return row;
}

export function deleteAlbum(spaceId: string, id: string) {
  const db = ensureDb();
  const before = bucket(db, spaceId).album.length;
  db[spaceId].album = bucket(db, spaceId).album.filter((a) => a.id !== id);
  if (db[spaceId].album.length === before) return false;
  save(db);
  return true;
}

export function listInterests(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).interests].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

export function addInterest(spaceId: string, name: string) {
  const db = ensureDb();
  const trimmed = name.trim().slice(0, 40);
  const existing = bucket(db, spaceId).interests.find(
    (i) => i.name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (existing) return existing;
  const row: Interest = {
    id: randomUUID(),
    spaceId,
    name: trimmed,
    createdAt: new Date().toISOString(),
  };
  bucket(db, spaceId).interests.unshift(row);
  save(db);
  return row;
}

export function deleteInterest(spaceId: string, id: string) {
  const db = ensureDb();
  const before = bucket(db, spaceId).interests.length;
  db[spaceId].interests = bucket(db, spaceId).interests.filter((i) => i.id !== id);
  if (db[spaceId].interests.length === before) return false;
  save(db);
  return true;
}

export function counts(spaceId: string) {
  const b = bucket(ensureDb(), spaceId);
  return {
    diaries: b.diaries.length,
    albumItems: b.album.length,
    interests: b.interests.length,
  };
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
