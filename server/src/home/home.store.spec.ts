import {
  __resetForTests,
  addShopping,
  getProfile,
  listShopping,
  updateShopping,
} from './home.store';

describe('home.store', () => {
  beforeEach(() => __resetForTests());

  it('defaults to single_local household', () => {
    const profile = getProfile('home-1');
    expect(profile.sharingMode).toBe('single_local');
    expect(profile.members[0].role).toBe('self');
  });

  it('persists shopping list CRUD', () => {
    const item = addShopping('home-1', '牛奶', '2');
    expect(listShopping('home-1')).toHaveLength(1);
    updateShopping('home-1', item.id, { done: true });
    expect(listShopping('home-1')[0].done).toBe(true);
  });
});
