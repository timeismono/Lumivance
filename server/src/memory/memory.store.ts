import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type MemoryStatus = 'candidate' | 'confirmed' | 'revoked';
export type MemorySource = 'user' | 'model_candidate' | 'ai_approved';
export type MemorySensitivity = 'low' | 'medium' | 'high';

export type MemorySettings = {
  spaceId: string;
  enabled: boolean;
  updatedAt: string;
};

export type MemoryItem = {
  id: string;
  /** memoryId alias */
  spaceId: string;
  userId?: string;
  content: string;
  purpose: string;
  sensitivity: MemorySensitivity;
  status: MemoryStatus;
  source: MemorySource;
  /** Inferred preference vs user-stated fact */
  epistemic?: 'user_fact' | 'user_preference' | 'model_inference';
  allowForAi: boolean;
  createdAt: string;
  updatedAt: string;
  revokedAt?: string | null;
};

type Bucket = {
  settings: MemorySettings;
  items: MemoryItem[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'memory');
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

function defaultSettings(spaceId: string): MemorySettings {
  return {
    spaceId,
    enabled: false,
    updatedAt: new Date().toISOString(),
  };
}

function bucket(db: Db, spaceId: string): Bucket {
  if (!db[spaceId]) {
    db[spaceId] = { settings: defaultSettings(spaceId), items: [] };
  }
  return db[spaceId];
}

export function getSettings(spaceId: string) {
  return bucket(ensureDb(), spaceId).settings;
}

export function setEnabled(spaceId: string, enabled: boolean) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  b.settings = {
    spaceId,
    enabled,
    updatedAt: new Date().toISOString(),
  };
  save(db);
  return b.settings;
}

export function listMemories(
  spaceId: string,
  opts?: { includeRevoked?: boolean },
) {
  const items = bucket(ensureDb(), spaceId).items;
  const filtered = opts?.includeRevoked
    ? items
    : items.filter((m) => m.status !== 'revoked');
  return [...filtered].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createMemory(input: {
  spaceId: string;
  userId?: string;
  content: string;
  purpose?: string;
  sensitivity?: MemorySensitivity;
  source?: MemorySource;
  status?: MemoryStatus;
  epistemic?: MemoryItem['epistemic'];
  allowForAi?: boolean;
}) {
  const settings = getSettings(input.spaceId);
  if (!settings.enabled) {
    throw new Error('memory_disabled');
  }
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: MemoryItem = {
    id: randomUUID(),
    spaceId: input.spaceId,
    userId: input.userId,
    content: input.content.trim().slice(0, 2000),
    purpose: (input.purpose ?? 'general').trim().slice(0, 80),
    sensitivity: input.sensitivity ?? 'medium',
    status: input.status ?? 'confirmed',
    source: input.source ?? 'user',
    epistemic:
      input.epistemic ??
      (input.source === 'model_candidate' ? 'model_inference' : 'user_fact'),
    allowForAi: input.allowForAi !== false,
    createdAt: now,
    updatedAt: now,
    revokedAt: null,
  };
  bucket(db, input.spaceId).items.unshift(row);
  save(db);
  return row;
}

export function updateMemory(
  spaceId: string,
  id: string,
  patch: Partial<Pick<MemoryItem, 'content' | 'purpose' | 'sensitivity' | 'status'>>,
) {
  const db = ensureDb();
  const list = bucket(db, spaceId).items;
  const idx = list.findIndex((m) => m.id === id);
  if (idx < 0) return null;
  const cur = list[idx];
  if (cur.status === 'revoked') return null;
  list[idx] = {
    ...cur,
    content: patch.content?.trim().slice(0, 2000) ?? cur.content,
    purpose: patch.purpose?.trim().slice(0, 80) ?? cur.purpose,
    sensitivity: patch.sensitivity ?? cur.sensitivity,
    status: patch.status ?? cur.status,
    updatedAt: new Date().toISOString(),
  };
  save(db);
  return list[idx];
}

export function revokeMemory(spaceId: string, id: string) {
  const db = ensureDb();
  const list = bucket(db, spaceId).items;
  const idx = list.findIndex((m) => m.id === id);
  if (idx < 0) return null;
  const now = new Date().toISOString();
  list[idx] = {
    ...list[idx],
    status: 'revoked',
    revokedAt: now,
    updatedAt: now,
  };
  save(db);
  return list[idx];
}

/** Active memories only — revoked excluded from retrieval / model context. */
export function searchMemories(spaceId: string, query: string, limit = 20) {
  const q = query.trim().toLowerCase();
  const active = listMemories(spaceId, { includeRevoked: false }).filter(
    (m) => m.status === 'confirmed' || m.status === 'candidate',
  );
  if (!q) return active.slice(0, limit);
  return active
    .filter(
      (m) =>
        m.content.toLowerCase().includes(q) ||
        m.purpose.toLowerCase().includes(q),
    )
    .slice(0, limit);
}

export function contextSnippets(spaceId: string, limit = 5) {
  return searchMemories(spaceId, '', limit)
    .filter(
      (m) =>
        m.status === 'confirmed' &&
        (m.allowForAi !== false) &&
        m.epistemic !== 'model_inference',
    )
    .map((m) => ({
      id: m.id,
      purpose: m.purpose,
      content: m.content,
      sensitivity: m.sensitivity,
      epistemic: m.epistemic ?? 'user_fact',
      allowForAi: m.allowForAi !== false,
    }));
}

export function counts(spaceId: string) {
  const items = bucket(ensureDb(), spaceId).items;
  return {
    total: items.length,
    active: items.filter((m) => m.status !== 'revoked').length,
    revoked: items.filter((m) => m.status === 'revoked').length,
  };
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
