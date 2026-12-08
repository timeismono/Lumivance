# Lumivance · MODEL-MATRIX（P10）

> 验证日期：2026-12-08（Asia/Shanghai）  
> 网关：`https://token.love-study.cn/v1`（OpenAI Chat Completions 兼容）  
> 密钥：仅存 `server/.env`（gitignored）；**勿写入仓库/聊天**

## 网关回报的允许模型

来源：错误模型请求返回的 `permission_error` 原文：

- MiniMax-M3.1-Flash  
- MiniMax-M4  
- GLM-5.3  
- GLM-5.3-FLASH  
- GLM-5.4  
- deepseek-v4.1-flash  
- kimi-k3.1-pro  

## 实测状态

| 模型 | 文本对话 | 流式 | 工具调用 | 结果 |
|---|---|---|---|---|
| MiniMax-M3.1-Flash | 待成功 ping | 未测 | 未测 | BLOCKED（截图 Key OCR 不稳定） |
| MiniMax-M4 | 待成功 ping | 未测 | 未测 | BLOCKED |
| GLM-5.3 | 待成功 ping | 未测 | 未测 | BLOCKED |
| GLM-5.3-FLASH | 待成功 ping | 未测 | 未测 | BLOCKED |
| GLM-5.4 | 待成功 ping | 未测 | 未测 | BLOCKED |
| deepseek-v4.1-flash | 待成功 ping | 未测 | 未测 | BLOCKED |
| kimi-k3.1-pro | 待成功 ping | 未测 | 未测 | BLOCKED |

备注：使用错误模型名时可稳定收到白名单 403；使用白名单模型名时，从截图识别的 Key 返回 401。需用户从控制台**手动复制** Key 到 `server/.env`。

## 安全

截图曾在聊天中暴露疑似 Key —— 建议在网关侧轮换/重置后再写入本地 `.env`。
