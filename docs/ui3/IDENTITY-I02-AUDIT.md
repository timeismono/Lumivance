# I02 开发前审计（简报）

> 基线：`28c3fcd` · 2026-12-09 Asia/Shanghai

## 现状

| 层 | 结论 |
|---|---|
| Server identity | 内存 Map：guest/me/logout/probe；重启丢失 |
| `drizzle/0001_identity.sql` | users/spaces/memberships/sessions 草案，**未接线运行时** |
| DATABASE_URL | 本地 `.env` 常未配置；Docker Compose 有 Postgres 16，本机可能无 Docker |
| Android | I01：`SecureGuestSessionStore` + Bridge 白名单；明文 `LocalGuestStore` 已 Deprecated |
| 业务关联 | Agent/Chat/Studio 等经 `IdentityService.me(Bearer)`；spaceId 隔离 |
| 邮件 | 无 |

## 迁移策略

1. **扩展** schema（凭证 / OTP / refresh / audit），正式 SQL 迁移 `0002_identity_auth.sql`；不删除 0001。  
2. 运行时：**有 DATABASE_URL → Postgres 仓库**；无 DB → guest 可降级内存（I01 兼容），**OTP/注册账户拒绝并返回 `DATABASE_REQUIRED`**（禁止内存冒充永久账户）。  
3. Guest 与 Registered **分 space**；I02 **不**自动合并访客本地数据（I03）。  
4. 回滚：停 OTP 路由；回退 `IdentityService` 至内存 guest；迁移 down 需备份后手工执行。

## 邮件

- 抽象 `EmailProvider`：SMTP / FileCapture（本地）/ 预留 Resend·SES·阿里云。  
- 本轮默认 **SMTP → Mailpit**（compose 增加服务）；无 Mailpit 时用 **FileCapture** 写 `.local/mail/` 做链路验证。  
- 不购买付费服务、不提交真实密钥。
