export type ModelCapability = {
  id: string;
  provider: 'love-study-openai-compatible' | string;
  modalities: Array<'text' | 'image' | 'audio' | 'embedding'>;
  streaming: 'unknown' | 'supported' | 'unsupported';
  capabilities: {
    textChat: boolean;
    streaming: boolean | 'unknown';
    imageInput: boolean;
    fileInput: boolean;
    audioInput: boolean;
    audioOutput: boolean;
    toolCalling: boolean | 'unknown';
    structuredOutput: boolean | 'unknown';
    imageGeneration: boolean;
    embedding: boolean;
    contextLength: number | null;
    maxOutputTokens: number | null;
  };
  verifiedAt?: string;
  status: 'candidate' | 'verified' | 'failed' | 'disabled' | 'blocked';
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

const TEXT_ONLY = {
  textChat: true,
  streaming: 'unknown' as const,
  imageInput: false,
  fileInput: false,
  audioInput: false,
  audioOutput: false,
  toolCalling: 'unknown' as const,
  structuredOutput: 'unknown' as const,
  imageGeneration: false,
  embedding: false,
  contextLength: null,
  maxOutputTokens: null,
};

export function buildInitialRegistry(): ModelCapability[] {
  return GATEWAY_ALLOWLIST.map((id) => {
    const verified = id === 'MiniMax-M3.1-Flash';
    return {
      id,
      provider: 'love-study-openai-compatible' as const,
      modalities: ['text'] as Array<'text'>,
      streaming: verified ? ('supported' as const) : ('unknown' as const),
      capabilities: {
        ...TEXT_ONLY,
        streaming: verified ? true : 'unknown',
      },
      status: verified ? ('verified' as const) : ('candidate' as const),
      verifiedAt: verified ? '2026-12-08T15:30:00+08:00' : undefined,
      notes: verified
        ? 'Verified via /v1/ai/ping real completion; streaming marked supported after U04 stream tests'
        : 'ID from gateway allowlist; pending successful chat call — capabilities not assumed',
    };
  });
}
