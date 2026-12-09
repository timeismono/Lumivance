import { Injectable } from '@nestjs/common';
import * as lifeStore from '../life/life.store';
import * as personalStore from '../personal/personal.store';
import * as sensitiveStore from '../sensitive/sensitive.store';

@Injectable()
export class ExportService {
  buildPreview(userId: string, spaceId: string) {
    const life = lifeStore.counts(spaceId);
    const sensitive = sensitiveStore.counts(spaceId);
    const personal = personalStore.counts(spaceId);
    return {
      format: 'lumivance-export/0.1',
      userId,
      spaceId,
      generatedAt: new Date().toISOString(),
      entities: {
        todos: life.todos,
        schedules: life.schedules,
        expenses: sensitive.expenses,
        healthMetrics: sensitive.healthMetrics,
        diaries: personal.diaries,
        albumItems: personal.albumItems,
        interests: personal.interests,
        memories: 0,
        modules: 0,
      },
      notes: [
        'Preview counts only — no raw finance/health/diary bodies',
        'Album counts are metadata only; private binaries not uploaded by default',
      ],
    };
  }
}
