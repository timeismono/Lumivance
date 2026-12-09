# P25 — Agent Runtime 与有限预授权

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS** · tag **v0.9.0**

## 交付

- Agent Runtime：`/v1/agent`（policy / preauth / runs / tick / cancel）
- 晨间简报确定性计划（`safe.query.status` → `todo.suggest` → 可选 `todo.create`）
- `limited_preauth`：grant + 非高风险 + 预算内可跳过逐次 token
- 高风险（finance / health / memory.write / publish）**永不**自动执行
- Android「助手 / 我的」Agent 面板（本地策略演示）
- PD-08：默认仍为建议 + 逐次审批；有限预授权为显式可选

## 证据

```text
jest agent.service + capability-gateway → pass
冒烟：guest → preauth → morning-brief(+todo) → tick completed；无 grant 时 paused；high-risk 仍 needs_approval
```

## 未宣称

全自动开放域 Agent、任意工具调用、无人值守高风险操作。
