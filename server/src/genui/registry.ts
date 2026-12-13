/** H03 Component Registry: model may only compose registered components. */
export type GenUiPlatform = 'android' | 'iphone-pwa';
export interface ComponentDef {
  componentId: string; componentVersion: string; componentType: string;
  displayName: string; description: string;
  propsSchema: Record<string, unknown>; dataSchema: Record<string, unknown>;
  interactionSchema: Record<string, unknown>;
  supportedPlatforms: GenUiPlatform[]; requiredCapabilities: string[];
  permissionRequirements: string[]; stateDefinition: string[];
  loadingState: string; emptyState: string; errorState: string;
  fallbackBehavior: string; accessibility: string; performanceBudget: string;
}
const both: GenUiPlatform[] = ['android', 'iphone-pwa'];
function def(p: Partial<ComponentDef> & Pick<ComponentDef, 'componentId' | 'displayName' | 'description'>): ComponentDef {
  return {
    componentVersion: '2.0.0', componentType: p.componentId,
    propsSchema: { type: 'object' }, dataSchema: { type: 'object' },
    interactionSchema: { type: 'object' }, supportedPlatforms: both,
    requiredCapabilities: [], permissionRequirements: [],
    stateDefinition: ['loading', 'ready', 'empty', 'error', 'offline', 'disabled', 'permission-required', 'unsupported', 'partial'],
    loadingState: 'skeleton', emptyState: 'empty-note', errorState: 'error-retry',
    fallbackBehavior: 'downgrade-to-interactive-card',
    accessibility: 'min-touch-48dp, aria-labels, contrast>=4.5',
    performanceBudget: 'render<16ms, no unbounded lists (max 50 rows)',
    ...p,
  } as ComponentDef;
}
export const COMPONENT_REGISTRY: ComponentDef[] = [
  def({ componentId: 'InteractiveCard', displayName: '交互卡片', description: '标题/正文/可选动作的液态玻璃卡片', interactionSchema: { actions: ['tap', 'expand', 'collapse'] } }),
  def({ componentId: 'DynamicForm', displayName: '动态表单', description: '受控字段录入，提交走 Action Gateway', propsSchema: { fields: 'array<{key,label,kind:text|number|date|select,required}>' }, interactionSchema: { actions: ['edit', 'submit', 'reset'] } }),
  def({ componentId: 'SmartChart', displayName: '智能图表', description: '柱状/折线随真实绑定数据更新', dataSchema: { series: 'array<{label,value:number}>' }, requiredCapabilities: ['stats.query'] }),
  def({ componentId: 'Timeline', displayName: '时间轴', description: '纵向事件流，可展开详情', dataSchema: { items: 'array<{at,title,detail?}>' } }),
  def({ componentId: 'Calendar', displayName: '日历', description: '读取真实日程并按日展示', requiredCapabilities: ['schedule.query'], permissionRequirements: ['schedule:read'] }),
  def({ componentId: 'MediaGallery', displayName: '媒体画廊', description: '授权媒体网格；无授权显式空状态', permissionRequirements: ['media:read'], fallbackBehavior: 'empty-note-with-platform-reason' }),
  def({ componentId: 'TaskBoard', displayName: '任务板', description: '真实修改任务状态（待办/进行中/完成）', requiredCapabilities: ['todo.query', 'todo.update'], interactionSchema: { actions: ['toggle', 'filter', 'search', 'sort'] } }),
  def({ componentId: 'ProgressDashboard', displayName: '进度看板', description: '进度环/条与关键指标', dataSchema: { metrics: 'array<{label,value,max}>' } }),
  def({ componentId: 'ComparisonCard', displayName: '对比卡片', description: '方案并排对比与选择', interactionSchema: { actions: ['select'] } }),
  def({ componentId: 'AiProposalPanel', displayName: 'AI 方案面板', description: '方案预览：确认/修改/取消，确认不等于写入授权', interactionSchema: { actions: ['confirm', 'modify', 'cancel'] } }),
  def({ componentId: 'WorkflowPanel', displayName: '流程面板', description: '多步流程状态与逐步确认', interactionSchema: { actions: ['advance', 'back'] } }),
  def({ componentId: 'DataEditor', displayName: '数据编辑器', description: '记录列表编辑/删除/撤销，副作用走网关审批', interactionSchema: { actions: ['edit', 'delete', 'undo', 'refresh'] } }),
];
export const COMPONENT_IDS = new Set(COMPONENT_REGISTRY.map((c) => c.componentId));
export function getComponent(id: string) { return COMPONENT_REGISTRY.find((c) => c.componentId === id); }
