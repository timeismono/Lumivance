import { Injectable } from '@nestjs/common';
import * as lifeStore from '../life/life.store';

@Injectable()
export class ExportService {
  buildPreview(userId: string, spaceId: string) {
    const counts = lifeStore.counts(spaceId);
    return {
      format: 'lumivance-export/0.1',
      userId,
      spaceId,
      generatedAt: new Date().toISOString(),
      entities: {
        todos: counts.todos,
        schedules: counts.schedules,
        memories: 0,
        modules: 0,
      },
      notes: [
        'Preview counts from local life store (file-backed)',
        'Sync remains opt-in; default export is local-scope metadata',
      ],
    };
  }
}
