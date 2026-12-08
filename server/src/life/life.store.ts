import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type Todo = {
  id: string;
  spaceId: string;
  title: string;
  done: boolean;
  dueDate?: string | null;
  createdAt: string;
  updatedAt: string;
  source?: 'user' | 'ai_approved';
};

export type Schedule = {
  id: string;
  spaceId: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  note?: string | null;
  createdAt: string;
  updatedAt: string;
  source?: 'user' | 'ai_approved';
};

type SpaceBucket = {
  todos: Todo[];
  schedules: Schedule[];
};

type DbShape = Record<string, SpaceBucket>;

const DATA_DIR = join(process.cwd(), 'data', 'life');
const DB_FILE = join(DATA_DIR, 'store.json');

function emptyBucket(): SpaceBucket {
  return { todos: [], schedules: [] };
}

function ensureDb(): DbShape {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) {
    writeFileSync(DB_FILE, '{}', 'utf8');
    return {};
  }
  return JSON.parse(readFileSync(DB_FILE, 'utf8')) as DbShape;
}

function saveDb(db: DbShape) {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function bucket(db: DbShape, spaceId: string): SpaceBucket {
  if (!db[spaceId]) db[spaceId] = emptyBucket();
  return db[spaceId];
}

export function listTodos(spaceId: string) {
  const db = ensureDb();
  return [...bucket(db, spaceId).todos].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

export function createTodo(input: {
  spaceId: string;
  title: string;
  dueDate?: string | null;
  source?: Todo['source'];
}) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const todo: Todo = {
    id: randomUUID(),
    spaceId: input.spaceId,
    title: input.title.trim(),
    done: false,
    dueDate: input.dueDate ?? null,
    createdAt: now,
    updatedAt: now,
    source: input.source ?? 'user',
  };
  bucket(db, input.spaceId).todos.unshift(todo);
  saveDb(db);
  return todo;
}

export function updateTodo(
  spaceId: string,
  todoId: string,
  patch: Partial<Pick<Todo, 'title' | 'done' | 'dueDate'>>,
) {
  const db = ensureDb();
  const list = bucket(db, spaceId).todos;
  const idx = list.findIndex((t) => t.id === todoId);
  if (idx < 0) return null;
  const next = {
    ...list[idx],
    ...patch,
    title: patch.title?.trim() ?? list[idx].title,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = next;
  saveDb(db);
  return next;
}

export function deleteTodo(spaceId: string, todoId: string) {
  const db = ensureDb();
  const list = bucket(db, spaceId).todos;
  const before = list.length;
  db[spaceId].todos = list.filter((t) => t.id !== todoId);
  if (db[spaceId].todos.length === before) return false;
  saveDb(db);
  return true;
}

export function listSchedules(spaceId: string) {
  const db = ensureDb();
  return [...bucket(db, spaceId).schedules].sort((a, b) =>
    a.startAt.localeCompare(b.startAt),
  );
}

export function createSchedule(input: {
  spaceId: string;
  title: string;
  startAt: string;
  endAt?: string | null;
  note?: string | null;
  source?: Schedule['source'];
}) {
  const db = ensureDb();
  const now = new Date().toISOString();
  const row: Schedule = {
    id: randomUUID(),
    spaceId: input.spaceId,
    title: input.title.trim(),
    startAt: input.startAt,
    endAt: input.endAt ?? null,
    note: input.note ?? null,
    createdAt: now,
    updatedAt: now,
    source: input.source ?? 'user',
  };
  bucket(db, input.spaceId).schedules.unshift(row);
  saveDb(db);
  return row;
}

export function updateSchedule(
  spaceId: string,
  scheduleId: string,
  patch: Partial<Pick<Schedule, 'title' | 'startAt' | 'endAt' | 'note'>>,
) {
  const db = ensureDb();
  const list = bucket(db, spaceId).schedules;
  const idx = list.findIndex((s) => s.id === scheduleId);
  if (idx < 0) return null;
  const next = {
    ...list[idx],
    ...patch,
    title: patch.title?.trim() ?? list[idx].title,
    updatedAt: new Date().toISOString(),
  };
  list[idx] = next;
  saveDb(db);
  return next;
}

export function deleteSchedule(spaceId: string, scheduleId: string) {
  const db = ensureDb();
  const list = bucket(db, spaceId).schedules;
  const before = list.length;
  db[spaceId].schedules = list.filter((s) => s.id !== scheduleId);
  if (db[spaceId].schedules.length === before) return false;
  saveDb(db);
  return true;
}

function dayKey(iso: string) {
  return iso.slice(0, 10);
}

export function today(spaceId: string, now = new Date()) {
  const key = dayKey(now.toISOString());
  const todos = listTodos(spaceId).filter((t) => {
    if (!t.dueDate) return !t.done;
    return dayKey(t.dueDate) === key || (!t.done && dayKey(t.dueDate) <= key);
  });
  const schedules = listSchedules(spaceId).filter(
    (s) => dayKey(s.startAt) === key,
  );
  return {
    date: key,
    todos,
    schedules,
    counts: {
      todosOpen: todos.filter((t) => !t.done).length,
      schedules: schedules.length,
    },
  };
}

export function counts(spaceId: string) {
  return {
    todos: listTodos(spaceId).length,
    schedules: listSchedules(spaceId).length,
  };
}

/** Test helper: wipe all life data. */
export function __resetForTests() {
  if (existsSync(DB_FILE)) writeFileSync(DB_FILE, '{}', 'utf8');
}
