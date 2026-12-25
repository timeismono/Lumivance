import {
  __resetForTests,
  addAlbumMeta,
  addInterest,
  createDiary,
  deleteDiary,
  updateDiary,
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

  it('updates and deletes diaries only inside their own space', () => {
    const row = createDiary({ spaceId: 'p1', title: '旧题', body: '旧文' });
    // Cross-space update/delete must not touch p1 data.
    expect(updateDiary('p2', row.id, { title: 'x', body: 'y' })).toBeNull();
    expect(deleteDiary('p2', row.id)).toBe(false);
    expect(listDiaries('p1')[0].title).toBe('旧题');

    const updated = updateDiary('p1', row.id, { title: '新题', body: '新文' });
    expect(updated?.title).toBe('新题');
    expect(updated?.body).toBe('新文');
    expect(updated?.createdAt).toBe(row.createdAt);
    expect(listDiaries('p1')).toHaveLength(1);

    expect(deleteDiary('p1', row.id)).toBe(true);
    expect(deleteDiary('p1', row.id)).toBe(false);
    expect(listDiaries('p1')).toHaveLength(0);
  });
});
