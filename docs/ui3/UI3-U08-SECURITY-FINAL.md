# UI3-U08 Security Final

## 已验证

| 项 | 结果 |
|---|---|
| 未知/禁止能力审批 | HTTP 400 |
| 审批参数篡改 | 拒绝 |
| 跨账户待办 | 隔离 |
| Web 不回传 API Key / Access Token | HostBridge sanitize（回归） |
| Bridge 白名单 | 既有单元测试 |
| SSRF | `url-safety.ts`：RFC1918、CGNAT、链路本地、IPv6 ULA/`::1`、`.local` |
| Release Guard | 生产禁 FileCapture/弱 pepper（IDENTITY-RELEASE-GATE） |

## 限制

- DNS rebinding / 跟随重定向的完整对抗：PARTIAL（策略为 HTTPS 规范化 + 解析期检查；持续加固见 U09）
- 公网邮件/真机生物识别：BLOCKED
- 提示词注入：工具仍须 Gateway+审批，不能跳过

## 本轮修复

1. 幂等磁盘持久化  
2. 失败审批/执行返回 4xx  
