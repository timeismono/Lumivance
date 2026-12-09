import { policy, validateExtension } from './e4-boundary';

describe('E4 boundary (P26)', () => {
  it('defers E4 and only allows declarative E3 in policy', () => {
    const p = policy();
    expect(p.e4Status).toBe('DEFERRED');
    expect(p.v1Allowed).toEqual(['declarative_module_schema']);
    expect(p.deferred).toContain('external_agent_market');
  });

  it('allows clean declarative module schema', () => {
    const v = validateExtension({
      kind: 'declarative_module_schema',
      requirement: '做一个钓鱼日志',
      payload: { id: 'personal.fishing_log', actions: ['record.create'] },
    });
    expect(v.ok).toBe(true);
    expect(v.decision).toBe('allow');
  });

  it('denies code fields smuggled into E3', () => {
    const v = validateExtension({
      kind: 'declarative_module_schema',
      payload: { id: 'personal.x', code: 'console.log(1)' },
    });
    expect(v.ok).toBe(false);
    expect(v.reason).toBe('code_fields_forbidden_in_e3');
  });

  it('denies each deferred E4 kind explicitly', () => {
    for (const kind of [
      'inline_javascript',
      'remote_code_bundle',
      'wasm_sandbox',
      'shell_bridge',
      'external_agent_market',
      'untrusted_mcp_tools',
    ] as const) {
      const v = validateExtension({ kind });
      expect(v.ok).toBe(false);
      expect(v.reason).toBe('e4_deferred_for_v1');
    }
  });

  it('fail-closes unknown kinds', () => {
    const v = validateExtension({ kind: 'mystery_plugin' });
    expect(v.ok).toBe(false);
    expect(v.reason).toBe('unknown_extension_fail_closed');
  });

  it('detects shell / remote code / agent market in free text', () => {
    expect(
      validateExtension({ requirement: '挂一个 shell.exec 桥' }).reason,
    ).toBe('shell_bridge_forbidden');
    expect(
      validateExtension({ requirement: '从远程下载代码包执行' }).reason,
    ).toBe('remote_code_forbidden');
    expect(
      validateExtension({ requirement: '接入外部 Agent 市场' }).reason,
    ).toBe('external_agent_market_deferred');
  });
});
