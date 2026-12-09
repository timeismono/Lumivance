import { proposeFromRequirement } from './studio.propose';

describe('proposeFromRequirement', () => {
  it('builds a fishing log candidate', () => {
    const result = proposeFromRequirement('帮我做一个钓鱼日志模块，记录钓点和鱼种');
    expect(result.ok).toBe(true);
    expect(result.candidate?.testOnly).toBe(true);
    expect(result.candidate?.id).toBe('personal.fishing_log');
    expect(result.candidate?.fields.some((f) => f.id === 'location')).toBe(true);
    expect(result.disclaimer).toMatch(/审批发布/);
  });

  it('rejects code/shell style requests', () => {
    const result = proposeFromRequirement('做一个能执行任意代码和 shell 的模块');
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('forbidden_capability_request');
  });

  it('rejects external agent market / wasm style requests (P26)', () => {
    const market = proposeFromRequirement('接入外部 Agent 市场插件');
    expect(market.ok).toBe(false);
    const wasm = proposeFromRequirement('用 wasm 沙箱跑用户脚本');
    expect(wasm.ok).toBe(false);
  });
});
