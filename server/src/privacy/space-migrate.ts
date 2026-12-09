/**
 * Copy space-scoped JSON store buckets with conflict policies.
 * Never copies Keystore / tokens / credentials.
 */
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { SPACE_STORE_RELATIVE_PATHS } from './space-wipe';

export type ConflictPolicy =
  | 'keep_both'
  | 'skip'
  | 'keep_target'
  | 'replace_target';

export type MigrateCategory =
  | 'life'
  | 'personal'
  | 'sensitive'
  | 'memory'
  | 'modules'
  | 'home'
  | 'experience'
  | 'agent'
  | 'studio';

const CATEGORY_TO_PATH: Record<MigrateCategory, string> = {
  life: 'data/life/store.json',
  personal: 'data/personal/store.json',
  sensitive: 'data/sensitive/store.json',
  memory: 'data/memory/store.json',
  modules: 'data/modules/store.json',
  home: 'data/home/store.json',
  experience: 'data/experience/store.json',
  agent: 'data/agent/store.json',
  studio: 'data/studio/store.json',
};

export const MIGRATABLE_CATEGORIES = Object.keys(CATEGORY_TO_PATH) as MigrateCategory[];

export const DEFAULT_SELECTED: MigrateCategory[] = [
  'life',
  'personal',
  'home',
  'experience',
];

export const DEFAULT_UNSELECTED: MigrateCategory[] = [
  'sensitive',
  'memory',
  'modules',
  'agent',
  'studio',
];

function loadDb(relativePath: string): Record<string, unknown> {
  const file = join(process.cwd(), relativePath);
  if (!existsSync(file)) return {};
  return JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
}

function saveDb(relativePath: string, db: Record<string, unknown>) {
  const file = join(process.cwd(), relativePath);
  const dir = join(file, '..');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(db, null, 2), 'utf8');
}

function deepClone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function countBucket(bucket: unknown): number {
  if (!bucket || typeof bucket !== 'object') return 0;
  const o = bucket as Record<string, unknown>;
  let n = 0;
  for (const v of Object.values(o)) {
    if (Array.isArray(v)) n += v.length;
    else if (v && typeof v === 'object') n += 1;
  }
  return n;
}

export function scanSpace(spaceId: string) {
  const categories: Record<
    string,
    { path: string; itemEstimate: number; present: boolean }
  > = {};
  for (const [cat, path] of Object.entries(CATEGORY_TO_PATH)) {
    const db = loadDb(path);
    const bucket = db[spaceId];
    const present = bucket != null;
    categories[cat] = {
      path,
      present,
      itemEstimate: present ? countBucket(bucket) : 0,
    };
  }
  return {
    spaceId,
    categories,
    notes: [
      'chat sessions are in-memory and not migratable in I03',
      'credentials / tokens / Keystore are never copied',
      'sensitive and memory default unselected',
    ],
    nonMigratable: ['chat_memory_sessions', 'auth_credentials', 'device_keystore'],
  };
}

function remapIds(
  value: unknown,
  idMap: Map<string, string>,
  targetSpaceId: string,
): unknown {
  if (Array.isArray(value)) {
    return value.map((x) => remapIds(x, idMap, targetSpaceId));
  }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) {
      if (k === 'spaceId') {
        out[k] = targetSpaceId;
        continue;
      }
      if (k === 'id' && typeof v === 'string') {
        if (!idMap.has(v)) idMap.set(v, randomUUID());
        out[k] = idMap.get(v);
        continue;
      }
      out[k] = remapIds(v, idMap, targetSpaceId);
    }
    return out;
  }
  return value;
}

function mergeArrays(
  source: unknown[],
  target: unknown[],
  policy: ConflictPolicy,
  idMap: Map<string, string>,
  targetSpaceId: string,
): { items: unknown[]; conflicts: number; copied: number; skipped: number } {
  const targetById = new Map<string, unknown>();
  for (const item of target) {
    if (item && typeof item === 'object' && 'id' in (item as object)) {
      targetById.set(String((item as { id: string }).id), item);
    }
  }
  let conflicts = 0;
  let copied = 0;
  let skipped = 0;
  const result = [...target];

  for (const raw of source) {
    const cloned = remapIds(deepClone(raw), idMap, targetSpaceId) as Record<
      string,
      unknown
    >;
    // Conflict heuristic: same title+type if both have title (not same id — ids remapped)
    const title = typeof cloned.title === 'string' ? cloned.title.trim() : null;
    const content =
      typeof cloned.content === 'string' ? cloned.content.trim().slice(0, 80) : null;
    const conflictKey = title || content;
    let hasConflict = false;
    if (conflictKey) {
      hasConflict = target.some((t) => {
        if (!t || typeof t !== 'object') return false;
        const o = t as Record<string, unknown>;
        if (title && typeof o.title === 'string' && o.title.trim() === title) {
          return true;
        }
        if (
          content &&
          typeof o.content === 'string' &&
          o.content.trim().slice(0, 80) === content
        ) {
          return true;
        }
        return false;
      });
    }
    if (hasConflict) {
      conflicts += 1;
      if (policy === 'skip' || policy === 'keep_target') {
        skipped += 1;
        continue;
      }
      if (policy === 'replace_target' && title) {
        const idx = result.findIndex(
          (t) =>
            t &&
            typeof t === 'object' &&
            typeof (t as { title?: string }).title === 'string' &&
            (t as { title: string }).title.trim() === title,
        );
        if (idx >= 0) result[idx] = cloned;
        else result.push(cloned);
        copied += 1;
        continue;
      }
      // keep_both
    }
    result.push(cloned);
    copied += 1;
  }
  void targetById;
  return { items: result, conflicts, copied, skipped };
}

