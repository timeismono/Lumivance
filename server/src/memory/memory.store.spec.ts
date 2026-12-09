import {
  __resetForTests,
  contextSnippets,
  createMemory,
  getSettings,
  revokeMemory,
  searchMemories,
  setEnabled,
} from './memory.store';

describe('memory.store', () => {
  beforeEach(() => __resetForTests());

  it('defaults to disabled and blocks writes', () => {
    expect(getSettings('m1').enabled).toBe(false);
    expect(() =>
      createMemory({ spaceId: 'm1', content: '喜欢绿茶' }),
    ).toThrow(/memory_disabled/);
  });

  it('searches active memories and excludes revoked from context', () => {
    setEnabled('m1', true);
    const a = createMemory({
      spaceId: 'm1',
      content: '喜欢绿茶',
      purpose: 'preference',
    });
    createMemory({
      spaceId: 'm1',
      content: '周末常去公园',
      purpose: 'habit',
    });
    expect(searchMemories('m1', '绿茶')).toHaveLength(1);
    revokeMemory('m1', a.id);
    expect(searchMemories('m1', '绿茶')).toHaveLength(0);
    expect(contextSnippets('m1').some((x) => x.id === a.id)).toBe(false);
  });
});
