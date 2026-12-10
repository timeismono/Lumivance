import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { AgentRun, PreauthGrant } from './agent.types';
import { PREAUTH_ALLOWLIST_DEFAULT } from './agent.types';

type Bucket = {
  grants: PreauthGrant[];
  runs: AgentRun[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'agent');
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
  if (!db[spaceId]) db[spaceId] = { grants: [], runs: [] };
  return db[spaceId];
}

export function createGrant(input: {
  spaceId: string;
  userId: string;
  allowedCapabilities?: string[];
  maxSteps?: number;
  maxWrites?: number;
  ttlMs?: number;
}) {
  const db = ensureDb();
  const now = Date.now();
  const allowed = (input.allowedCapabilities?.length
    ? input.allowedCapabilities
    : [...PREAUTH_ALLOWLIST_DEFAULT]
  ).filter((id) => !['shell.exec', 'sql.execute', 'net.fetch_arbitrary'].includes(id));

  // Never allow high-risk publish/finance/health in default preauth path unless explicitly listed —
  // still blocked at execute for risk=high.
  const row: PreauthGrant = {
    id: randomUUID(),
    spaceId: input.spaceId,
    userId: input.userId,
    allowedCapabilities: allowed,
    maxSteps: Math.min(Math.max(input.maxSteps ?? 5, 1), 20),
    maxWrites: Math.min(Math.max(input.maxWrites ?? 1, 0), 5),
    expiresAt: new Date(now + (input.ttlMs ?? 30 * 60 * 1000)).toISOString(),
    revokedAt: null,
    createdAt: new Date(now).toISOString(),
  };
  bucket(db, input.spaceId).grants.unshift(row);
  save(db);
  return row;
}

export function listGrants(spaceId: string, userId: string) {
  return bucket(ensureDb(), spaceId).grants.filter((g) => g.userId === userId);
}

export function getGrant(spaceId: string, grantId: string) {
  return (
    bucket(ensureDb(), spaceId).grants.find((g) => g.id === grantId) ?? null
  );
}

export function revokeGrant(spaceId: string, userId: string, grantId: string) {
  const db = ensureDb();
  const list = bucket(db, spaceId).grants;
  const idx = list.findIndex((g) => g.id === grantId && g.userId === userId);
  if (idx < 0) return false;
  list[idx] = { ...list[idx], revokedAt: new Date().toISOString() };
  save(db);
  return true;
}

export function createRun(run: Omit<AgentRun, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: AgentRun = {
    ...run,
    id: run.id ?? randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  bucket(db, run.spaceId).runs.unshift(row);
  save(db);
  return row;
}

export function updateRun(spaceId: string, run: AgentRun) {
  const db = ensureDb();
  const list = bucket(db, spaceId).runs;
  const idx = list.findIndex((r) => r.id === run.id);
  if (idx < 0) return null;
  list[idx] = { ...run, updatedAt: new Date().toISOString() };
  save(db);
  return list[idx];
}

export function getRun(spaceId: string, runId: string) {
  return bucket(ensureDb(), spaceId).runs.find((r) => r.id === runId) ?? null;
}

export function listRuns(spaceId: string, userId: string) {
  return bucket(ensureDb(), spaceId)
    .runs.filter((r) => r.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function listAllRuns(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).runs].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
