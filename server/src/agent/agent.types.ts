/** U05 Agent task lifecycle — controlled by real tick engine only. */
export type AgentTaskStatus =
  | 'DRAFT'
  | 'PLANNING'
  | 'READY'
  | 'RUNNING'
  | 'AWAITING_APPROVAL'
  | 'PAUSED'
  | 'RETRYING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED'
  /** @deprecated prefer READY */
  | 'queued'
  /** @deprecated prefer RUNNING */
  | 'running'
  /** @deprecated prefer PAUSED / AWAITING_APPROVAL */
  | 'paused'
  /** @deprecated prefer SUCCEEDED */
  | 'completed'
  /** @deprecated prefer FAILED */
  | 'failed'
  /** @deprecated prefer CANCELLED */
  | 'cancelled';

export type AgentStepStatus =
  | 'pending'
  | 'running'
  | 'done'
  | 'denied'
  | 'needs_approval'
  | 'skipped'
  | 'failed'
  | 'retrying';

export type AgentStep = {
  id: string;
  capabilityId: string;
  params: Record<string, unknown>;
  status: AgentStepStatus;
  result?: unknown;
  reason?: string;
  attempt?: number;
  startedAt?: string;
  finishedAt?: string;
  idempotencyKey?: string;
};

export type AgentLimits = {
  maxSteps: number;
  maxWrites: number;
  writesUsed: number;
  maxModelCalls: number;
  modelCallsUsed: number;
  maxToolCalls: number;
  toolCallsUsed: number;
  maxRetries: number;
  maxDurationMs: number;
  maxTokenBudget: number;
  tokensUsed: number;
  startedAt?: string | null;
};

export type AgentEvent = {
  id: string;
  at: string;
  type: string;
  detail?: Record<string, unknown>;
};

export type AgentRun = {
  id: string;
  spaceId: string;
  userId: string;
  title: string;
  goal?: string;
  status: AgentTaskStatus;
  steps: AgentStep[];
  /** @deprecated use limits; kept for older clients */
  budget: {
    maxSteps: number;
    maxWrites: number;
    writesUsed: number;
  };
  limits: AgentLimits;
  events: AgentEvent[];
  result?: unknown;
  preauthGrantId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PreauthGrant = {
  id: string;
  spaceId: string;
  userId: string;
  allowedCapabilities: string[];
  maxSteps: number;
  maxWrites: number;
  expiresAt: string;
  revokedAt?: string | null;
  createdAt: string;
};

/** Only these may auto-run under limited_preauth without per-call token. */
export const PREAUTH_ALLOWLIST_DEFAULT = [
  'safe.query.status',
  'todo.suggest',
  'todo.query',
  'schedule.query',
  'life.records.query',
  'stats.query',
  'module.query',
] as const;

export const DEFAULT_AGENT_LIMITS: Omit<
  AgentLimits,
  'writesUsed' | 'modelCallsUsed' | 'toolCallsUsed' | 'tokensUsed' | 'startedAt'
> = {
  maxSteps: 20,
  maxWrites: 5,
  maxModelCalls: 8,
  maxToolCalls: 30,
  maxRetries: 2,
  maxDurationMs: 15 * 60 * 1000,
  maxTokenBudget: 50_000,
};

export function normalizeStatus(status: AgentTaskStatus): AgentTaskStatus {
  switch (status) {
    case 'queued':
      return 'READY';
    case 'running':
      return 'RUNNING';
    case 'paused':
      return 'PAUSED';
    case 'completed':
      return 'SUCCEEDED';
    case 'failed':
      return 'FAILED';
    case 'cancelled':
      return 'CANCELLED';
    default:
      return status;
  }
}

export function isTerminal(status: AgentTaskStatus) {
  const s = normalizeStatus(status);
  return s === 'SUCCEEDED' || s === 'FAILED' || s === 'CANCELLED';
}
