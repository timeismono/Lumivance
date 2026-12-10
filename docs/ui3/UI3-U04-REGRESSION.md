# UI3-U04 Regression

## 保留（未破坏）

- Identity 3.1 / LocalLock / Keystore / HostBridge 白名单纪律  
- Living Light 五页壳 + Lumi Visual Engine / Visual Lab  
- Capability Gateway 审批模型  
- `paymentsEnabled=false` / `NO_GO_PUBLIC`

## 回归检查

| 项 | 结果 |
|---|---|
| 今日页 Living UI | PASS（MuMu `today-ok.png`） |
| 助手页 Orb + Prompt | PASS（`assistant-ok.png`） |
| 我的 · 模型中心入口 | PASS（`me-ok.png` / `model-center-ok.png`） |
| AI ping | PASS |
| SSE 新契约 | PASS（`response.*`） |
| 访客不伪造 AI 回答 | PASS（需服务端会话） |
| U03 Visual Lab 模拟隔离 | PASS（`PREVIEW/SIMULATION` 不变） |
| 身份流程 | 未改封存路径；模型中心只读代理 |

## 风险

- 聊天文件仓重启可恢复，但非 Postgres 主存（迁移 SQL 已备 `0004`）  
- 访客无法刷新模型中心远程数据（预期）  
- MuMu 语音非充分证据
