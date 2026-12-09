import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { ModuleManifest } from '../modules/module-schema.validate';

export type StudioCandidate = {
  id: string;
  spaceId: string;
  requirement: string;
  manifest: ModuleManifest;
  status:
    | 'proposed'
    | 'installed_test'
    | 'published'
    | 'rejected'
    | 'discarded'
    | 'rolled_back';
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
};

type Bucket = { candidates: StudioCandidate[] };
type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'studio');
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
  if (!db[spaceId]) db[spaceId] = { candidates: [] };
  return db[spaceId];
}

export function listCandidates(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).candidates].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function getCandidate(spaceId: string, id: string) {
  return listCandidates(spaceId).find((c) => c.id === id) ?? null;
}

export function saveCandidate(input: {
  spaceId: string;
  requirement: string;
  manifest: ModuleManifest;
}) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: StudioCandidate = {
    id: randomUUID(),
    spaceId: input.spaceId,
    requirement: input.requirement,
    manifest: { ...input.manifest, testOnly: true },
    status: 'proposed',
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
  };
  bucket(db, input.spaceId).candidates.unshift(row);
  save(db);
  return row;
}

export function setCandidateStatus(
  spaceId: string,
  id: string,
  status: StudioCandidate['status'],
) {
  const db = ensureDb();
  const list = bucket(db, spaceId).candidates;
  const idx = list.findIndex((c) => c.id === id);
  if (idx < 0) return null;
  const now = new Date().toISOString();
  list[idx] = {
    ...list[idx],
    status,
    updatedAt: now,
    publishedAt: status === 'published' ? now : list[idx].publishedAt ?? null,
  };
  save(db);
  return list[idx];
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
