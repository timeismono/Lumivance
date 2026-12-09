import { Injectable } from '@nestjs/common';
import * as lifeStore from '../life/life.store';
import * as memoryStore from '../memory/memory.store';
import * as modulesStore from '../modules/modules.store';
import * as personalStore from '../personal/personal.store';
import * as sensitiveStore from '../sensitive/sensitive.store';

@Injectable()
export class ExportService {
  buildPreview(userId: string, spaceId: string) {
    const life = lifeStore.counts(spaceId);
    const sensitive = sensitiveStore.counts(spaceId);
    const personal = personalStore.counts(spaceId);
    const memory = memoryStore.counts(spaceId);
    const modules = modulesStore.counts(spaceId);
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
        memories: memory.active,
        memoriesRevoked: memory.revoked,
        modules: modules.modules,
        moduleRecords: modules.records,
      },
      notes: [
        'Preview counts only — no raw finance/health/diary/memory bodies',
        'Album counts are metadata only; private binaries not uploaded by default',
        'Memory defaults disabled until user enables (PD-05)',
      ],
    };
  }
}
