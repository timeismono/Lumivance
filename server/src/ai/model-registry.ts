export type ModelCapability = {
  id: string;
  provider: 'love-study-openai-compatible';
  modalities: Array<'text'>;
  streaming: 'unknown' | 'supported' | 'unsupported';
  verifiedAt?: string;
  status: 'candidate' | 'verified' | 'failed' | 'disabled';
  notes?: string;
};

/** Allowlist reported by gateway permission_error (2026-12-08). */
export const GATEWAY_ALLOWLIST: string[] = [
  'MiniMax-M3.1-Flash',
  'MiniMax-M4',
  'GLM-5.3',
  'GLM-5.3-FLASH',
  'GLM-5.4',
  'deepseek-v4.1-flash',
  'kimi-k3.1-pro',
];

export function buildInitialRegistry(): ModelCapability[] {
  return GATEWAY_ALLOWLIST.map((id) => ({
    id,
    provider: 'love-study-openai-compatible',
    modalities: ['text'],
    streaming: 'unknown',
    status: 'candidate',
    notes: 'ID from gateway allowlist message; pending successful chat call',
  }));
}
