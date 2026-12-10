export type WorkflowNodeType =
  | 'Trigger'
  | 'ModelRequest'
  | 'CapabilityCall'
  | 'Condition'
  | 'Transform'
  | 'Approval'
  | 'Delay'
  | 'Output';

export type WorkflowNode = {
  id: string;
  type: WorkflowNodeType;
  /** Capability id when type=CapabilityCall */
  capabilityId?: string;
  params?: Record<string, unknown>;
  /** Simple condition: field path equals value */
  condition?: { path: string; equals?: unknown; exists?: boolean };
  /** Transform: copy/rename fields only — no code */
  transform?: { map: Record<string, string> };
  /** Delay milliseconds (capped) */
  delayMs?: number;
  /** Output key */
  outputKey?: string;
  next?: string | null;
  /** Condition branch */
  nextTrue?: string | null;
  nextFalse?: string | null;
};

export type WorkflowDefinition = {
  id: string;
  spaceId: string;
  userId: string;
  title: string;
  version: string;
  nodes: WorkflowNode[];
  entryNodeId: string;
  status: 'draft' | 'active' | 'disabled';
  createdAt: string;
  updatedAt: string;
};

export type WorkflowRunStatus =
  | 'READY'
  | 'RUNNING'
  | 'AWAITING_APPROVAL'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'CANCELLED';

export type WorkflowRun = {
  id: string;
  workflowId: string;
  spaceId: string;
  userId: string;
  status: WorkflowRunStatus;
  cursor: string | null;
  context: Record<string, unknown>;
  history: Array<{
    nodeId: string;
    at: string;
    ok: boolean;
    detail?: unknown;
  }>;
  approvalTokenNeeded?: {
    capabilityId: string;
    params: Record<string, unknown>;
  } | null;
  createdAt: string;
  updatedAt: string;
};

export const WORKFLOW_LIMITS = {
  maxNodes: 20,
  maxDelayMs: 60_000,
  maxRunDurationMs: 10 * 60 * 1000,
  forbidCode: true,
} as const;
