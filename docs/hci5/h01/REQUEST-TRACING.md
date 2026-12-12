# 请求追踪

Web 在发送时创建 requestId，Native 校验并透传，服务端用该编号标记事件和持久化消息。客户端用活动编号过滤迟到事件。Debug 的 H01Chat 标签只记录编号、阶段及受控错误码。

| 请求 | 观测 |
|---|---|
| fca0fbc6-3b49-4b5f-8bf9-ea399c2ce9d0 | 本地访客，identity / auth_required。原版无编号，这是加追踪后的同路径复现 |
| 5ff81905-de5e-415b-8be8-fecb5312cfb7 | 恢复访客后的家庭活动，21:04:02.511 路由，21:04:10.368 完成；持久化正文 687 字符 |
| 448137c2-c4ea-4487-b0a7-4e78119635a6 | 最终客户端断开端口映射，connection_failed |
| cb96c98d-84c8-453f-b0f6-3580a7c599ee | 最终客户端恢复网络，21:11:55.655 路由，21:12:00.133 首段正文，21:12:07.925 完成 |

[设备事件](evidence/device-trace.txt)可与[持久化摘要](evidence/persisted-replies.json)按编号关联。首段正文在 Native 观测。尚缺 Provider 上游请求 ID、每次 fallback 的 attemptId 和 Web 首帧绘制确认。
