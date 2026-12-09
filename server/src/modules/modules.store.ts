import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { ModuleManifest } from './module-schema.validate';

export type InstalledModule = {
  spaceId: string;
  manifest: ModuleManifest;
  status: 'active' | 'disabled' | 'test';
  installedAt: string;
  updatedAt: string;
};

export type ModuleRecord = {
  id: string;
  spaceId: string;
  moduleId: string;
  namespace: string;
  values: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

type Bucket = {
  modules: InstalledModule[];
  records: ModuleRecord[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'modules');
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
  if (!db[spaceId]) db[spaceId] = { modules: [], records: [] };
  return db[spaceId];
}

export function listModules(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).modules];
}

export function getModule(spaceId: string, moduleId: string) {
  return listModules(spaceId).find((m) => m.manifest.id === moduleId) ?? null;
}

export function installModule(
  spaceId: string,
  manifest: ModuleManifest,
  status: InstalledModule['status'] = 'active',
) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const now = new Date().toISOString();
  const existing = b.modules.findIndex((m) => m.manifest.id === manifest.id);
  const row: InstalledModule = {
    spaceId,
    manifest,
    status: manifest.testOnly ? 'test' : status,
    installedAt:
      existing >= 0 ? b.modules[existing].installedAt : now,
    updatedAt: now,
  };
  if (existing >= 0) b.modules[existing] = row;
  else b.modules.unshift(row);
  save(db);
  return row;
}

export function setModuleStatus(
  spaceId: string,
  moduleId: string,
  status: InstalledModule['status'],
) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const idx = b.modules.findIndex((m) => m.manifest.id === moduleId);
  if (idx < 0) return null;
  b.modules[idx] = {
    ...b.modules[idx],
    status,
    updatedAt: new Date().toISOString(),
  };
  save(db);
  return b.modules[idx];
}

/** Uninstall removes the module artifact but keeps records by default. */
export function uninstallModule(
  spaceId: string,
  moduleId: string,
  opts?: { deleteData?: boolean },
) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const before = b.modules.length;
  const mod = b.modules.find((m) => m.manifest.id === moduleId);
  if (!mod) return false;
  b.modules = b.modules.filter((m) => m.manifest.id !== moduleId);
  if (opts?.deleteData) {
    b.records = b.records.filter((r) => r.moduleId !== moduleId);
  }
  if (b.modules.length === before) return false;
  save(db);
  return true;
}

export function listRecords(spaceId: string, moduleId: string) {
  return bucket(ensureDb(), spaceId)
    .records.filter((r) => r.moduleId === moduleId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createRecord(input: {
  spaceId: string;
  moduleId: string;
  namespace: string;
  values: Record<string, unknown>;
}) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: ModuleRecord = {
    id: randomUUID(),
    spaceId: input.spaceId,
    moduleId: input.moduleId,
    namespace: input.namespace,
    values: input.values,
    createdAt: now,
    updatedAt: now,
  };
  bucket(db, input.spaceId).records.unshift(row);
  save(db);
  return row;
}

export function deleteRecord(spaceId: string, moduleId: string, recordId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const before = b.records.length;
  b.records = b.records.filter(
    (r) => !(r.moduleId === moduleId && r.id === recordId),
  );
  if (b.records.length === before) return false;
  save(db);
  return true;
}

export function counts(spaceId: string) {
  const b = bucket(ensureDb(), spaceId);
  return { modules: b.modules.length, records: b.records.length };
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
