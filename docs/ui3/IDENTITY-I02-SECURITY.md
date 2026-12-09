# Identity I02 — 安全测试报告

> 环境：本地 Nest + Postgres `lumivance_dev` + FileCapture Email · 2026-12-09

## 范围

| 项 | 结果 |
|----|------|
| OTP 不出现在 API 响应 | PASS（E2E 断言） |
| OTP 仅存 peppered hash | PASS（schema `code_hash`） |
| 错误码不枚举邮箱是否存在 | PASS（统一 `otp/request` 成功响应） |
| 错误验证码 | PASS → `OTP_INVALID` |
| 过期验证码 | PASS → `OTP_EXPIRED` |
| 验证码复用 | PASS → `OTP_CONSUMED` |
| 并发校验仅一次成功 | PASS（consume 条件更新 + 败者 `OTP_CONSUMED`） |
| 重发冷却 | PASS → `RESEND_COOLDOWN` 429 |
| Refresh 轮换与重放拒绝 | PASS |
| 登出后 access 失效 | PASS |
| 跨用户 space 隔离 | PASS → probe 403 |
| 未授权 `/me` | PASS → 401 |
| 新用户缺 consent | PASS → `CONSENT_REQUIRED` |
| Bridge 类型白名单 | PASS（单元：禁 `eval`/`readToken`） |
| Web 不接收令牌 | PASS（Bridge 回复刻意省略） |
| Keystore 加密仓 | PASS（`EncryptedSharedPreferences`） |
| `paymentsEnabled=false` / `NO_GO_PUBLIC` | PASS（capabilities） |

## Web / Native 边界

- 可信资产：`https://appassets.androidplatform.net/assets/identity/`
- Origin 校验 + 消息白名单 + Schema（email/challengeId/code）
- 主框架导航限制；外部链接隔离；无任意文件/代码执行通道
- 认证成功以服务端校验为准；Web `otpVerifyResult.ok` 仅 UI 反馈

## 已知残留 / 非本轮

- 公网邮件投递未配置（FileCapture 本地已验证）
- 正式 HTTPS / 证书钉扎：DEBUG 允许 `http://10.0.2.2:3000`
- 完整设备管理 UI：I03
- 访客→正式账户数据迁移：I03（本轮明确不自动合并）

## 证据

- `docs/ui3/evidence/i02/e2e-*.log`
- `docs/ui3/evidence/i02/e2e-extra.log`
