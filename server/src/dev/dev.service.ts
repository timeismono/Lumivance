import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { getDb, isDatabaseConfigured } from '../db/client';
import { devRecords } from '../db/schema';

export type DevRecord = {
  id: string;
  requestId: string;
  note: string;
  createdAt: string;
  store: 'memory' | 'postgres';
};

const memoryStore: DevRecord[] = [];

@Injectable()
export class DevService {
  async createRecord(note: string, requestId: string): Promise<DevRecord> {
    if (isDatabaseConfigured()) {
      const db = getDb();
      const inserted = await db
        .insert(devRecords)
        .values({ note, requestId })
        .returning();
      const row = inserted[0];
      return {
        id: row.id,
        requestId: row.requestId,
        note: row.note,
        createdAt: row.createdAt.toISOString(),
        store: 'postgres',
      };
    }

    const record: DevRecord = {
      id: randomUUID(),
      requestId,
      note,
      createdAt: new Date().toISOString(),
      store: 'memory',
    };
    memoryStore.unshift(record);
    return record;
  }

  async listRecords(): Promise<DevRecord[]> {
    if (isDatabaseConfigured()) {
      const db = getDb();
      const rows = await db.select().from(devRecords);
      return rows.map((row) => ({
        id: row.id,
        requestId: row.requestId,
        note: row.note,
        createdAt: row.createdAt.toISOString(),
        store: 'postgres' as const,
      }));
    }
    return [...memoryStore];
  }
}
