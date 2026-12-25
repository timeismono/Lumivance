import { Injectable, NotFoundException } from '@nestjs/common';
import * as store from './personal.store';

@Injectable()
export class PersonalService {
  policy() {
    return {
      diary: true,
      album: 'metadata_only',
      interests: true,
      defaultUploadPrivateAlbum: false,
      notes: [
        'Album stores local URI hints / captions only — no binary upload by default',
        'Private photo binaries stay on device until explicit opt-in (not in P18)',
      ],
    };
  }

  listDiaries(spaceId: string) {
    return { items: store.listDiaries(spaceId) };
  }

  createDiary(
    spaceId: string,
    body: { title: string; body: string; mood?: string | null },
  ) {
    return store.createDiary({ spaceId, ...body });
  }

  updateDiary(
    spaceId: string,
    id: string,
    body: { title: string; body: string; mood?: string | null },
  ) {
    const row = store.updateDiary(spaceId, id, body);
    if (!row) throw new NotFoundException({ code: 'DIARY_NOT_FOUND' });
    return row;
  }

  deleteDiary(spaceId: string, id: string) {
    if (!store.deleteDiary(spaceId, id)) {
      throw new NotFoundException({ code: 'DIARY_NOT_FOUND' });
    }
    return { ok: true };
  }

  listAlbum(spaceId: string) {
    return { items: store.listAlbum(spaceId), uploadDefault: false };
  }

  addAlbum(
    spaceId: string,
    body: { localUriHint: string; caption?: string | null },
  ) {
    return store.addAlbumMeta({ spaceId, ...body });
  }

  deleteAlbum(spaceId: string, id: string) {
    if (!store.deleteAlbum(spaceId, id)) {
      throw new NotFoundException({ code: 'ALBUM_NOT_FOUND' });
    }
    return { ok: true };
  }

  listInterests(spaceId: string) {
    return { items: store.listInterests(spaceId) };
  }

  addInterest(spaceId: string, name: string) {
    return store.addInterest(spaceId, name);
  }

  deleteInterest(spaceId: string, id: string) {
    if (!store.deleteInterest(spaceId, id)) {
      throw new NotFoundException({ code: 'INTEREST_NOT_FOUND' });
    }
    return { ok: true };
  }

  counts(spaceId: string) {
    return store.counts(spaceId);
  }
}
