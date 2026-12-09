/**
 * P26 — E4 / external interop boundary.
 * Declarative E3 remains the only personal extension path for v1.0.
 */

export const E4_STATUS = 'DEFERRED' as const;

export type ExtensionKind =
  | 'declarative_module_schema' // E3 — allowed
  | 'inline_javascript'
  | 'remote_code_bundle'
  | 'wasm_sandbox'
  | 'shell_bridge'
  | 'external_agent_market'
  | 'untrusted_mcp_tools';

export type BoundaryVerdict = {
  ok: boolean;
  kind: ExtensionKind | 'unknown';
  decision: 'allow' | 'deny';
  reason: string;
  e4Status: typeof E4_STATUS;
};

const DENY_PATTERNS: Array<{ kind: ExtensionKind; re: RegExp; reason: string }> =
  [
    {
      kind: 'inline_javascript',
      re: /\b(eval|Function\(|new\s+Function|javascript:|vm\.run)/i,
      reason: 'inline_js_forbidden',
    },
    {
      kind: 'remote_code_bundle',
      re: /(download.*(code|bundle)|远程.*代码|安装.*插件包|codeUrl|bundleUrl)/i,
      reason: 'remote_code_forbidden',
    },
    {
      kind: 'wasm_sandbox',
      re: /\b(wasm|webassembly)\b/i,
      reason: 'wasm_not_v1',
    },
    {
      kind: 'shell_bridge',
      re: /\b(shell\.exec|powershell|cmd\.exe|bash\s+-c)\b/i,
      reason: 'shell_bridge_forbidden',
    },
    {
      kind: 'external_agent_market',
      re: /(外部.?agent|agent.?市场|第三方.?智能体|marketplace.*agent)/i,
      reason: 'external_agent_market_deferred',
    },
    {
      kind: 'untrusted_mcp_tools',
      re: /(任意.?mcp|untrusted.?mcp|开放.?工具.?协议)/i,
      reason: 'untrusted_mcp_deferred',
    },
  ];

export function policy() {
  return {
    stage: 'P26 E4 boundary research',
    e4Status: E4_STATUS,
    v1Allowed: ['declarative_module_schema'] as ExtensionKind[],
    deferred: [
      'inline_javascript',
      'remote_code_bundle',
      'wasm_sandbox',
      'shell_bridge',
      'external_agent_market',
      'untrusted_mcp_tools',
    ] as ExtensionKind[],
    notes: [
      'E3 declarative module-schema remains the only personal extension path for v1.0',
      'No download-and-execute, no JS/WASM sandbox as a security boundary',
      'External agent marketplace and untrusted MCP are research-only until threat model + compliance',
      'P26 is not a v1.0 release gate (ROADMAP)',
    ],
  };
}

/** Validate a proposed extension payload or free-text requirement. */
export function validateExtension(input: {
  kind?: string;
  requirement?: string;
  payload?: Record<string, unknown>;
}): BoundaryVerdict {
  const kind = (input.kind ?? 'unknown') as ExtensionKind | 'unknown';
  const blob = [
    input.requirement ?? '',
    JSON.stringify(input.payload ?? {}),
    kind,
  ].join('\n');

  if (kind === 'declarative_module_schema') {
    // Still scan for smuggled code fields
    if (
      input.payload &&
      ('code' in input.payload ||
        'script' in input.payload ||
        'wasm' in input.payload ||
        'entrypoint' in input.payload)
    ) {
      return {
        ok: false,
        kind,
        decision: 'deny',
        reason: 'code_fields_forbidden_in_e3',
        e4Status: E4_STATUS,
      };
    }
    for (const rule of DENY_PATTERNS) {
      if (rule.re.test(blob)) {
        return {
          ok: false,
          kind: rule.kind,
          decision: 'deny',
          reason: rule.reason,
          e4Status: E4_STATUS,
        };
      }
    }
    return {
      ok: true,
      kind: 'declarative_module_schema',
      decision: 'allow',
      reason: 'e3_declarative_ok',
      e4Status: E4_STATUS,
    };
  }

  if (
    kind !== 'unknown' &&
    [
      'inline_javascript',
      'remote_code_bundle',
      'wasm_sandbox',
      'shell_bridge',
      'external_agent_market',
      'untrusted_mcp_tools',
    ].includes(kind)
  ) {
    return {
      ok: false,
      kind,
      decision: 'deny',
      reason: 'e4_deferred_for_v1',
      e4Status: E4_STATUS,
    };
  }

  for (const rule of DENY_PATTERNS) {
    if (rule.re.test(blob)) {
      return {
        ok: false,
        kind: rule.kind,
        decision: 'deny',
        reason: rule.reason,
        e4Status: E4_STATUS,
      };
    }
  }

  // Unknown kinds without deny markers still denied — fail closed
  return {
    ok: false,
    kind: 'unknown',
    decision: 'deny',
    reason: 'unknown_extension_fail_closed',
    e4Status: E4_STATUS,
  };
}
