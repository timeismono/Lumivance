import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

export type UsageRecord = {
  id: string;
  userId: string;
  spaceId: string;
  at: string;
  providerKind: string;
  model: string;
  requestId?: string;
  conversationId?: string;
  ok: boolean;
  latencyMs?: number;
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
  /** When upstream omits usage */
  usageUnknown: boolean;
  /** Estimate only — never claim exact billing */
  estimatedCostUsd?: number | null;
  costBasis: 'upstream' | 'estimate' | 'unknown';
  errorCode?: string;
};

export type BudgetSettings = {
  userId: string;
  spaceId: string;
  maxRequestsPerDay?: number | null;
  maxTokensPerDay?: number | null;
  warnAtRequestRatio?: number; // 0-1
  updatedAt: string;
};

type LedgerFile = {
  version: 1;
  records: UsageRecord[];
  budgets: BudgetSettings[];
};

const DATA_DIR = join(process.cwd(), 'data', 'ai-usage');
const DB_FILE = join(DATA_DIR, 'ledger.json');
const MAX_RECORDS = 5000;

function load(): LedgerFile {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(DB_FILE)) {
    const empty: LedgerFile = { version: 1, records: [], budgets: [] };
    writeFileSync(DB_FILE, JSON.stringify(empty, null, 2), 'utf8');
    return empty;
  }
  return JSON.parse(readFileSync(DB_FILE, 'utf8')) as LedgerFile;
}

function save(db: LedgerFile) {
  if (db.records.length > MAX_RECORDS) {
    db.records = db.records.slice(db.records.length - MAX_RECORDS);
  }
  writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export function recordUsage(
  input: Omit<UsageRecord, 'id' | 'at'> & { at?: string },
): UsageRecord {
  const db = load();
  const row: UsageRecord = {
    id: randomUUID(),
    at: input.at ?? new Date().toISOString(),
    userId: input.userId,
    spaceId: input.spaceId,
    providerKind: input.providerKind,
    model: input.model,
    requestId: input.requestId,
    conversationId: input.conversationId,
    ok: input.ok,
    latencyMs: input.latencyMs,
    promptTokens: input.promptTokens ?? null,
    completionTokens: input.completionTokens ?? null,
    totalTokens: input.totalTokens ?? null,
    usageUnknown: input.usageUnknown,
    estimatedCostUsd: input.estimatedCostUsd ?? null,
    costBasis: input.costBasis,
    errorCode: input.errorCode,
  };
  db.records.push(row);
  save(db);
  return row;
}

export function summarizeUsage(
  userId: string,
  spaceId: string,
  sinceIso?: string,
) {
  const since = sinceIso ? Date.parse(sinceIso) : Date.now() - 86400000;
  const rows = load().records.filter(
    (r) =>
      r.userId === userId &&
      r.spaceId === spaceId &&
      Date.parse(r.at) >= since,
  );
  let prompt = 0;
  let completion = 0;
  let total = 0;
  let unknown = 0;
  let failures = 0;
  let ok = 0;
  let latencySum = 0;
  let latencyN = 0;
  for (const r of rows) {
    if (r.ok) ok += 1;
    else failures += 1;
    if (r.usageUnknown) unknown += 1;
    if (typeof r.promptTokens === 'number') prompt += r.promptTokens;
    if (typeof r.completionTokens === 'number')
      completion += r.completionTokens;
    if (typeof r.totalTokens === 'number') total += r.totalTokens;
    if (typeof r.latencyMs === 'number') {
      latencySum += r.latencyMs;
      latencyN += 1;
    }
  }
  return {
    windowStart: new Date(since).toISOString(),
    requestCount: rows.length,
    okCount: ok,
    failureCount: failures,
    promptTokens: prompt,
    completionTokens: completion,
    totalTokens: total,
    usageUnknownCount: unknown,
    avgLatencyMs: latencyN ? Math.round(latencySum / latencyN) : null,
    estimatedCostUsd: null as number | null,
    costNote:
      'Exact billing unavailable unless provider returns priced usage; totals may be incomplete',
  };
}

export function getBudget(userId: string, spaceId: string): BudgetSettings {
  const found = load().budgets.find(
    (b) => b.userId === userId && b.spaceId === spaceId,
  );
  return (
    found ?? {
      userId,
      spaceId,
      maxRequestsPerDay: null,
      maxTokensPerDay: null,
      warnAtRequestRatio: 0.8,
      updatedAt: new Date().toISOString(),
    }
  );
}

export function setBudget(
  userId: string,
  spaceId: string,
  patch: Partial<
    Pick<
      BudgetSettings,
      'maxRequestsPerDay' | 'maxTokensPerDay' | 'warnAtRequestRatio'
    >
  >,
) {
  const db = load();
  const idx = db.budgets.findIndex(
    (b) => b.userId === userId && b.spaceId === spaceId,
  );
  const next: BudgetSettings = {
    ...(idx >= 0 ? db.budgets[idx] : getBudget(userId, spaceId)),
    ...patch,
    userId,
    spaceId,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) db.budgets[idx] = next;
  else db.budgets.push(next);
  save(db);
  return next;
}

export function checkBudget(
  userId: string,
  spaceId: string,
): {
  allowed: boolean;
  warning?: string;
  summary: ReturnType<typeof summarizeUsage>;
  budget: BudgetSettings;
} {
  const budget = getBudget(userId, spaceId);
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const summary = summarizeUsage(userId, spaceId, dayStart.toISOString());
  if (
    budget.maxRequestsPerDay != null &&
    summary.requestCount >= budget.maxRequestsPerDay
  ) {
    return {
      allowed: false,
      warning: 'Daily request budget reached',
      summary,
      budget,
    };
  }
  if (
    budget.maxTokensPerDay != null &&
    summary.totalTokens >= budget.maxTokensPerDay
  ) {
    return {
      allowed: false,
      warning: 'Daily token budget reached',
      summary,
      budget,
    };
  }
  let warning: string | undefined;
  if (
    budget.maxRequestsPerDay != null &&
    budget.warnAtRequestRatio != null &&
    summary.requestCount >=
      Math.floor(budget.maxRequestsPerDay * budget.warnAtRequestRatio)
  ) {
    warning = 'Approaching daily request budget';
  }
  return { allowed: true, warning, summary, budget };
}
