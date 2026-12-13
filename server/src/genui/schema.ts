import { CAPABILITIES } from '../ai/capability-registry';
import { COMPONENT_IDS, getComponent, GenUiPlatform } from './registry';

export const GENUI_SCHEMA_VERSION = '2.0.0';
export type LayoutKind = 'single' | 'two-column' | 'grid' | 'timeline' | 'h-scroll' | 'collapsible' | 'full-width';
export interface GenUiAction { actionId: string; capabilityId?: string; params?: Record<string, unknown>; requiresApproval?: boolean; idempotencyKey?: string }
export interface GenUiBinding { source: string; params?: Record<string, unknown> }
export interface GenUiNode {
  id: string; component: string; version?: string;
  props?: Record<string, unknown>; data?: Record<string, unknown>;
  binding?: GenUiBinding; actions?: GenUiAction[]; children?: GenUiNode[];
  state?: string;
}
export interface GenUiDocument {
  schemaVersion: string; documentId: string; title: string;
  layout: LayoutKind; platform?: GenUiPlatform; nodes: GenUiNode[];
  permissions: string[]; fallback: string;
}
const LIMITS = { maxNodes: 60, maxDepth: 5, maxChildren: 24, maxString: 2000, maxRows: 50 };
const READ_SOURCES = new Set(['todo.query', 'schedule.query', 'stats.query', 'module.query', 'life.records.query', 'memory.query', 'safe.query.status']);
const CAP_IDS = new Set(CAPABILITIES.map((c) => c.id));
const FORBIDDEN = /<\s*script|javascript:|on\w+\s*=|\beval\s*\(|\bSELECT\b.+\bFROM\b|;\s*(rm|del|drop)\b/i;

export function validateGenUi(doc: unknown, platform: GenUiPlatform = 'android') {
  const issues: { code: string; path?: string; message?: string }[] = [];
  if (!doc || typeof doc !== 'object') return { ok: false, issues: [{ code: 'INVALID_DOCUMENT' }], normalized: null as GenUiDocument | null };
  const d = doc as GenUiDocument;
  if (d.schemaVersion !== GENUI_SCHEMA_VERSION) issues.push({ code: 'UNSUPPORTED_VERSION', message: String(d.schemaVersion) });
  if (!Array.isArray(d.nodes)) return { ok: false, issues: [...issues, { code: 'MISSING_NODES' }], normalized: null };
  const stats = { count: 0 };
  const nodes = d.nodes.map((n) => normalizeNode(n, 1, platform, stats, issues));
  const blocking = issues.filter((i) => ['TOO_MANY_NODES', 'TOO_DEEP', 'FORBIDDEN_CONTENT', 'FORBIDDEN_ACTION', 'UNSUPPORTED_VERSION'].includes(i.code));
  return {
    ok: blocking.length === 0, issues, stats,
    normalized: { schemaVersion: GENUI_SCHEMA_VERSION, documentId: String(d.documentId || 'genui-doc'), title: String(d.title || '动态界面').slice(0, 120), layout: (['single', 'two-column', 'grid', 'timeline', 'h-scroll', 'collapsible', 'full-width'].includes(d.layout) ? d.layout : 'single') as LayoutKind, platform, nodes, permissions: Array.isArray(d.permissions) ? d.permissions.map(String).slice(0, 20) : [], fallback: 'text-summary' } as GenUiDocument,
  };
}
function clean(v: unknown, issues: any[], path: string): unknown {
  if (typeof v === 'string') {
    if (FORBIDDEN.test(v)) { issues.push({ code: 'FORBIDDEN_CONTENT', path }); return ''; }
    return v.slice(0, LIMITS.maxString);
  }
  if (Array.isArray(v)) return v.slice(0, LIMITS.maxRows).map((x) => clean(x, issues, path));
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as any)) {
      if (/^(html|script|__proto__|constructor)$/i.test(k) || /^on/i.test(k)) { issues.push({ code: 'FORBIDDEN_CONTENT', path: `${path}.${k}` }); continue; }
      out[k] = clean(val, issues, `${path}.${k}`);
    }
    return out;
  }
  return v;
}
function normalizeNode(node: GenUiNode, depth: number, platform: GenUiPlatform, stats: { count: number }, issues: any[]): GenUiNode {
  stats.count += 1;
  const id = String(node?.id || `n${stats.count}`);
  if (stats.count > LIMITS.maxNodes) { issues.push({ code: 'TOO_MANY_NODES', path: id }); return { id, component: 'InteractiveCard', props: { title: '内容过多，已截断' }, state: 'partial' }; }
  if (depth > LIMITS.maxDepth) { issues.push({ code: 'TOO_DEEP', path: id }); return { id, component: 'InteractiveCard', props: { title: '层级过深，已降级' }, state: 'partial' }; }
  let component = String(node?.component || '');
  let state = node?.state;
  if (!COMPONENT_IDS.has(component)) {
    issues.push({ code: 'UNKNOWN_COMPONENT', path: id, message: component });
    return { id, component: 'InteractiveCard', props: { title: '暂不支持的组件', body: `「${component}」未注册，已安全降级，不会执行。` }, state: 'unsupported' };
  }
  const def = getComponent(component)!;
  if (!def.supportedPlatforms.includes(platform)) { state = 'unsupported'; issues.push({ code: 'PLATFORM_UNSUPPORTED', path: id }); }
  const actions = (Array.isArray(node.actions) ? node.actions : []).filter((a) => {
    if (a.capabilityId && !CAP_IDS.has(a.capabilityId)) { issues.push({ code: 'FORBIDDEN_ACTION', path: id, message: a.capabilityId }); return false; }
    if (FORBIDDEN.test(String(a.actionId || ''))) { issues.push({ code: 'FORBIDDEN_ACTION', path: id }); return false; }
    return true;
  }).map((a) => ({ ...a, params: clean(a.params || {}, issues, id) as any }));
  let binding = node.binding;
  if (binding && !READ_SOURCES.has(binding.source)) { issues.push({ code: 'FORBIDDEN_BINDING', path: id, message: binding.source }); binding = undefined; state = 'error'; }
  const children = Array.isArray(node.children) ? node.children.slice(0, LIMITS.maxChildren).map((c) => normalizeNode(c, depth + 1, platform, stats, issues)) : undefined;
  return { id, component, version: def.componentVersion, props: clean(node.props || {}, issues, id) as any, data: clean(node.data || {}, issues, id) as any, binding, actions, children, state };
}
export { READ_SOURCES };
