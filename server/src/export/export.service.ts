import { Injectable } from '@nestjs/common';
import * as lifeStore from '../life/life.store';
import * as sensitiveStore from '../sensitive/sensitive.store';

@Injectable()
export class ExportService {
  buildPreview(userId: string, spaceId: string) {
    const life = lifeStore.counts(spaceId);
    const sensitive = sensitiveStore.counts(spaceId);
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
        memories: 0,
        modules: 0,
      },
      notes: [
        'Preview counts only — no raw finance/health field values',
        'Sync remains opt-in; sensitive domains default local-only',
      ],
    };
  }
}
