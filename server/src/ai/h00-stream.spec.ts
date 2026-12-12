import { OpenAiCompatibleAdapter } from './openai-compatible.adapter';

describe('provider stream termination', () => {
  afterEach(() => jest.restoreAllMocks());
  const adapter = new OpenAiCompatibleAdapter({ baseUrl: 'https://example.invalid', apiKey: 'fixture', defaultModel: 'fixture' });
  async function read(body: string) {
    jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body));
    const events = [];
    for await (const event of adapter.streamChat({ messages: [] })) events.push(event);
    return events;
  }
  it('reads the final unterminated data line', async () => {
    const events = await read('data: {"choices":[{"delta":{"content":"你好"},"finish_reason":"stop"}]}');
    expect(events[0].delta).toBe('你好');
  });
  it('rejects EOF without a completion marker', async () => {
    await expect(read('data: {"choices":[{"delta":{"content":"部分"}}]}\n')).rejects.toThrow('upstream_incomplete_stream');
  });
});
