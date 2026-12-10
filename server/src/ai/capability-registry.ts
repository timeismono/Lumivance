export type AutonomyLevel =
  | 'answer_only'
  | 'suggest'
  | 'approve_each'
  | 'limited_preauth';

/** U05 risk ladder */
export type CapabilityRisk =
  | 'READ_ONLY'
  | 'LOW'
  | 'MEDIUM'
  | 'HIGH'
  | 'DISALLOWED';

/** Legacy mapping used by older agent code */
export type LegacyRisk = 'low' | 'medium' | 'high';

export type ApprovalPolicy =
  | 'none'
  | 'confirm_each'
  | 'confirm_params_bound'
  | 'disallowed';

export type CapabilityDef = {
  id: string;
  version: string;
  title: string;
  description: string;
  dataDomains: string[];
  risk: CapabilityRisk;
  /** @deprecated prefer risk; kept for agent high-risk checks */
  legacyRisk: LegacyRisk;
  requiresApproval: boolean;
  approvalPolicy: ApprovalPolicy;
  permissionScope: string[];
  resourceScope: string[];
  timeoutMs: number;
  retryPolicy: { maxRetries: number; backoffMs: number };
  idempotencyPolicy: 'none' | 'params_hash' | 'client_key';
  auditPolicy: 'minimal' | 'standard';
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  /** alias for older validateParams */
  paramsSchema: Record<string, unknown>;
};

function def(
  partial: Omit<CapabilityDef, 'paramsSchema' | 'legacyRisk'> & {
    legacyRisk?: LegacyRisk;
  },
): CapabilityDef {
  const legacyRisk =
    partial.legacyRisk ??
    (partial.risk === 'READ_ONLY' || partial.risk === 'LOW'
      ? 'low'
      : partial.risk === 'MEDIUM'
        ? 'medium'
        : 'high');
  return {
    ...partial,
    legacyRisk,
    paramsSchema: partial.inputSchema,
  };
}

