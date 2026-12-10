import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { WorkflowDefinition, WorkflowRun } from './workflow.types';

type Bucket = {
  definitions: WorkflowDefinition[];
  runs: WorkflowRun[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'workflow');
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
  if (!db[spaceId]) db[spaceId] = { definitions: [], runs: [] };
  return db[spaceId];
}

export function saveDefinition(def: WorkflowDefinition) {
  const db = ensureDb();
  const list = bucket(db, def.spaceId).definitions;
  const idx = list.findIndex((d) => d.id === def.id);
  if (idx >= 0) list[idx] = def;
  else list.unshift(def);
  save(db);
  return def;
}

export function listDefinitions(spaceId: string, userId: string) {
  return bucket(ensureDb(), spaceId).definitions.filter((d) => d.userId === userId);
}

export function getDefinition(spaceId: string, id: string) {
  return (
    bucket(ensureDb(), spaceId).definitions.find((d) => d.id === id) ?? null
  );
}

export function saveRun(run: WorkflowRun) {
  const db = ensureDb();
  const list = bucket(db, run.spaceId).runs;
  const idx = list.findIndex((r) => r.id === run.id);
  if (idx >= 0) list[idx] = { ...run, updatedAt: new Date().toISOString() };
  else {
    list.unshift(run);
  }
  save(db);
  return list.find((r) => r.id === run.id)!;
}

export function getRun(spaceId: string, runId: string) {
  return bucket(ensureDb(), spaceId).runs.find((r) => r.id === runId) ?? null;
}

export function listRuns(spaceId: string, userId: string) {
  return bucket(ensureDb(), spaceId)
    .runs.filter((r) => r.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function newId() {
  return randomUUID();
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
