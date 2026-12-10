import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as store from './memory.store';

@Injectable()
export class MemoryService {
  policy() {
    return {
      defaultEnabled: false,
      vectorSearch: false,
      retrieval: 'structured_fulltext',
      notes: [
        'PD-05: memory writes require explicit enable',
        'Revoked memories are excluded from search and context snippets',
        'model_inference epistemic is not auto-injected into AI context',
        'allowForAi=false excludes item from retrieval',
        'Vector / embedding search deferred (pgvector optional; not required for U04)',
        'Conversation history ≠ permanent Personal Memory',
      ],
      layers: {
        conversationHistory: 'A',
        userRecords: 'B',
        personalMemory: 'C',
        retrievedContext: 'D',
        externalSources: 'E',
      },

    };
  }

  getSettings(spaceId: string) {
    return store.getSettings(spaceId);
  }

  setEnabled(spaceId: string, enabled: boolean) {
    return store.setEnabled(spaceId, enabled);
  }

  list(spaceId: string, includeRevoked = false) {
    return {
      enabled: store.getSettings(spaceId).enabled,
      items: store.listMemories(spaceId, { includeRevoked }),
    };
  }

  create(
    spaceId: string,
    body: {
      content: string;
      purpose?: string;
      sensitivity?: store.MemorySensitivity;
      status?: store.MemoryStatus;
    },
  ) {
    try {
      return store.createMemory({
        spaceId,
        ...body,
        source: 'user',
        status: body.status ?? 'confirmed',
      });
    } catch (e) {
      if (e instanceof Error && e.message === 'memory_disabled') {
        throw new ForbiddenException({
          code: 'MEMORY_DISABLED',
          message: 'Enable long-term memory before writing',
        });
      }
      throw e;
    }
  }

  update(
    spaceId: string,
    id: string,
    body: Partial<{
      content: string;
      purpose: string;
      sensitivity: store.MemorySensitivity;
      status: store.MemoryStatus;
    }>,
  ) {
    const row = store.updateMemory(spaceId, id, body);
    if (!row) throw new NotFoundException({ code: 'MEMORY_NOT_FOUND' });
    return row;
  }

  revoke(spaceId: string, id: string) {
    const row = store.revokeMemory(spaceId, id);
    if (!row) throw new NotFoundException({ code: 'MEMORY_NOT_FOUND' });
    return { ok: true, id: row.id, status: row.status };
  }

  search(spaceId: string, q: string) {
    return {
      enabled: store.getSettings(spaceId).enabled,
      query: q,
      items: store.searchMemories(spaceId, q),
    };
  }

  context(spaceId: string) {
    const settings = store.getSettings(spaceId);
    if (!settings.enabled) {
      return { enabled: false, items: [] as ReturnType<typeof store.contextSnippets> };
    }
    return { enabled: true, items: store.contextSnippets(spaceId) };
  }

  counts(spaceId: string) {
    return store.counts(spaceId);
  }
}
