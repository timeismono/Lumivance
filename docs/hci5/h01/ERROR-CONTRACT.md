# 错误与恢复

| 信号 | 用户可执行的操作 |
|---|---|
| auth_required | 打开原生连接设置，确认连接服务端访客，再发送 |
| connection_failed / connection_timeout | 检查地址与连接，使用原生测试连接后重发 |
| MODEL_AUTH_FAILED / MODEL_QUOTA_EXCEEDED / MODEL_RATE_LIMITED | 检查模型服务的凭证、额度，或等待限流结束 |
| STREAM_INTERRUPTED | 保留已收到的内容，检查网络后继续 |
| EMPTY_REPLY | 同一路由的有限恢复仍无正文，提示重新发送 |
| CHAT_PROCESSING_FAILED | 查看历史确认保存结果后重试 |

每个错误气泡带诊断编号。设置按钮分发至 Native。最终客户端实测了断网入口与复联。[恢复视频](evidence/final-recovery.mp4)。保存失败的专用恢复按钮及全部错误码的设备验收尚缺。
