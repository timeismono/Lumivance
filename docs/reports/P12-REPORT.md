# P12 — AI 对话真实闭环

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PASS**（服务端真实对话/流式/审批写入已测；Android UI 仍为联调入口，无真机录屏）
- 建议标签：`v0.3.0-server`

## 产物

| 项 | 路径 |
|---|---|
| 会话存储 | `server/src/chat/chat.store.ts` |
| 对话服务 | `server/src/chat/chat.service.ts` |
| API | `/v1/chat/sessions` CRUD/clear；`POST .../messages`；`POST .../messages/stream`（SSE） |
| Android 客户端 | `ChatApi.kt` + 助手页说明 |

## 实测（真实模型，非 Mock）

| 场景 | 结果 |
|---|---|
| 创建会话并发送 | MiniMax-M3.1-Flash 返回自我介绍 |
| 「提醒我买菜」 | 产出 todo 候选；审批后 `written=true` |
| 跨访客读会话 | 隔离拒绝（ISOLATION_OK） |
| SSE stream | `event: done`（STREAM_OK） |

## 验收门槛

| 门槛 | 结果 |
|---|---|
| 真实输入→真实模型 | PASS |
| 流式显示 | PASS（SSE） |
| 受控工具写入 | PASS（审批网关） |
| 取消/失败 | 接口支持 abort；专项超时负例未全矩阵 |
| Android 真机证据 | BLOCKED/未跑 |

## 未宣称

完整 Compose 聊天气泡 UI、历史分页 UI、费用账单面板。
