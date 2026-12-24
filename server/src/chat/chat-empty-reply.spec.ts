import * as store from './chat.store';
import { ChatService } from './chat.service';

// Empty upstream stream must retry once (non-stream) and never persist an
// empty assistant bubble. Mocks only; no real model call.
describe('ChatService empty reply handling', () => {
  function makeService(streamChunks: any[], retryContent: string) {
    const ai: any = {
      streamChat: async function* () {
        for (const c of streamChunks) yield c;
      },
      chat: jest.fn(async () => ({ content: retryContent, model: 'm1' })),
    };
    const gateway: any = {
      decideRoute: () => ({ ok: true, selectedModel: 'm1', reason: 'test' }),
    };
    const memory: any = { context: () => ({ enabled: false, items: [] }) };
    const studio: any = { propose: () => { throw new Error('n/a'); } };
    return { svc: new ChatService(ai, gateway, memory, studio), ai };
  }

  async function collect(svc: ChatService, content: string) {
    const session = svc.create('u-empty', 's-empty');
    const events: any[] = [];
    for await (const e of svc.streamSend({
      sessionId: session.id, userId: 'u-empty', spaceId: 's-empty', content,
    })) events.push(e);
    return { session, events };
  }

  it('routes a focus brief to the provider without unrelated template cards or tool suggestions', async () => {
    const { svc, ai } = makeService([{ done: true, model: 'm1' }], '- 10 分钟 · 检查预算');
    const { events } = await collect(svc, '【行动规划】目标：周末预算与学习计划，提醒我：复习');
    expect(ai.chat).toHaveBeenCalledTimes(1);
    expect(events.find(e => e.event === 'response.completed')?.data.message.content).toBe('- 10 分钟 · 检查预算');
    expect(events.some(e => ['response.artifact.created', 'response.tool.started'].includes(e.event))).toBe(false);
  });

  it('reasoning-only stream retries non-stream and completes with text', async () => {
    const { svc, ai } = makeService(
      [{ reasoningOnly: true }, { done: true, model: 'm1' }], '重试成功',
    );
    const { events } = await collect(svc, '你好');
    expect(ai.chat).toHaveBeenCalledTimes(1);
    const done = events.find((e) => e.event === 'response.completed');
    expect(done?.data?.message?.content).toBe('重试成功');
  });

  it('still-empty after retry fails with EMPTY_REPLY, no empty bubble', async () => {
    const { svc } = makeService([{ done: true, model: 'm1' }], '  ');
    const { session, events } = await collect(svc, '你好');
    const failed = events.find((e) => e.event === 'response.failed');
    expect(failed?.data?.code).toBe('EMPTY_REPLY');
    expect(events.some((e) => e.event === 'response.completed')).toBe(false);
    const stored = svc.get(session.id, 'u-empty', 's-empty');
    expect(stored.messages.some((m) => m.role === 'assistant' && !m.content.trim())).toBe(false);
  });

  it('retains early short turns through a twenty-turn conversation', async () => {
    const { svc, ai } = makeService([{ done: true, model: 'm1' }], 'OK');
    const session = svc.create('history-owner', 'history-space');
    for (let i = 0; i < 20; i++) {
      for await (const _event of svc.streamSend({
        sessionId: session.id, userId: 'history-owner', spaceId: 'history-space',
        content: i === 0 ? 'Remember CEDAR' : 'Continue the plan',
      })) { /* consume the full response before starting the next turn */ }
    }
    expect(JSON.stringify(ai.chat.mock.calls.at(-1))).toContain('Remember CEDAR');
  });

  it('emits failed after assistant persistence fails and preserves the prior history', async () => {
    const { svc } = makeService([{ delta: 'visible' }, { done: true, model: 'm1' }], '');
    const append = store.appendMessage;
    const spy = jest.spyOn(store, 'appendMessage').mockImplementation((...args) => {
      if (args[3].role === 'assistant') throw new Error('simulated storage failure');
      return append(...args);
    });
    try {
      const { events, session } = await collect(svc, 'test storage');
      expect(events.at(-1)?.data.code).toBe('CHAT_SAVE_FAILED');
      expect(events.some(e => e.event === 'response.completed')).toBe(false);
      expect(svc.get(session.id, 'u-empty', 's-empty').messages.at(-1)?.role).toBe('user');
    } finally {
      spy.mockRestore();
    }
  });

  it('normal stream does not retry', async () => {
    const { svc, ai } = makeService(
      [{ delta: '正常' }, { done: true, model: 'm1' }], '不应调用',
    );
    const { events } = await collect(svc, '你好');
    expect(ai.chat).not.toHaveBeenCalled();
    const done = events.find((e) => e.event === 'response.completed');
    expect(done?.data?.message?.content).toBe('正常');
  });
});
