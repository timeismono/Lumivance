import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { ModuleManifest } from './module-schema.validate';

export type RecordEnv = 'test' | 'prod';

export type InstalledModule = {
  spaceId: string;
  manifest: ModuleManifest;
  status: 'active' | 'disabled' | 'test';
  installedAt: string;
  updatedAt: string;
  publishedAt?: string | null;
  publishedVersion?: string | null;
  previousManifest?: ModuleManifest | null;
};

export type ModuleRecord = {
  id: string;
  spaceId: string;
  moduleId: string;
  namespace: string;
  env: RecordEnv;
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
  opts?: { snapshotPrevious?: boolean },
) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const now = new Date().toISOString();
  const existing = b.modules.findIndex((m) => m.manifest.id === manifest.id);
  const resolvedStatus: InstalledModule['status'] = manifest.testOnly
    ? 'test'
    : status;
  const prev =
    existing >= 0 && opts?.snapshotPrevious
      ? structuredClone(b.modules[existing].manifest)
      : existing >= 0
        ? b.modules[existing].previousManifest ?? null
        : null;
  const row: InstalledModule = {
    spaceId,
    manifest,
    status: resolvedStatus,
    installedAt: existing >= 0 ? b.modules[existing].installedAt : now,
    updatedAt: now,
    publishedAt: existing >= 0 ? b.modules[existing].publishedAt ?? null : null,
    publishedVersion:
      existing >= 0 ? b.modules[existing].publishedVersion ?? null : null,
    previousManifest: prev,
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

/** Promote test module to production. Keeps test records isolated. */
export function publishModule(spaceId: string, moduleId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const idx = b.modules.findIndex((m) => m.manifest.id === moduleId);
  if (idx < 0) return null;
  const cur = b.modules[idx];
  if (cur.status !== 'test' && !cur.manifest.testOnly) {
    // already prod — allow re-publish of updated testOnly false
  }
  const publishedManifest: ModuleManifest = {
    ...cur.manifest,
    testOnly: false,
  };
  const now = new Date().toISOString();
  // Snapshot pre-publish state for rollback (usually the test manifest).
  const previous = structuredClone(cur.manifest);
  b.modules[idx] = {
    ...cur,
    manifest: publishedManifest,
    status: 'active',
    publishedAt: now,
    publishedVersion: publishedManifest.version,
    previousManifest: previous,
    updatedAt: now,
  };
  save(db);
  return b.modules[idx];
}

/** Rollback to previousManifest, or disable if none. Prod records remain. */
export function rollbackModule(spaceId: string, moduleId: string) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const idx = b.modules.findIndex((m) => m.manifest.id === moduleId);
  if (idx < 0) return null;
  const cur = b.modules[idx];
  const now = new Date().toISOString();
  if (cur.previousManifest) {
    const prev = cur.previousManifest;
    b.modules[idx] = {
      ...cur,
      manifest: prev,
      status: prev.testOnly ? 'test' : 'active',
      previousManifest: structuredClone(cur.manifest),
      publishedAt: prev.testOnly ? null : cur.publishedAt,
      publishedVersion: prev.testOnly ? null : prev.version,
      updatedAt: now,
    };
  } else {
    b.modules[idx] = {
      ...cur,
      status: 'disabled',
      updatedAt: now,
    };
  }
  save(db);
  return b.modules[idx];
}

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

export function listRecords(
  spaceId: string,
  moduleId: string,
  env?: RecordEnv,
) {
  return bucket(ensureDb(), spaceId)
    .records.filter((r) => {
      if (r.moduleId !== moduleId) return false;
      if (!env) return true;
      // legacy records without env treated as prod
      const recordEnv = r.env ?? 'prod';
      return recordEnv === env;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function createRecord(input: {
  spaceId: string;
  moduleId: string;
  namespace: string;
  env: RecordEnv;
  values: Record<string, unknown>;
}) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: ModuleRecord = {
    id: randomUUID(),
    spaceId: input.spaceId,
    moduleId: input.moduleId,
    namespace: input.namespace,
    env: input.env,
    values: input.values,
    createdAt: now,
    updatedAt: now,
  };
  bucket(db, input.spaceId).records.unshift(row);
  save(db);
  return row;
}

export function updateRecord(
  spaceId: string,
  moduleId: string,
  recordId: string,
  values: Record<string, unknown>,
) {
  const db = ensureDb();
  const b = bucket(db, spaceId);
  const idx = b.records.findIndex(
    (r) => r.moduleId === moduleId && r.id === recordId,
  );
  if (idx < 0) return null;
  b.records[idx] = {
    ...b.records[idx],
    values: { ...b.records[idx].values, ...values },
    updatedAt: new Date().toISOString(),
  };
  save(db);
  return b.records[idx];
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
  return {
    modules: b.modules.length,
    records: b.records.length,
    prodRecords: b.records.filter((r) => (r.env ?? 'prod') === 'prod').length,
    testRecords: b.records.filter((r) => r.env === 'test').length,
  };
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
