import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Db = PostgresJsDatabase<typeof schema>;

let client: ReturnType<typeof postgres> | null = null;
let db: Db | null = null;

export function getDatabaseUrl(): string | undefined {
  return process.env.DATABASE_URL;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(getDatabaseUrl());
}

export function getDb(): Db {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL is not configured');
  }
  if (!db) {
    client = postgres(url, { max: 5 });
    db = drizzle(client, { schema });
  }
  return db;
}

export async function checkDatabase(): Promise<{ ok: boolean; detail: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, detail: 'DATABASE_URL unset' };
  }
  try {
    const sql = postgres(getDatabaseUrl()!, { max: 1 });
    await sql`select 1`;
    await sql.end({ timeout: 5 });
    return { ok: true, detail: 'reachable' };
  } catch (error) {
    return {
      ok: false,
      detail: error instanceof Error ? error.message : 'unknown database error',
    };
  }
}
