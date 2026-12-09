# Identity I02 — 开发与生产环境差异

| 项 | 开发（本轮） | 生产（未启用 / NO_GO_PUBLIC） |
|----|--------------|-------------------------------|
| API Base | Android DEBUG：`http://10.0.2.2:3000` | HTTPS 正式域名 |
| Postgres | 本机 `C:\pgsql` / `DATABASE_URL` | 托管 Postgres + 迁移流水线 |
| Email | `EMAIL_PROVIDER=file`（FileCapture）或 Mailpit SMTP | 合规供应商；密钥注入，禁入库 |
| OTP Pepper | `.env` `IDENTITY_PEPPER`（本地） | 密钥管理服务轮换 |
| WebView 调试 | DEBUG 可开 | 关闭 |
| 证书校验 | 禁止在 release 绕过 | 严格 TLS |
| 支付 | `paymentsEnabled=false` | 保持 false 直至授权 |
| 公开发布 | 禁止 | 禁止直至取消 NO_GO_PUBLIC |

回滚见 `IDENTITY-I02-REPORT.md` §11。
