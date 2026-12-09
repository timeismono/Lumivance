# P19 — 长期记忆治理

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS**（结构化+全文；默认可关；无向量）

## 交付

| 项 | 状态 |
|---|---|
| 默认 `enabled=false` | 是 |
| 关闭时写入 → `MEMORY_DISABLED` | 是 |
| 开启后 CRUD / 纠正 / 撤销 | 是 |
| 检索排除 revoked | 是 |
| `GET /v1/memory/context` 供对话注入 | 是 |
| Chat 仅在开启时注入 confirmed | 是 |
| `memory.write` 能力需审批+开启 | 是 |
| Android 记忆治理 UI | 是 |
| 向量检索 | 未做（诚实裁剪） |

## 证据

```text
jest memory.store → pass
nest build → ok
冒烟：默认关写失败；开启写入；撤销后 search/context 不含该项
```

## 未宣称

Embedding / 向量库 / 跨设备记忆同步。
