import {
  BadRequestException,
  Injectable,
} from '@nestjs/common';
import * as lifeStore from '../life/life.store';
import * as memoryStore from '../memory/memory.store';
import * as modulesStore from '../modules/modules.store';
import * as personalStore from '../personal/personal.store';
import * as sensitiveStore from '../sensitive/sensitive.store';
import {
  DELETE_CONFIRM_PHRASE,
  wipeSpaceData,
} from '../privacy/space-wipe';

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

  /**
   * Privacy-safe archive: todo/schedule titles allowed; sensitive domains
   * remain counts-only (P28).
   */
  buildArchive(userId: string, spaceId: string) {
    const preview = this.buildPreview(userId, spaceId);
    const todos = lifeStore.listTodos(spaceId).map((t) => ({
      id: t.id,
      title: t.title,
      done: t.done,
      dueDate: t.dueDate ?? null,
    }));
    const schedules = lifeStore.listSchedules(spaceId).map((s) => ({
      id: s.id,
      title: s.title,
      startAt: s.startAt,
      endAt: s.endAt ?? null,
    }));
    return {
      ...preview,
      format: 'lumivance-export/0.2',
      mode: 'redacted_archive',
      payload: {
        todos,
        schedules,
        sensitive: {
          expensesCount: preview.entities.expenses,
          healthMetricsCount: preview.entities.healthMetrics,
          bodiesIncluded: false,
        },
        personal: {
          diariesCount: preview.entities.diaries,
          albumItemsCount: preview.entities.albumItems,
          interestsCount: preview.entities.interests,
          bodiesIncluded: false,
        },
        memory: {
          activeCount: preview.entities.memories,
          revokedCount: preview.entities.memoriesRevoked,
          bodiesIncluded: false,
        },
        modules: {
          modulesCount: preview.entities.modules,
          recordsCount: preview.entities.moduleRecords,
        },
      },
      notes: [
        ...preview.notes,
        'Archive excludes finance amounts, health values, diary/memory bodies',
      ],
    };
  }

  wipeSpace(userId: string, spaceId: string, confirm: string | undefined) {
    if (confirm !== DELETE_CONFIRM_PHRASE) {
      throw new BadRequestException({
        code: 'CONFIRM_REQUIRED',
        expect: DELETE_CONFIRM_PHRASE,
      });
    }
    const result = wipeSpaceData(spaceId);
    return {
      ok: true,
      userId,
      ...result,
      sessionNote: 'Caller should logout after wipe; local device data is separate',
    };
  }
}
