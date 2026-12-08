# Lumivance · MODEL-MATRIX（P10）

> 验证日期：2026-12-08（Asia/Shanghai）  
> 网关：`https://token.love-study.cn/v1`（OpenAI Chat Completions 兼容）  
> 密钥：仅存 `server/.env`（gitignored）

## 允许模型（网关白名单）

MiniMax-M3.1-Flash · MiniMax-M4 · GLM-5.3 · GLM-5.3-FLASH · GLM-5.4 · deepseek-v4.1-flash · kimi-k3.1-pro

## 实测

| 模型 | 文本对话 | 流式 | 工具调用 | 结果 | 证据 |
|---|---|---|---|---|---|
| MiniMax-M3.1-Flash | **PASS** | 未测 | 未测 | verified | `POST /v1/ai/ping` → `content=ok`，usage totalTokens=395 |
| MiniMax-M4 | 未测 | 未测 | 未测 | candidate | |
| GLM-5.3 | 未测 | 未测 | 未测 | candidate | |
| GLM-5.3-FLASH | 未测 | 未测 | 未测 | candidate | |
| GLM-5.4 | 未测 | 未测 | 未测 | candidate | |
| deepseek-v4.1-flash | 未测 | 未测 | 未测 | candidate | |
| kimi-k3.1-pro | 未测 | 未测 | 未测 | candidate | |

## 本地启动

```powershell
cd D:\Lumivance\server
npm run build
npm run start:prod
Invoke-RestMethod -Method Post http://127.0.0.1:3000/v1/ai/ping
```

注意：必须先 `start:prod`，否则会出现「无法连接到远程服务器」。
