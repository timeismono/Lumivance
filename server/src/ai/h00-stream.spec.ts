import { OpenAiCompatibleAdapter } from './openai-compatible.adapter';

describe('provider stream termination', () => {
  afterEach(() => jest.restoreAllMocks());
  const adapter = new OpenAiCompatibleAdapter({ baseUrl: 'https://example.invalid', apiKey: 'fixture', defaultModel: 'fixture' });
  async function read(body: string | ReadableStream<Uint8Array>) {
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
  it('decodes split UTF-8, multiline data, CRLF and heartbeats', async () => {
    const bytes = new TextEncoder().encode(': heartbeat\r\ndata: {"choices":[\r\ndata: {"delta":{"content":"周末🌱"}}]}\r\n\r\ndata: [DONE]');
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    });
    expect(await read(stream)).toEqual([
      {delta: '周末🌱', model:'fixture'}, {done:true, model:'fixture'},
    ]);
  });
  it.each(['data: broken\n\n', 'data: {"error":{"code":"unknown"}}\n'])('rejects invalid or upstream error frames', async body => {
    await expect(read(body)).rejects.toThrow('PROVIDER_PROTOCOL_ERROR');
  });
});
