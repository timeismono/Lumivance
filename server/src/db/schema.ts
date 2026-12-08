import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

/** Minimal durable test resource for P06/P07 — not a production personal data table. */
export const devRecords = pgTable('dev_records', {
  id: uuid('id').defaultRandom().primaryKey(),
  requestId: text('request_id').notNull(),
  note: text('note').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
