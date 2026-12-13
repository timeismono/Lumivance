import { CAPABILITIES } from '../ai/capability-registry';

/** Honest platform capability declaration fed to the model. Never invent. */
export interface PlatformCapability {
  id: string; name: string;
  status: 'AVAILABLE' | 'COMPOSABLE' | 'PLANNED' | 'UNSUPPORTED' | 'BLOCKED';
  platforms: ('android' | 'iphone-pwa')[];
  sideEffect: boolean; requiresApproval: boolean; note: string;
}

export const PLATFORM_CAPABILITIES: PlatformCapability[] = [
  ...CAPABILITIES.map((c) => ({
    id: c.id, name: c.title, status: 'AVAILABLE' as const,
    platforms: ['android', 'iphone-pwa'] as ('android' | 'iphone-pwa')[],
    sideEffect: c.risk !== 'READ_ONLY' && c.risk !== 'LOW',
    requiresApproval: c.requiresApproval, note: c.description,
  })),
  { id: 'module.record.simple', name: '生成简单记录/打卡模块', status: 'AVAILABLE', platforms: ['android', 'iphone-pwa'], sideEffect: true, requiresApproval: true, note: 'Studio 候选经审批发布；字段/打卡计划' },
  { id: 'travel.atlas.globe', name: '旅行地球展示', status: 'COMPOSABLE', platforms: ['android', 'iphone-pwa'], sideEffect: false, requiresApproval: false, note: '地球双端可打开；照片仅 Android 本机，iPhone 读不到（该部分 BLOCKED），不得承诺 iPhone 照片展示' },
  { id: 'album.local', name: '记忆相册', status: 'AVAILABLE', platforms: ['android'], sideEffect: true, requiresApproval: false, note: '本机私有存储，不上传' },
  { id: 'voice.native', name: '原生语音对话', status: 'COMPOSABLE', platforms: ['android'], sideEffect: false, requiresApproval: false, note: '本地 ASR + 服务端 TTS；PWA 未接入' },
  { id: 'phone.call', name: '拨打电话', status: 'AVAILABLE', platforms: ['android'], sideEffect: true, requiresApproval: true, note: '号码不出设备；免确认需用户开启' },
  { id: 'phone.control', name: '无障碍手机操控', status: 'COMPOSABLE', platforms: ['android'], sideEffect: true, requiresApproval: true, note: '逐步审批；敏感应用只读' },
  { id: 'chart.dynamic', name: '动态图表', status: 'COMPOSABLE', platforms: ['android', 'iphone-pwa'], sideEffect: false, requiresApproval: false, note: '仅受控 UI Schema 统计卡' },
  { id: 'image.understand', name: 'AI 图片理解/生成', status: 'BLOCKED', platforms: [], sideEffect: false, requiresApproval: false, note: 'BLOCKED，不得承诺' },
  { id: 'biometric.pwa', name: 'PWA 生物识别', status: 'BLOCKED', platforms: [], sideEffect: false, requiresApproval: false, note: '未接入' },
  { id: 'code.arbitrary', name: '任意代码生成执行', status: 'UNSUPPORTED', platforms: [], sideEffect: true, requiresApproval: true, note: '禁止' },
  { id: 'payment', name: '支付', status: 'UNSUPPORTED', platforms: [], sideEffect: true, requiresApproval: true, note: 'paymentsEnabled=false' },
];

export function capabilityPromptBlock(): string {
  const lines = PLATFORM_CAPABILITIES.map(
    (c) => `- ${c.name}(${c.id}): ${c.status}, 平台=${c.platforms.join('/') || '无'}, 需确认=${c.requiresApproval ? '是' : '否'}。${c.note}`,
  );
  return [
    '你是 Lumivance 的私人智能助手 Lumi。以下是平台真实能力，禁止承诺 UNSUPPORTED/BLOCKED 的能力，COMPOSABLE/PLANNED 必须说明组合方式或尚未实现：',
    ...lines,
    '交流策略：简单问题直接答；问候、情绪表达和日常闲聊直接自然回应并给出内容，不要追问、不要以反问句结尾、不要把闲聊变成需求澄清；明确操作说明将进入确认；模糊复杂需求先问一个最能影响方案的问题，不要一次抛调查表；不重复问已知信息；区分用户明确要求、你的推测与建议，未经确认的假设不能当成用户偏好；不得虚假声称已执行。',
  ].join('\n');
}
