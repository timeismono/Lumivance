# AI Streaming Contract（U04-B）

## 事件

| event | 含义 |
|---|---|
| `response.started` | 请求已接受，即将上游调用 |
| `response.route` | 选定模型 / provider |
| `response.text.delta` | 增量文本 |
| `response.tool.started` | 工具建议或真实工具开始（须标明） |
| `response.tool.completed` | 工具结束 |
| `response.artifact.created` | 生成式 UI / 附件产物 |
| `response.completed` | 完成并已持久化助手消息 |
| `response.cancelled` | 用户或连接取消 |
| `response.failed` | 失败 |

兼容别名：`route` / `delta` / `done` / `error`（过渡期双发）。

## 公共字段

每条 SSE `data` JSON 含：

- `conversationId`
- `requestId`
- `sequence`（单调递增）
- `timestamp`

## 客户端规则

- 按 `sequence` 去重；忽略过期 `requestId`。  
- 取消后丢弃残留 delta。  
- **禁止**定时器逐字播放预制文本冒充流式。  
- LumiState：`THINKING` 仅在真实请求进行中；完成后 `IDLE` 或 `ERROR`。

## 端点

`POST /v1/chat/sessions/:id/messages/stream`  
取消：`POST /v1/chat/requests/:requestId/cancel`
