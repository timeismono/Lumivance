# Identity I02 · API 契约

> Base：`/v1/identity` · 需 Postgres（`DATABASE_URL`）用于 OTP/注册账户

| Method | Path | 说明 |
|---|---|---|
| GET | `/capabilities` | 能力矩阵（guest/emailOtp/…、emailProvider、durableDatabase） |
| POST | `/guest` | 创建访客；DB 模式下返回 access+refresh |
| GET | `/me` | Bearer access → userId/spaceId/kind |
| POST | `/logout` | 吊销 access + 关联 refresh |
| POST | `/otp/request` | `{ email, purpose? }` → `{ challengeId, expiresInSec, resendAfterSec }`（防枚举） |
| POST | `/otp/verify` | `{ challengeId, code, consentAccepted? }` → 会话令牌；新用户需 consent |
| POST | `/token/refresh` | `{ refreshToken }` → 新 access+refresh（轮换） |
| GET | `/spaces/:id/probe` | 隔离探针 |

## 邮件

| EMAIL_PROVIDER | 行为 |
|---|---|
| `file`（默认） | 写入 `server/.local/mail/*.json`（含明文 OTP，仅本地测试） |
| `smtp` | `SMTP_HOST/PORT/FROM`，典型 Mailpit `127.0.0.1:1025` |

生产公网投递：**待配置验证**；本轮不采购付费服务。

## 安全要点

- OTP 仅存 hash；审计/API 响应不含验证码。  
- 统一 OTP 请求响应，不泄露邮箱是否已注册。  
- 限速：邮箱窗口 + IP 小时 + 重发冷却 + 尝试验证次数。  
- `guestMigration: deferred_i03` — 不自动合并访客数据。
