import { ChatService } from './chat.service';

// finish_reason=length must auto-continue once; a second length stop or a
// mid-stream break keeps the partial text and flags truncated=true.
// Mocks only; no real model call.
describe('ChatService truncated reply handling', () => {
  function makeService(legs: any[][]) {
    let call = 0;
    const ai: any = {
      streamChat: async function* () {
        const chunks = legs[Math.min(call++, legs.length - 1)];
        for (const c of chunks) {
          if (c instanceof Error) throw c;
          yield c;
        }
      },
      chat: jest.fn(async () => ({ content: '不应调用', model: 'm1' })),
    };
    const gateway: any = {
      decideRoute: () => ({ ok: true, selectedModel: 'm1', reason: 'test' }),
    };
    const memory: any = { context: () => ({ enabled: false, items: [] }) };
    const studio: any = { propose: () => { throw new Error('n/a'); } };
    return { svc: new ChatService(ai, gateway, memory, studio), ai };
  }

  async function collect(svc: ChatService, content: string) {
    const session = svc.create('u-trunc', 's-trunc');
    const events: any[] = [];
    for await (const e of svc.streamSend({
      sessionId: session.id, userId: 'u-trunc', spaceId: 's-trunc', content,
    })) events.push(e);
    return { session, events };
  }

  it('length stop auto-continues and completes full text', async () => {
    const { svc } = makeService([
      [{ delta: '前半' }, { finishReason: 'length' }, { done: true, model: 'm1' }],
      [{ delta: '后半' }, { finishReason: 'stop' }, { done: true, model: 'm1' }],
    ]);
    const { events } = await collect(svc, '写长文');
    const done = events.find((e) => e.event === 'response.completed');
    expect(done?.data?.message?.content).toBe('前半后半');
    expect(done?.data?.truncated).toBe(false);
  });

  it('second length stop keeps partial and flags truncated', async () => {
    const { svc } = makeService([
      [{ delta: '前半' }, { finishReason: 'length' }, { done: true, model: 'm1' }],
      [{ delta: '中段' }, { finishReason: 'length' }, { done: true, model: 'm1' }],
    ]);
    const { events } = await collect(svc, '写长文');
    const done = events.find((e) => e.event === 'response.completed');
    expect(done?.data?.message?.content).toBe('前半中段');
    expect(done?.data?.truncated).toBe(true);
  });

  it('fails once with MODEL_TIMEOUT when no visible text arrived', async () => {
    const { svc } = makeService([[new Error('stream_idle_timeout')]]);
    const { events } = await collect(svc, 'header timeout');
    const terminal = events.filter(e => ['response.completed', 'response.failed', 'response.cancelled'].includes(e.event));
    expect(terminal).toHaveLength(1);
    expect(terminal[0].data.code).toBe('MODEL_TIMEOUT');
  });

  it('mid-stream break keeps partial and flags truncated', async () => {
    const { svc } = makeService([
      [{ delta: '已生成' }, new Error('stream_idle_timeout')],
    ]);
    const { events } = await collect(svc, '写长文');
    expect(events.some((e) => e.event === 'response.failed')).toBe(false);
    const done = events.find((e) => e.event === 'response.completed');
    expect(done?.data?.message?.content).toBe('已生成');
    expect(done?.data?.truncated).toBe(true);
  });
});
