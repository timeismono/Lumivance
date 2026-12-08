export type UiIssue = {
  code: string;
  message?: string;
  path?: string;
  downgrade?: string;
};

export type UiComponent = {
  id: string;
  type: string;
  source?: string;
  props?: Record<string, unknown>;
  action?: {
    actionId?: string;
    capabilityId?: string;
    params?: Record<string, unknown>;
    requiresApproval?: boolean;
  };
  children?: UiComponent[];
};

export type UiPlan = {
  schemaVersion: string;
  planId?: string;
  components: UiComponent[];
};

const ALLOWED = new Set([
  'TextBlock',
  'ImageBlock',
  'StatCard',
  'ListBlock',
  'TableBlock',
  'BudgetTable',
  'ItineraryBlock',
  'TimelineBlock',
  'FormBlock',
  'ButtonBlock',
  'TodoConfirmCard',
  'MapBlock',
]);

const LIMITS = { maxDepth: 4, maxComponents: 40, maxChildren: 20 };

export function validateUiPlan(plan: unknown) {
  const issues: UiIssue[] = [];
  if (!plan || typeof plan !== 'object') {
    return {
      ok: false,
      issues: [{ code: 'INVALID_PLAN', message: 'plan must be object' }],
      normalized: null as UiPlan | null,
    };
  }
  const p = plan as UiPlan;
  if (p.schemaVersion !== '0.1.0') {
    issues.push({ code: 'UNSUPPORTED_VERSION', message: String(p.schemaVersion) });
  }
  if (!Array.isArray(p.components)) {
    return {
      ok: false,
      issues: [...issues, { code: 'MISSING_COMPONENTS' }],
      normalized: null,
    };
  }

  const stats = { count: 0 };
  for (const c of p.components) walk(c, 1, stats, issues);

  const blocking = issues.filter((i) =>
    [
      'TOO_DEEP',
      'TOO_MANY_COMPONENTS',
      'FORBIDDEN_ACTION',
      'INVALID_PLAN',
      'MISSING_COMPONENTS',
    ].includes(i.code),
  );

  const normalized: UiPlan = {
    schemaVersion: '0.1.0',
    planId: p.planId,
    components: p.components.map((c) => normalize(c, issues)),
  };

  return {
    ok: blocking.length === 0 && p.schemaVersion === '0.1.0',
    issues,
    normalized,
    stats,
  };
}

function walk(
  node: UiComponent,
  depth: number,
  stats: { count: number },
  issues: UiIssue[],
) {
  stats.count += 1;
  if (stats.count > LIMITS.maxComponents) {
    issues.push({ code: 'TOO_MANY_COMPONENTS' });
    return;
  }
  if (depth > LIMITS.maxDepth) {
    issues.push({ code: 'TOO_DEEP', path: node?.id });
    return;
  }
  if (!node?.id) issues.push({ code: 'MISSING_ID' });
  if (!ALLOWED.has(node?.type)) {
    issues.push({
      code: 'UNKNOWN_TYPE',
      path: node?.id,
      message: String(node?.type),
      downgrade: 'TextBlock',
    });
  }
  if (node?.type === 'MapBlock') {
    issues.push({
      code: 'MAP_UNAVAILABLE',
      path: node.id,
      downgrade: 'TextBlock',
    });
  }
  if (
    node?.action?.actionId &&
    /sql|shell|eval|javascript:/i.test(String(node.action.actionId))
  ) {
    issues.push({ code: 'FORBIDDEN_ACTION', path: node.id });
  }
  if (Array.isArray(node?.children)) {
    if (node.children.length > LIMITS.maxChildren) {
      issues.push({ code: 'TOO_MANY_CHILDREN', path: node.id });
    }
    for (const child of node.children) walk(child, depth + 1, stats, issues);
  }
}

function normalize(node: UiComponent, issues: UiIssue[]): UiComponent {
  const unknown = issues.find(
    (i) =>
      (i.code === 'UNKNOWN_TYPE' || i.code === 'MAP_UNAVAILABLE') &&
      i.path === node.id,
  );
  const type = unknown ? 'TextBlock' : node.type;
  const props = unknown
    ? {
        text:
          node.type === 'MapBlock'
            ? '地图能力暂未接入，已降级为文字说明。'
            : `未知组件 ${node.type} 已降级为文本。`,
      }
    : node.props || {};
  const out: UiComponent = {
    id: String(node.id || 'anon'),
    type,
    source: node.source || 'model',
    props,
  };
  if (
    node.action &&
    !issues.some((i) => i.code === 'FORBIDDEN_ACTION' && i.path === node.id)
  ) {
    out.action = {
      actionId: node.action.actionId,
      capabilityId: node.action.capabilityId,
      params: node.action.params || {},
      requiresApproval: Boolean(node.action.requiresApproval),
    };
  }
  if (Array.isArray(node.children)) {
    out.children = node.children.map((c) => normalize(c, issues));
  }
  return out;
}
