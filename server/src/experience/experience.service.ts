import { Injectable } from '@nestjs/common';
import * as store from './experience.store';

@Injectable()
export class ExperienceService {
  policy() {
    return {
      layer: 'Personal Experience (E1/E2)',
      syncDefault: false,
      protectedNav: ['nav.me'],
      canHideCoreExit: false,
      notes: [
        'Theme / density / nav order / home sections are user overlays',
        'Hiding a nav entry never deletes module data',
        'nav.me cannot be hidden — recovery & restore defaults live there',
      ],
    };
  }

  get(spaceId: string) {
    return store.getPrefs(spaceId);
  }

  update(
    spaceId: string,
    patch: Partial<{
      themeMode: store.ThemeMode;
      density: store.Density;
      navOrder: string[];
      hiddenNav: string[];
      homeSections: string[];
    }>,
  ) {
    return store.setPrefs(spaceId, patch);
  }

  reset(spaceId: string) {
    return store.resetPrefs(spaceId);
  }
}
