import { OpenAiCompatibleAdapter } from './openai-compatible.adapter';

describe('OpenAiCompatibleAdapter', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('parses chat completion payload', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'chatcmpl_test',
        model: 'MiniMax-M3.1-Flash',
        choices: [{ message: { content: 'ok' } }],
        usage: { prompt_tokens: 3, completion_tokens: 1, total_tokens: 4 },
      }),
    }) as unknown as typeof fetch;

    const adapter = new OpenAiCompatibleAdapter({
      baseUrl: 'https://example.test/v1',
      apiKey: 'test-key',
      defaultModel: 'MiniMax-M3.1-Flash',
    });

    const result = await adapter.chat({
      messages: [{ role: 'user', content: 'hi' }],
    });

    expect(result.content).toBe('ok');
    expect(result.usage?.totalTokens).toBe(4);
    expect(global.fetch).toHaveBeenCalled();
  });
});
