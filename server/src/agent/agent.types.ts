export type AgentStep = {
  id: string;
  capabilityId: string;
  params: Record<string, unknown>;
  status: 'pending' | 'running' | 'done' | 'denied' | 'needs_approval' | 'skipped';
  result?: unknown;
  reason?: string;
};

export type AgentRun = {
  id: string;
  spaceId: string;
  userId: string;
  title: string;
  status: 'queued' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  steps: AgentStep[];
  budget: {
    maxSteps: number;
    maxWrites: number;
    writesUsed: number;
  };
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
] as const;
