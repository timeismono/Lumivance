export type AiEnvConfig = {
  configured: boolean;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  models: string[];
};

export function loadAiEnv(): AiEnvConfig {
  const baseUrl = process.env.LUMIVANCE_AI_BASE_URL?.trim() ?? '';
  const apiKey = process.env.LUMIVANCE_AI_API_KEY?.trim() ?? '';
  const defaultModel =
    process.env.LUMIVANCE_AI_DEFAULT_MODEL?.trim() ?? 'MiniMax-M3.1-Flash';
  const models = (process.env.LUMIVANCE_AI_MODELS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    configured: process.env.LUMIVANCE_INTERNAL_MODEL_ENABLED === "true" && Boolean(baseUrl && apiKey),
    baseUrl,
    apiKey,
    defaultModel,
    models: models.length ? models : [defaultModel],
  };
}
