# AI Model Gateway（U04-A）

## 目标

统一 Provider Adapter、能力声明、确定性路由、凭证仓、SSRF 校验与用量账本。

## 组件

| 模块 | 路径 |
|---|---|
| OpenAI Compatible | `server/src/ai/openai-compatible.adapter.ts` |
| Anthropic | `server/src/ai/providers/anthropic.adapter.ts` |
| Ollama（loopback） | `server/src/ai/providers/ollama.adapter.ts` |
| URL 安全 | `server/src/ai/url-safety.ts` |
| 凭证仓 | `server/src/ai/credential-vault.ts` |
| 用量账本 | `server/src/ai/usage-ledger.ts` |
| 模型中心 API | `server/src/ai/model-center.controller.ts` |
| 路由 | `resolveRoute`：显式模型 → 用户 default → system.env → 用户 fallback |

## API（需登录）

- `GET/POST /v1/ai/center/providers`
- `POST /v1/ai/center/providers/:id/test`
- `POST /v1/ai/center/providers/:id/models/fetch`
- `GET/POST /v1/ai/center/models`
- `POST /v1/ai/center/models/:id/role`
- `GET /v1/ai/center/usage`
- `POST /v1/ai/center/budget`
- `GET|POST /v1/ai/center/route`

密钥仅服务端 AES-256-GCM 加密落盘（`data/ai-vault/`），永不进入 Web localStorage / HostBridge 回传。

## 系统 Provider

`system.env` 读取 `LUMIVANCE_AI_*`。无密钥时标记 `AI_NOT_CONFIGURED`，不伪造调用。

## 禁止

- 静默把私人请求转发到未授权备用服务商。  
- 按模型名假定视觉/工具/Embedding 能力。  
- 擅自购买/充值付费 API。
