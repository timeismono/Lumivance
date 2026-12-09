# P26 — 高级扩展与外部互通（研究）

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS（边界验证）** · E4 = **DEFERRED** · 非版本里程碑

## 交付

- 研究结论：`docs/research/P26-E4-BOUNDARY.md`
- `GET /v1/extensions/policy` · `POST /v1/extensions/validate`（失败关闭）
- Studio / Android 拒绝对 WASM、外部 Agent 市场、远程代码等需求
- 威胁模型与 ADR-005 标注 DEFERRED

## 证据

```text
jest e4-boundary + studio.propose → pass
冒烟：policy e4Status=DEFERRED；validate E4 kinds deny；declarative allow
```

## 未宣称

任意代码沙箱可用、外部 Agent 市场上线、不可信 MCP 全面开放。
