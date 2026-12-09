# 长期记忆（P19）

> 2026-12-09（Asia/Shanghai）

## 原则（PD-05）

- **默认关闭**；用户显式开启后才可写入
- 字段：内容、用途、敏感级、来源、状态（candidate / confirmed / revoked）
- 撤销后不得再进入检索与对话上下文
- 检索：结构化 + 全文包含匹配；**无向量检索**（可后置）

## API

- `GET /v1/memory/policy|settings|search|context`
- `PATCH /v1/memory/settings` `{ enabled }`
- `GET/POST /v1/memory` · `PATCH/DELETE /v1/memory/:id`
- 能力 `memory.write`：须开启 + 审批

## 对话注入

仅当 `enabled=true` 时，将 confirmed 片段作为独立 system 消息注入；关闭或已撤销则无。
