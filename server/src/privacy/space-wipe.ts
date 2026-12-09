import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

/** File-backed space buckets under server/data — P28 sovereignty wipe. */
export const SPACE_STORE_RELATIVE_PATHS = [
  'data/life/store.json',
  'data/sensitive/store.json',
  'data/personal/store.json',
  'data/memory/store.json',
  'data/modules/store.json',
  'data/home/store.json',
  'data/experience/store.json',
  'data/agent/store.json',
  'data/studio/store.json',
] as const;

export function wipeSpaceKey(relativePath: string, spaceId: string): boolean {
  const file = join(process.cwd(), relativePath);
  if (!existsSync(file)) return false;
  const db = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  if (!(spaceId in db)) return false;
  delete db[spaceId];
  const dir = join(process.cwd(), relativePath, '..');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(db, null, 2), 'utf8');
  return true;
}

export function wipeSpaceData(spaceId: string) {
  const touched: string[] = [];
  for (const rel of SPACE_STORE_RELATIVE_PATHS) {
    if (wipeSpaceKey(rel, spaceId)) touched.push(rel);
  }
  return {
    spaceId,
    wipedAt: new Date().toISOString(),
    storesTouched: touched,
    storesChecked: SPACE_STORE_RELATIVE_PATHS.length,
  };
}

export const DELETE_CONFIRM_PHRASE = 'DELETE_MY_SPACE';
