import {
  __resetForTests,
  addAlbumMeta,
  addInterest,
  createDiary,
  listAlbum,
  listDiaries,
  listInterests,
} from './personal.store';

describe('personal.store', () => {
  beforeEach(() => __resetForTests());

  it('stores diary, album metadata, and interests', () => {
    createDiary({ spaceId: 'p1', title: '今日', body: '天气不错' });
    expect(listDiaries('p1')).toHaveLength(1);

    const album = addAlbumMeta({
      spaceId: 'p1',
      localUriHint: 'content://local/photo-1',
      caption: '公园',
    });
    expect(album.uploadEnabled).toBe(false);
    expect(listAlbum('p1')).toHaveLength(1);

    addInterest('p1', '钓鱼');
    addInterest('p1', '钓鱼');
    expect(listInterests('p1')).toHaveLength(1);
  });
});
