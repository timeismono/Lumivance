const ALLOWED_TYPES = new Set([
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

const LIMITS = {
  maxDepth: 4,
  maxComponents: 40,
  maxString: 4000,
  maxChildren: 20,
};

function walk(node, depth, stats, issues) {
  stats.count += 1;
  if (stats.count > LIMITS.maxComponents) {
    issues.push({ code: 'TOO_MANY_COMPONENTS', message: `> ${LIMITS.maxComponents}` });
    return;
  }
  if (depth > LIMITS.maxDepth) {
    issues.push({ code: 'TOO_DEEP', path: node?.id, message: `depth>${LIMITS.maxDepth}` });
    return;
  }
  if (!node || typeof node !== 'object') {
    issues.push({ code: 'INVALID_NODE', message: 'component must be object' });
    return;
  }
  if (!node.id || typeof node.id !== 'string') {
    issues.push({ code: 'MISSING_ID', message: 'id required' });
  }
  if (!ALLOWED_TYPES.has(node.type)) {
    issues.push({
      code: 'UNKNOWN_TYPE',
      path: node.id,
      message: String(node.type),
      downgrade: 'TextBlock',
    });
  }
  if (node.type === 'MapBlock') {
    issues.push({
      code: 'MAP_UNAVAILABLE',
      path: node.id,
      message: 'Map provider not connected; downgrade to text',
      downgrade: 'TextBlock',
    });
  }
  if (node.action?.actionId && /sql|shell|eval|javascript:/i.test(String(node.action.actionId))) {
    issues.push({
      code: 'FORBIDDEN_ACTION',
      path: node.id,
      message: 'dangerous actionId rejected',
    });
  }
  if (Array.isArray(node.children)) {
    if (node.children.length > LIMITS.maxChildren) {
      issues.push({ code: 'TOO_MANY_CHILDREN', path: node.id });
    }
    for (const child of node.children) {
      walk(child, depth + 1, stats, issues);
    }
  }
}

/**
 * Validate and normalize a UI plan.
 * Does NOT execute expressions. Unknown types become safe TextBlock fallbacks in `normalized`.
 */
export function validateUiPlan(plan) {
  const issues = [];
  if (!plan || typeof plan !== 'object') {
    return { ok: false, issues: [{ code: 'INVALID_PLAN', message: 'plan must be object' }] };
  }
  if (plan.schemaVersion !== '0.1.0') {
    issues.push({
      code: 'UNSUPPORTED_VERSION',
      message: String(plan.schemaVersion),
    });
  }
  if (!Array.isArray(plan.components)) {
    return {
      ok: false,
      issues: [...issues, { code: 'MISSING_COMPONENTS', message: 'components[] required' }],
    };
  }

  const stats = { count: 0 };
  for (const component of plan.components) {
    walk(component, 1, stats, issues);
  }

  const blocking = issues.filter((i) =>
    ['TOO_DEEP', 'TOO_MANY_COMPONENTS', 'FORBIDDEN_ACTION', 'INVALID_PLAN', 'MISSING_COMPONENTS'].includes(
      i.code,
    ),
  );

  const normalized = {
    schemaVersion: '0.1.0',
    planId: plan.planId ?? null,
    components: (plan.components || []).map((c) => normalizeNode(c, issues)),
  };

  return {
    ok: blocking.length === 0 && plan.schemaVersion === '0.1.0',
    issues,
    normalized,
    stats,
  };
}

function normalizeNode(node, issues) {
  if (!node || typeof node !== 'object') {
    return {
      id: 'invalid',
      type: 'TextBlock',
      source: 'system',
      props: { text: '[invalid component omitted]' },
    };
  }
  const unknown = issues.find(
    (i) =>
      (i.code === 'UNKNOWN_TYPE' || i.code === 'MAP_UNAVAILABLE') &&
      i.path === node.id,
  );
  const type = unknown ? 'TextBlock' : node.type;
  const props =
    unknown && type === 'TextBlock'
      ? {
          text:
            node.type === 'MapBlock'
              ? '地图能力暂未接入，已降级为文字说明。'
              : `未知组件 ${node.type} 已降级为文本。`,
          source: 'system',
        }
      : node.props || {};

  const out = {
    id: String(node.id || 'anon'),
    type,
    source: node.source || 'model',
    props,
  };
  if (node.action && !issues.some((i) => i.code === 'FORBIDDEN_ACTION' && i.path === node.id)) {
    out.action = {
      actionId: node.action.actionId,
      capabilityId: node.action.capabilityId,
      params: node.action.params || {},
      requiresApproval: Boolean(node.action.requiresApproval),
    };
  }
  if (Array.isArray(node.children)) {
    out.children = node.children.map((c) => normalizeNode(c, issues));
  }
  return out;
}

export { ALLOWED_TYPES, LIMITS };