/** First-wave real capabilities only — no fake tools. */
export const CAPABILITIES: CapabilityDef[] = [
  def({
    id: 'safe.query.status',
    version: '1.0.0',
    title: '系统状态查询',
    description: 'Safe status query',
    dataDomains: ['system'],
    risk: 'READ_ONLY',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['system:read'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'todo.query',
    version: '1.0.0',
    title: '查询待办',
    description: 'List todos in the personal space',
    dataDomains: ['todo'],
    risk: 'READ_ONLY',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['todo:read'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'number' } },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'todo.suggest',
    version: '1.0.0',
    title: '建议待办',
    description: 'Generate a candidate todo (no write)',
    dataDomains: ['todo'],
    risk: 'LOW',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['todo:suggest'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: { title: { type: 'string', maxLength: 200 } },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'todo.create',
    version: '1.0.0',
    title: '创建待办',
    description: 'Persist a todo after explicit approval',
    dataDomains: ['todo'],
    risk: 'MEDIUM',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['todo:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'client_key',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string', maxLength: 200 },
        dueDate: { type: 'string' },
        idempotencyKey: { type: 'string', maxLength: 80 },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'todo.update',
    version: '1.0.0',
    title: '修改待办',
    description: 'Update a todo after approval',
    dataDomains: ['todo'],
    risk: 'MEDIUM',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['todo:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['todoId'],
      properties: {
        todoId: { type: 'string' },
        title: { type: 'string', maxLength: 200 },
        done: { type: 'boolean' },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'schedule.query',
    version: '1.0.0',
    title: '查询日程',
    description: 'List schedules',
    dataDomains: ['schedule'],
    risk: 'READ_ONLY',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['schedule:read'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'schedule.create',
    version: '1.0.0',
    title: '创建日程',
    description: 'Create schedule after approval',
    dataDomains: ['schedule'],
    risk: 'MEDIUM',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['schedule:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'client_key',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string', maxLength: 200 },
        startAt: { type: 'string' },
        idempotencyKey: { type: 'string', maxLength: 80 },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'memory.query',
    version: '1.0.0',
    title: '查询已授权记忆',
    description: 'Search confirmed memories when memory enabled',
    dataDomains: ['memory'],
    risk: 'READ_ONLY',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['memory:read'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', maxLength: 200 } },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'memory.write',
    version: '1.0.0',
    title: '保存确认记忆',
    description: 'Write long-term memory after enable + approval',
    dataDomains: ['memory'],
    risk: 'HIGH',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['memory:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['content'],
      properties: {
        content: { type: 'string', maxLength: 2000 },
        purpose: { type: 'string', maxLength: 80 },
        sensitivity: { type: 'string' },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'life.records.query',
    version: '1.0.0',
    title: '查询生活记录',
    description: 'Query life todos+schedules summary',
    dataDomains: ['life'],
    risk: 'READ_ONLY',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['life:read'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'stats.query',
    version: '1.0.0',
    title: '查询统计',
    description: 'Authorized aggregate stats for todos',
    dataDomains: ['stats'],
    risk: 'READ_ONLY',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['stats:read'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'plan.save',
    version: '1.0.0',
    title: '保存 AI 方案',
    description: 'Save AI-generated plan text as a todo marker',
    dataDomains: ['plan'],
    risk: 'MEDIUM',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['plan:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'client_key',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string', maxLength: 200 },
        summary: { type: 'string', maxLength: 2000 },
        idempotencyKey: { type: 'string', maxLength: 80 },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'module.query',
    version: '1.0.0',
    title: '查询私人模块',
    description: 'List installed personal modules',
    dataDomains: ['modules'],
    risk: 'READ_ONLY',
    requiresApproval: false,
    approvalPolicy: 'none',
    permissionScope: ['module:read'],
    resourceScope: ['space'],
    timeoutMs: 5_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'none',
    auditPolicy: 'minimal',
    inputSchema: { type: 'object', properties: {} },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'module.record.create',
    version: '1.0.0',
    title: '创建私人模块记录',
    description: 'Create a record in an installed module (prod) after approval',
    dataDomains: ['modules'],
    risk: 'MEDIUM',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['module:write'],
    resourceScope: ['space', 'module'],
    timeoutMs: 15_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'client_key',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['moduleId', 'values'],
      properties: {
        moduleId: { type: 'string' },
        values: { type: 'object' },
        idempotencyKey: { type: 'string', maxLength: 80 },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'finance.expense.create',
    version: '1.0.0',
    title: '创建开支',
    description: 'Create a finance expense after approval',
    dataDomains: ['finance'],
    risk: 'HIGH',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['finance:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['amountCents', 'category'],
      properties: {
        amountCents: { type: 'number' },
        category: { type: 'string', maxLength: 40 },
        currency: { type: 'string', maxLength: 8 },
        note: { type: 'string', maxLength: 200 },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'finance.expense.delete',
    version: '1.0.0',
    title: '删除开支',
    description: 'Delete a finance expense after approval',
    dataDomains: ['finance'],
    risk: 'HIGH',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['finance:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['expenseId'],
      properties: { expenseId: { type: 'string' } },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'health.metric.create',
    version: '1.0.0',
    title: '创建健康指标',
    description: 'Create a personal health metric after approval',
    dataDomains: ['health'],
    risk: 'HIGH',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['health:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['kind'],
      properties: {
        kind: { type: 'string' },
        value: { type: 'number' },
        note: { type: 'string', maxLength: 200 },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'health.metric.delete',
    version: '1.0.0',
    title: '删除健康指标',
    description: 'Delete a health metric after approval',
    dataDomains: ['health'],
    risk: 'HIGH',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['health:write'],
    resourceScope: ['space'],
    timeoutMs: 10_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['metricId'],
      properties: { metricId: { type: 'string' } },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'module.publish',
    version: '1.0.0',
    title: '发布私人模块',
    description: 'Publish a personal test module to production',
    dataDomains: ['modules'],
    risk: 'HIGH',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['module:publish'],
    resourceScope: ['space', 'module'],
    timeoutMs: 30_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['moduleId'],
      properties: {
        moduleId: { type: 'string' },
        candidateId: { type: 'string' },
      },
    },
    outputSchema: { type: 'object' },
  }),
  def({
    id: 'module.rollback',
    version: '1.0.0',
    title: '回滚私人模块',
    description: 'Rollback a published personal module',
    dataDomains: ['modules'],
    risk: 'HIGH',
    requiresApproval: true,
    approvalPolicy: 'confirm_params_bound',
    permissionScope: ['module:publish'],
    resourceScope: ['space', 'module'],
    timeoutMs: 30_000,
    retryPolicy: { maxRetries: 0, backoffMs: 0 },
    idempotencyPolicy: 'params_hash',
    auditPolicy: 'standard',
    inputSchema: {
      type: 'object',
      required: ['moduleId'],
      properties: { moduleId: { type: 'string' } },
    },
    outputSchema: { type: 'object' },
  }),
];

export const DISALLOWED_CAPABILITIES = [
  'sql.execute',
  'shell.exec',
  'net.fetch_arbitrary',
  'payment.charge',
  'account.security.change',
  'data.bulk_delete_irreversible',
] as const;

export function toLegacyRisk(risk: CapabilityRisk): LegacyRisk {
  if (risk === 'READ_ONLY' || risk === 'LOW') return 'low';
  if (risk === 'MEDIUM') return 'medium';
  return 'high';
}
