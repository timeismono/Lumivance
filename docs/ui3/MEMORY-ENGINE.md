# Memory Engine（U04-E）

## 分层

| 层 | 名称 | 说明 |
|---|---|---|
| A | Conversation History | 会话消息；非永久记忆 |
| B | User Records | 用户主动记录 |
| C | Personal Memory | 授权保存；默认可用于 AI |
| D | Retrieved Context | 当次检索结果 |
| E | External Sources | 明确授权外部数据 |

## 字段

`memoryId`, space/account, content, source, created/updated, auth status, sensitivity, `allowForAi`, `epistemic`（user_fact / user_preference / model_inference）, deleted/revoked。

## 规则

- 默认关闭长期记忆  
- AI 提议须用户确认  
- 删除/撤销后不得再注入  
- `model_inference` 不自动进入上下文  
- Embedding / pgvector：评估可选；U04 不强制独立向量库  

API：`/v1/memory/*` · 上下文预览：`/v1/ai/context/preview`
