import { Injectable, NotFoundException } from '@nestjs/common';
import * as store from './home.store';

@Injectable()
export class HomeService {
  profile(spaceId: string) {
    return store.getProfile(spaceId);
  }

  updateProfile(spaceId: string, displayName?: string) {
    return store.updateProfile(spaceId, { displayName });
  }

  listShopping(spaceId: string) {
    return { items: store.listShopping(spaceId) };
  }

  addShopping(spaceId: string, title: string, qty?: string | null) {
    return store.addShopping(spaceId, title, qty);
  }

  updateShopping(
    spaceId: string,
    id: string,
    patch: Partial<{ title: string; qty: string | null; done: boolean }>,
  ) {
    const row = store.updateShopping(spaceId, id, patch);
    if (!row) throw new NotFoundException({ code: 'SHOPPING_NOT_FOUND' });
    return row;
  }

  deleteShopping(spaceId: string, id: string) {
    if (!store.deleteShopping(spaceId, id)) {
      throw new NotFoundException({ code: 'SHOPPING_NOT_FOUND' });
    }
    return { ok: true };
  }
}
