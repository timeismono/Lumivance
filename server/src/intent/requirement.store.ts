import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import type { RequirementTask } from './intent.types';

/** File-backed requirement tasks, isolated by user+space. server/data backed up with DB. */
function file(): string {
  const dir = process.env.LUMIVANCE_DATA_DIR
    ? path.join(process.env.LUMIVANCE_DATA_DIR, 'intent')
    : path.join(process.cwd(), 'data', 'intent');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'requirements.json');
}
function load(): RequirementTask[] {
  try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return []; }
}
function save(tasks: RequirementTask[]) {
  const tmp = `${file()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(tasks, null, 2));
  fs.renameSync(tmp, file());
}
export function createTask(partial: Omit<RequirementTask, 'taskId' | 'version' | 'history' | 'createdAt' | 'updatedAt'>): RequirementTask {
  const now = new Date().toISOString();
  const task: RequirementTask = {
    ...partial, taskId: randomUUID(), version: 1,
    history: [{ at: now, event: 'created' }], createdAt: now, updatedAt: now,
  };
  const tasks = load(); tasks.push(task); save(tasks);
  return task;
}
export function updateTask(task: RequirementTask, event: string): RequirementTask {
  task.version += 1; task.updatedAt = new Date().toISOString();
  task.history.push({ at: task.updatedAt, event });
  const tasks = load();
  const i = tasks.findIndex((t) => t.taskId === task.taskId);
  if (i >= 0) tasks[i] = task; else tasks.push(task);
  save(tasks);
  return task;
}
export function activeTask(userId: string, spaceId: string, conversationId: string): RequirementTask | null {
  const tasks = load().filter(
    (t) => t.userId === userId && t.spaceId === spaceId && t.conversationId === conversationId
      && !['HANDOFF', 'CANCELLED', 'FAILED', 'CONFIRMED'].includes(t.state),
  );
  return tasks[tasks.length - 1] ?? null;
}
export function listTasks(userId: string, spaceId: string): RequirementTask[] {
  return load().filter((t) => t.userId === userId && t.spaceId === spaceId);
}
