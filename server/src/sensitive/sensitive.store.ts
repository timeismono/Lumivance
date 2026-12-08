import { createHash, randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type Expense = {
  id: string;
  spaceId: string;
  amountCents: number;
  currency: string;
  category: string;
  note?: string | null;
  spentAt: string;
  createdAt: string;
  updatedAt: string;
  source: 'user' | 'ai_approved';
};

export type HealthMetric = {
  id: string;
  spaceId: string;
  kind: 'weight_kg' | 'steps' | 'sleep_hours' | 'note';
  value: number | null;
  note?: string | null;
  recordedAt: string;
  createdAt: string;
  updatedAt: string;
  source: 'user' | 'ai_approved';
};

type Bucket = {
  expenses: Expense[];
  health: HealthMetric[];
};

type Db = Record<string, Bucket>;

const DATA_DIR = join(process.cwd(), 'data', 'sensitive');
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
  if (!db[spaceId]) db[spaceId] = { expenses: [], health: [] };
  return db[spaceId];
}

export function redactSensitive(value: string) {
  return createHash('sha256').update(value).digest('hex').slice(0, 12);
}

export function listExpenses(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).expenses].sort((a, b) =>
    b.spentAt.localeCompare(a.spentAt),
  );
}

export function createExpense(input: {
  spaceId: string;
  amountCents: number;
  currency?: string;
  category: string;
  note?: string | null;
  spentAt?: string;
  source?: Expense['source'];
}) {
  if (!Number.isFinite(input.amountCents) || input.amountCents < 0) {
    throw new Error('invalid_amount');
  }
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: Expense = {
    id: randomUUID(),
    spaceId: input.spaceId,
    amountCents: Math.round(input.amountCents),
    currency: input.currency ?? 'CNY',
    category: input.category.trim().slice(0, 40),
    note: input.note?.slice(0, 200) ?? null,
    spentAt: input.spentAt ?? now,
    createdAt: now,
    updatedAt: now,
    source: input.source ?? 'user',
  };
  bucket(db, input.spaceId).expenses.unshift(row);
  save(db);
  return row;
}

export function deleteExpense(spaceId: string, id: string) {
  const db = ensureDb();
  const before = bucket(db, spaceId).expenses.length;
  db[spaceId].expenses = bucket(db, spaceId).expenses.filter((e) => e.id !== id);
  if (db[spaceId].expenses.length === before) return false;
  save(db);
  return true;
}

export function listHealth(spaceId: string) {
  return [...bucket(ensureDb(), spaceId).health].sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt),
  );
}

export function createHealthMetric(input: {
  spaceId: string;
  kind: HealthMetric['kind'];
  value?: number | null;
  note?: string | null;
  recordedAt?: string;
  source?: HealthMetric['source'];
}) {
  const allowed: HealthMetric['kind'][] = [
    'weight_kg',
    'steps',
    'sleep_hours',
    'note',
  ];
  if (!allowed.includes(input.kind)) throw new Error('invalid_kind');
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: HealthMetric = {
    id: randomUUID(),
    spaceId: input.spaceId,
    kind: input.kind,
    value: input.value ?? null,
    note: input.note?.slice(0, 200) ?? null,
    recordedAt: input.recordedAt ?? now,
    createdAt: now,
    updatedAt: now,
    source: input.source ?? 'user',
  };
  bucket(db, input.spaceId).health.unshift(row);
  save(db);
  return row;
}

export function deleteHealthMetric(spaceId: string, id: string) {
  const db = ensureDb();
  const before = bucket(db, spaceId).health.length;
  db[spaceId].health = bucket(db, spaceId).health.filter((h) => h.id !== id);
  if (db[spaceId].health.length === before) return false;
  save(db);
  return true;
}

export function counts(spaceId: string) {
  const b = bucket(ensureDb(), spaceId);
  return { expenses: b.expenses.length, healthMetrics: b.health.length };
}

export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
