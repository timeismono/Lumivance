# P10 — 模型注册中心与供应商适配

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PARTIAL**

## 已完成

| 项 | 说明 |
|---|---|
| OpenAI 兼容适配器 | `server/src/ai/openai-compatible.adapter.ts` |
| Model registry | 网关白名单 7 模型 |
| API | `GET /v1/ai/status` · `GET /v1/ai/models` · `POST /v1/ai/ping` · `POST /v1/ai/chat` |
| 配置 | `LUMIVANCE_AI_*` 环境变量；`.env` gitignored |
| 单测 | adapter mock fetch PASS |
| 矩阵文档 | `docs/ai/MODEL-MATRIX.md` |

## 网关实测（脱敏）

- Base：`https://token.love-study.cn/v1`
- 错误模型 → `permission_error`，列出允许模型（有价值）
- 截图 OCR 的 Key + 白名单模型 → `authentication_error`（401）
- **尚未获得一次真实成功 completion**

## 需要你本地做的一步（不要发到聊天）

1. 打开 love-study 控制台，**手动复制** API Key（建议先轮换，因已在截图出现）  
2. 在本机执行：

```powershell
powershell -File D:\Lumivance\scripts\set-ai-key.ps1 -ApiKey "在这里粘贴原文Key"
cd D:\Lumivance\server
npm run build
npm run start:prod
Invoke-RestMethod -Method Post http://127.0.0.1:3000/v1/ai/ping
```

成功后告诉我「ping 成功」以及用的模型名（不要发 Key），我会把矩阵标为 verified 并继续 P11/P12。
