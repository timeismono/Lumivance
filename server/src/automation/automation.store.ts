import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import type { AutomationDefinition, AutomationRun } from './automation.types';

type Bucket = {
  definitions: AutomationDefinition[];
  runs: AutomationRun[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'automation');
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

export function saveDef(def: AutomationDefinition) {
  const db = ensureDb();
  const list = bucket(db, def.spaceId).definitions;
  const idx = list.findIndex((d) => d.id === def.id);
  if (idx >= 0) list[idx] = def;
  else list.unshift(def);
  save(db);
  return def;
}

export function listDefs(spaceId: string, userId: string) {
  return bucket(ensureDb(), spaceId).definitions.filter(
    (d) => d.userId === userId && d.status !== 'deleted',
  );
}

export function getDef(spaceId: string, id: string) {
  return (
    bucket(ensureDb(), spaceId).definitions.find((d) => d.id === id) ?? null
  );
}

export function addRun(run: AutomationRun) {
  const db = ensureDb();
  bucket(db, run.spaceId).runs.unshift(run);
  save(db);
  return run;
}

export function listRuns(spaceId: string, userId: string) {
  return bucket(ensureDb(), spaceId)
    .runs.filter((r) => r.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function newId() {
  return randomUUID();
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
