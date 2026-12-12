# 回答生命周期

发送先验证服务端会话，再建立对话并开始流。收到路由时显示等待，收到正文时追加到当前请求的气泡；已校验的卡片跟随同一编号。completed 使用服务端持久化正文，cancelled 保留停止状态，failed 显示原因与恢复入口。Android 在没有终态的 EOF 上报 STREAM_INTERRUPTED。

服务端对只有推理片段或缺少文本的流执行一次同路由非流式回退；仍为空则返回 EMPTY_REPLY。length 续写有上限。取消监听覆盖恢复与落盘前检查。非流式恢复中的上游传输能否即时停止尚缺证据。

## 后续响应类型的边界

[JSON Schema](assistant-response.schema.json) 为八种响应预留有界的数据结构；[校验记录](evidence/response-schema.txt)包含合法样例和禁止额外执行字段的样例。显示字段须按纯文本转义。proposalId、approvalId、executionId 仅供在已授权空间查询宿主记录；模型提供的编号本身不授予执行权。当前客户端沿用已验证的正文和 UI Plan 路径。Schema 为扩展契约，尚未实现的响应类型须经宿主验证后接入。
