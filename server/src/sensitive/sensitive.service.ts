import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as store from './sensitive.store';

@Injectable()
export class SensitiveService {
  policy() {
    return {
      domains: ['finance', 'health'],
      syncDefault: false,
      uploadDefault: false,
      medicalDiagnosis: false,
      payments: false,
      deleteRequiresApproval: true,
      aiWriteRequiresApproval: true,
      logging: {
        rawAmounts: false,
        rawHealthValues: false,
        notesInAudit: false,
      },
      notes: [
        'Local-first; cloud sync stays opt-in and off by default',
        'No diagnosis, prescription, or auto payment in P17',
        'Sensitive deletes go through capability gateway approval',
      ],
    };
  }

  listExpenses(spaceId: string) {
    return { items: store.listExpenses(spaceId) };
  }

  createExpense(
    spaceId: string,
    body: {
      amountCents: number;
      currency?: string;
      category: string;
      note?: string | null;
      spentAt?: string;
    },
  ) {
    try {
      return store.createExpense({ spaceId, ...body, source: 'user' });
    } catch {
      throw new BadRequestException({ code: 'INVALID_EXPENSE' });
    }
  }

  deleteExpense(spaceId: string, id: string) {
    if (!store.deleteExpense(spaceId, id)) {
      throw new NotFoundException({ code: 'EXPENSE_NOT_FOUND' });
    }
    return { ok: true };
  }

  listHealth(spaceId: string) {
    return {
      items: store.listHealth(spaceId),
      disclaimer: '记录仅供个人参考，不构成医疗建议或诊断',
    };
  }

  createHealth(
    spaceId: string,
    body: {
      kind: 'weight_kg' | 'steps' | 'sleep_hours' | 'note';
      value?: number | null;
      note?: string | null;
      recordedAt?: string;
    },
  ) {
    try {
      return store.createHealthMetric({ spaceId, ...body, source: 'user' });
    } catch {
      throw new BadRequestException({ code: 'INVALID_HEALTH_METRIC' });
    }
  }

  deleteHealth(spaceId: string, id: string) {
    if (!store.deleteHealthMetric(spaceId, id)) {
      throw new NotFoundException({ code: 'HEALTH_NOT_FOUND' });
    }
    return { ok: true };
  }

  counts(spaceId: string) {
    return store.counts(spaceId);
  }
}