function mergeBuckets(
  sourceBucket: Record<string, unknown>,
  targetBucket: Record<string, unknown>,
  policy: ConflictPolicy,
  targetSpaceId: string,
) {
  const idMap = new Map<string, string>();
  const out: Record<string, unknown> = { ...deepClone(targetBucket) };
  let conflicts = 0;
  let copied = 0;
  let skipped = 0;

  for (const [key, srcVal] of Object.entries(sourceBucket)) {
    if (Array.isArray(srcVal)) {
      const targetArr = Array.isArray(out[key]) ? (out[key] as unknown[]) : [];
      const merged = mergeArrays(srcVal, targetArr, policy, idMap, targetSpaceId);
      out[key] = merged.items;
      conflicts += merged.conflicts;
      copied += merged.copied;
      skipped += merged.skipped;
    } else if (srcVal && typeof srcVal === 'object') {
      // settings-like object
      if (policy === 'keep_target' && out[key] != null) {
        skipped += 1;
        conflicts += 1;
      } else if (policy === 'skip' && out[key] != null) {
        skipped += 1;
        conflicts += 1;
      } else {
        out[key] = remapIds(deepClone(srcVal), idMap, targetSpaceId);
        copied += 1;
        if (out[key] != null && targetBucket[key] != null) conflicts += 1;
      }
    } else {
      out[key] = srcVal;
      copied += 1;
    }
  }
  return { bucket: out, conflicts, copied, skipped };
}

export function previewConflicts(
  sourceSpaceId: string,
  targetSpaceId: string,
  categories: MigrateCategory[],
) {
  const detail: Record<string, { sourceItems: number; targetItems: number }> = {};
  for (const cat of categories) {
    const path = CATEGORY_TO_PATH[cat];
    const db = loadDb(path);
    detail[cat] = {
      sourceItems: countBucket(db[sourceSpaceId]),
      targetItems: countBucket(db[targetSpaceId]),
    };
  }
  return detail;
}

export function executeSpaceCopy(input: {
  sourceSpaceId: string;
  targetSpaceId: string;
  categories: MigrateCategory[];
  conflictPolicy: ConflictPolicy;
}): {
  ok: true;
  perCategory: Record<
    string,
    { copied: number; skipped: number; conflicts: number }
  >;
  storesTouched: string[];
} {
  if (input.sourceSpaceId === input.targetSpaceId) {
    throw new Error('SOURCE_EQUALS_TARGET');
  }
  const perCategory: Record<
    string,
    { copied: number; skipped: number; conflicts: number }
  > = {};
  const storesTouched: string[] = [];

  for (const cat of input.categories) {
    const path = CATEGORY_TO_PATH[cat];
    if (!SPACE_STORE_RELATIVE_PATHS.includes(path as (typeof SPACE_STORE_RELATIVE_PATHS)[number])) {
      continue;
    }
    const db = loadDb(path);
    const source = db[input.sourceSpaceId];
    if (source == null) {
      perCategory[cat] = { copied: 0, skipped: 0, conflicts: 0 };
      continue;
    }
    const target =
      (db[input.targetSpaceId] as Record<string, unknown> | undefined) ?? {};
    const merged = mergeBuckets(
      source as Record<string, unknown>,
      target as Record<string, unknown>,
      input.conflictPolicy,
      input.targetSpaceId,
    );
    db[input.targetSpaceId] = merged.bucket;
    saveDb(path, db);
    storesTouched.push(path);
    perCategory[cat] = {
      copied: merged.copied,
      skipped: merged.skipped,
      conflicts: merged.conflicts,
    };
  }

  return { ok: true, perCategory, storesTouched };
}
