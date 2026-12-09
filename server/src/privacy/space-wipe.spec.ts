import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import {
  DELETE_CONFIRM_PHRASE,
  wipeSpaceData,
  wipeSpaceKey,
} from './space-wipe';

describe('space-wipe (P28)', () => {
  const lifeRel = 'data/life/store.json';
  const lifeFile = join(process.cwd(), lifeRel);

  beforeEach(() => {
    mkdirSync(join(process.cwd(), 'data', 'life'), { recursive: true });
    writeFileSync(
      lifeFile,
      JSON.stringify({
        'space-a': { todos: [{ id: '1' }], schedules: [] },
        'space-b': { todos: [], schedules: [] },
      }),
      'utf8',
    );
  });

  it('removes only the target space key', () => {
    expect(wipeSpaceKey(lifeRel, 'space-a')).toBe(true);
    const db = JSON.parse(readFileSync(lifeFile, 'utf8')) as Record<
      string,
      unknown
    >;
    expect(db['space-a']).toBeUndefined();
    expect(db['space-b']).toBeDefined();
  });

  it('wipeSpaceData reports touched stores', () => {
    const result = wipeSpaceData('space-b');
    expect(result.storesTouched).toContain(lifeRel);
    expect(DELETE_CONFIRM_PHRASE).toBe('DELETE_MY_SPACE');
  });
});
