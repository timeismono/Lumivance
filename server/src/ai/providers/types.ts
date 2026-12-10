export type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

export type ChatResult = {
  id: string;
  model: string;
  content: string;
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
  raw: unknown;
};

export type StreamChunk = {
  delta?: string;
  model?: string;
  done?: boolean;
};

export type ProviderAdapter = {
  kind: string;
  chat(params: {
    messages: ChatMessage[];
    model?: string;
    maxTokens?: number;
    temperature?: number;
    signal?: AbortSignal;
  }): Promise<ChatResult>;
  streamChat(params: {
    messages: ChatMessage[];
    model?: string;
    maxTokens?: number;
    temperature?: number;
    signal?: AbortSignal;
  }): AsyncGenerator<StreamChunk>;
};
