# Identity I02 — Email Provider 配置说明

## 抽象

服务端通过 `EmailProvider` 接口发送 OTP 邮件，工厂：`server/src/identity/email/email.factory.ts`。

| Provider | `EMAIL_PROVIDER` | 用途 |
|----------|------------------|------|
| FileCapture（默认） | `file` 或未设置 | 本地验证完整链路，邮件写入 `server/.local/mail/*.json` |
| SMTP | `smtp` | Mailpit / 真实 SMTP |

预留扩展点（本轮未实现具体适配器，接口已抽象）：Resend、Amazon SES、阿里云邮件推送。

## 本地测试（已验证路径）

```env
EMAIL_PROVIDER=file
# 或
EMAIL_PROVIDER=smtp
SMTP_HOST=127.0.0.1
SMTP_PORT=1025
SMTP_FROM=noreply@lumivance.local
```

- **FileCapture**：不依赖 Docker；OTP 明文仅出现在本地捕获文件，不入 DB、不入正式应用日志。
- **Mailpit**：可选 `server/docker-compose.mailpit.yml`（需本机 Docker）。UI 默认 `http://127.0.0.1:8025`。

### 状态声明

| 能力 | 状态 |
|------|------|
| 本地测试邮件发送（FileCapture / Mailpit） | 已验证 |
| 真实用户公网邮箱投递 | **待配置验证**（禁止未经授权购买服务或提交真实密钥） |

## 生产注入（尚未启用）

正式环境必须：

1. 通过安全的服务端密钥注入（环境变量 / 密钥管理），禁止写入仓库。
2. `EMAIL_PROVIDER` 指向合规供应商适配器。
3. 使用 HTTPS；禁止证书校验绕过。
4. 保持 `paymentsEnabled=false`、`NO_GO_PUBLIC`，直至另行授权。

## 安全约束

- OTP 在 DB 仅存 peppered hash，与 challengeId 绑定。
- 正式日志不得打印验证码明文。
- 测试路径不得与生产认证路径混用同一密钥或同一发件配置。
