import { GenUiDocument, GenUiNode, validateGenUi } from './schema';
import type { GenUiPlatform } from './registry';
import type { SolutionProposal } from '../intent/intent.types';

/**
 * Generic composition: feature semantics -> registered components.
 * No per-scene templates; unfamiliar needs compose the same way.
 */
function componentFor(label: string): { component: string; binding?: string; actions?: GenUiNode['actions'] } {
  const s = label;
  if (/地球|足迹|地图/.test(s)) return { component: 'MediaGallery' };
  if (/照片|相册|图片|画廊|收藏/.test(s)) return { component: 'MediaGallery' };
  if (/时间轴|历程|成长|记录.*时间/.test(s)) return { component: 'Timeline', binding: 'life.records.query' };
  if (/日程|日历|安排|课程表/.test(s)) return { component: 'Calendar', binding: 'schedule.query' };
  if (/统计|趋势|分析|图表|油耗|消费/.test(s)) return { component: 'SmartChart', binding: 'stats.query' };
  if (/预算|进度|完成率|目标/.test(s)) return { component: 'ProgressDashboard', binding: 'stats.query' };
  if (/清单|任务|待办|采购|分工|打卡|计划/.test(s)) return { component: 'TaskBoard', binding: 'todo.query', actions: [{ actionId: 'toggle-task', capabilityId: 'todo.update', requiresApproval: true }] };
  if (/录入|填写|表单|记一笔|登记/.test(s)) return { component: 'DynamicForm', actions: [{ actionId: 'submit-record', capabilityId: 'module.record.create', requiresApproval: true }] };
  if (/对比|比较|选择方案/.test(s)) return { component: 'ComparisonCard' };
  if (/流程|步骤|审批/.test(s)) return { component: 'WorkflowPanel' };
  if (/编辑|管理.*记录|库存/.test(s)) return { component: 'DataEditor', binding: 'life.records.query' };
  if (/记录|查找|账单|饮食|体重/.test(s)) return { component: 'Timeline', binding: 'life.records.query' };
  return { component: 'InteractiveCard' };
}

export function composeFromProposal(proposal: SolutionProposal, platform: GenUiPlatform = 'android') {
  const selected = (proposal.features || []).filter((f) => f.selected);
  const nodes: GenUiNode[] = [
    { id: 'proposal', component: 'AiProposalPanel', props: { title: proposal.title, positioning: proposal.positioning, purpose: proposal.purpose || '', limitations: proposal.limitations || [] },
      actions: [{ actionId: 'confirm-proposal' }, { actionId: 'modify-proposal' }, { actionId: 'cancel-proposal' }] },
    ...selected.map((f, i) => {
      const m = componentFor(f.label);
      return { id: `f${i}-${f.id}`, component: m.component,
        props: { title: f.label, support: f.support, note: f.note || '' },
        binding: m.binding ? { source: m.binding } : undefined,
        actions: m.actions,
        state: f.support === 'unsupported' ? 'unsupported' : undefined } as GenUiNode;
    }),
    ...(proposal.features || []).filter((f) => !f.selected).map((f, i) => ({
      id: `off${i}-${f.id}`, component: 'InteractiveCard',
      props: { title: f.label, body: f.support === 'unsupported' ? '当前不支持，不会假装可用。' : '未选中，可在方案中重新加入。' },
      state: f.support === 'unsupported' ? 'unsupported' : 'disabled',
    } as GenUiNode)),
  ];
  const doc: GenUiDocument = {
    schemaVersion: '2.0.0', documentId: `genui-${Date.now()}`, title: proposal.title,
    layout: nodes.length > 4 ? 'two-column' : 'single', platform, nodes,
    permissions: [...new Set(nodes.flatMap((n) => (n.binding ? [n.binding.source] : [])))],
    fallback: 'text-summary',
  };
  return validateGenUi(doc, platform);
}

export function composeFromGoal(goal: string, featureLabels: string[], platform: GenUiPlatform = 'android') {
  const proposal: SolutionProposal = {
    title: goal.slice(0, 40) || '动态界面', positioning: `围绕「${goal}」组合生成`,
    scenarios: [], pages: [], flow: [], permissions: [], limitations: [],
    features: (featureLabels.length ? featureLabels : [goal]).map((label, i) => ({ id: `g${i}`, label, support: 'composable' as const, selected: true })),
  };
  return composeFromProposal(proposal, platform);
}
