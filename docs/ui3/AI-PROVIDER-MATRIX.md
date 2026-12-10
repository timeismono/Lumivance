# Lumivance · AI Provider Capability Matrix（U04）

> 基线 HEAD：`44e2f4c` · 分支：`feature/u04-lumi-intelligence-engine`  
> 状态口径：`IMPLEMENTED` / `PARTIAL` / `MISSING` / `BLOCKED`  
> 规则：不得按模型名臆测能力；未实测不得标 verified。

## 1. 工程既有能力（开发前审计）

| 领域 | 状态 | 说明 |
|---|---|---|
| OpenAI Compatible Adapter | IMPLEMENTED | `server/src/ai/openai-compatible.adapter.ts` chat + SSE stream |
| 环境变量网关（love-study） | IMPLEMENTED | `LUMIVANCE_AI_*`；密钥在 `server/.env`（gitignore） |
| 模型注册表 | PARTIAL | 7 模型白名单；仅 `MiniMax-M3.1-Flash` ping 验证；模态仅 text |
| 路由 / 权重 | PARTIAL | 确定性路由已有；权重不可伪装成智能调度 |
| Capability / Tool Gateway | IMPLEMENTED | 审批令牌 + 审计；todo/finance/health/memory 等 |
| Chat 会话 API | PARTIAL | CRUD + SSE；进程内 Map，重启丢失 |
| Memory | PARTIAL | 文件仓 + 默认关闭；无向量检索 |
| UI Schema | PARTIAL | v0.1.0 校验；Living Shell 未渲染 |
| Multimodal | BLOCKED | 上游 404 → `PROVIDER_UNSUPPORTED` |
| Anthropic / Gemini 原生协议 | MISSING | |
| Ollama 本地可信接入 | MISSING | |
| 用户 Provider / Key 凭证仓 | MISSING → U04-A | 禁止 Web localStorage |
| SSRF Base URL 校验 | MISSING → U04-A | |
| 成本账本 | PARTIAL → U04-A | 仅回传 usage |
| Android 流式对话 UI | MISSING → U04-B | |
| ASR / TTS / 真实 RMS | MISSING → U04-C | VoiceSession stub |
| 附件选择器 | MISSING → U04-D | |
| Living Generative UI | MISSING → U04-D | |
| Context Engine 预算 | PARTIAL → U04-E | 固定截断 + memory 注入 |
| Agent / Studio 完整系统 | PARTIAL | **U04 不扩展为 U05** |

## 2. Provider 接入矩阵（U04）

| Provider | Adapter | E2E 文本 | 流式 | 工具 | 视觉 | 语音 | Embedding | 状态 |
|---|---|---|---|---|---|---|---|---|
| OpenAI Compatible（love-study） | `openai_compatible` | PASS（既有） | PARTIAL→测 | unknown | BLOCKED | BLOCKED | MISSING | **首版真实 Provider** |
| OpenAI 官方 | `openai_compatible` | 配置后可测 | 同左 | 按实测 | 按实测 | n/a | 按实测 | Adapter 复用；未默认密钥 |
| Anthropic | `anthropic` | Adapter 已接 | SSE/messages | unknown | unknown | n/a | n/a | 无密钥则 BLOCKED |
| DeepSeek | `openai_compatible` | 经兼容网关 | 同左 | unknown | n/a | n/a | n/a | 需用户配置 |
| MiniMax | `openai_compatible` | 经 love-study | 同左 | unknown | BLOCKED | BLOCKED | n/a | 默认模型已验证 |
| Google Gemini | `openai_compatible`* | 仅当兼容中转可用 | — | — | — | — | — | 原生协议 **MISSING**；中转 PARTIAL |
| Ollama 本地 | `ollama` | 需本机服务 | 支持 | 有限 | 按模型 | n/a | 按模型 | 仅 loopback + 显式信任 |
| 自定义中转站 | `openai_compatible` | 配置后 | 同左 | 按实测 | 按实测 | — | — | **强制 SSRF 校验** |

\* Gemini 原生 REST 未实现；若用户提供 OpenAI 兼容中转，可按兼容协议接入，能力不得自动假定。

## 3. 默认模型能力声明策略

- `candidate`：白名单出现，未成功调用。  
- `verified`：真实 ping/chat 成功。  
- `failed`：调用失败。  
- `disabled`：用户或管理员停用。  
- `blocked`：上游明确不支持或无密钥。

字段见 `AI-MODEL-GATEWAY.md`。

## 4. 密钥与安全

| 项 | 要求 | U04 实现 |
|---|---|---|
| Web localStorage | 禁止存 API Key | 遵守 |
| Git / 明文日志 | 禁止 | 脱敏审计 |
| 服务端凭证仓 | 加密落盘 | `ai/credential-vault.ts` |
| 自定义 URL | SSRF 防护 | `ai/url-safety.ts` |
| 备用模型转发 | 须用户知情授权 | 路由不静默切换 Provider |

## 5. BLOCKED 清单（动态）

| ID | 项 | 原因 |
|---|---|---|
| B-MM-IMG | 图像生成 | love-study 返回 404 |
| B-MM-VISION | 视觉理解 | 同上，直至实测 PASS |
| B-MM-ASR-REMOTE | 远程 ASR | 上游未验证 |
| B-ANTHROPIC-KEY | Anthropic E2E | 无授权密钥则不可调用 |
| B-MUMU-MIC | MuMu 宿主麦 | 若无法可靠传麦 → 真机验收 |

更新以 `docs/ui3/evidence/u04/` 实测为准。
