# Identity Experience 3.1 — I02 交付报告

> 基线 Git：`28c3fcd` · 轮次：I02 真实身份认证与账户基础设施 · 状态：**待验收**  
> 约束：`paymentsEnabled=false` · `NO_GO_PUBLIC` · **未启动 I03**

## 1. 目标与边界

将 Lumivance 从临时访客身份升级为可持久、可扩展的个人账户系统：

- Guest Provider + Email OTP Provider + Account / Session / Token / Policy / Audit
- Postgres 正式持久化（禁止内存冒充永久账户）
- Android Keystore 加密会话；Web **不接收** Access / Refresh Token
- 保留 I01 品牌页与访客体验；访客→正式账户数据迁移 **留给 I03**

## 2. 开发前审计

见 `docs/ui3/IDENTITY-I02-AUDIT.md`。

要点：I01 内存 guest → 本轮在 `DATABASE_URL` 下改为 durable guest + registered；迁移文件 `server/drizzle/0002_identity_auth.sql`；回滚可停 OTP 并回退 guest 路径。

## 3. 服务端 Identity Engine

| 组件 | 路径 |
|------|------|
| Policy | `server/src/identity/policy/auth.policy.ts` |
| Tokens / OTP hash | `server/src/identity/crypto/tokens.ts` |
| DB Repository | `server/src/identity/repository/identity.db.repository.ts` |
| Email Provider | `server/src/identity/email/*` |
| Service / Controller | `identity.service.ts` / `identity.controller.ts` |
| Schema | `server/src/db/schema.ts` + `0002_identity_auth.sql` |

API 契约：`docs/ui3/IDENTITY-I02-API.md`  
邮件配置：`docs/ui3/IDENTITY-I02-EMAIL.md`

能力矩阵（实测）：`guest`/`emailOtp` 开启；password/phone/passkey/OAuth/MFA **预留关闭**；`emailProvider=file-capture`；`durableDatabase=true`。

### 邮件投递状态

| 路径 | 状态 |
|------|------|
| 本地 FileCapture（`server/.local/mail`） | **已验证** |
| Mailpit / SMTP | 配置就绪，本机以 FileCapture 完成 E2E |
| 真实公网邮箱 | **待配置验证**（未采购、未提交真实密钥） |

## 4. Android

| 项 | 说明 |
|----|------|
| `SecureSessionStore` | Keystore AES；兼容 I01 prefs 名；存 access+refresh |
| `IdentityApi` | guest / otp / refresh / logout / me |
| `IdentityBridge` v2 | 白名单：`emailOtpRequest`/`emailOtpVerify`/`logout`/`authStatus`…；**永不回传令牌** |
| `IdentityExperienceActivity` | 启动时 `ensureSessionFresh`（401→refresh；失败清会话凭证，不删生活数据） |

## 5. 可信 Web 资产

`android/app/src/main/assets/identity/index.html`（I01 视觉保留）：

- Email Entry / Verification / Loading / Success / Error / Recovery 绑定真实 Bridge 状态
- 启用「使用邮箱继续」；移除演示码 `123456` / 假成功
- Code Slots、倒计时、consent、无障碍 `one-time-code`
- 重发倒计时 + 服务端 `RESEND_COOLDOWN` 双控
- 访客文案明确：不自动合并；迁移属后续版本

## 6. 访客保护（I03 前置）

- 不自动覆盖 / 合并访客数据到正式账户  
- 登录成功可提示 `guestPreserved` / notice  
- `guestMigration: deferred_i03`  
- 退出登录不删除本地生活数据  

## 7. 验收测试（真实端到端，非 Mock）

脚本：`tools/i02_e2e_identity.mjs`、`tools/i02_e2e_extra.mjs`  
日志：`docs/ui3/evidence/i02/e2e-*.log`、`e2e-extra.log`

| 用例 | 结果 |
|------|------|
| 新邮箱注册 | PASS |
| 已注册再登录 | PASS（同 userId） |
| 正确 / 错误验证码 | PASS |
| 过期验证码 | PASS → `OTP_EXPIRED` |
| 重复使用 | PASS → `OTP_CONSUMED` |
| 并发验证 | PASS → 一次成功 + `OTP_CONSUMED` |
| 重发频率 | PASS → `RESEND_COOLDOWN` |
| 会话刷新 / 重放 | PASS |
| 退出登录 | PASS |
| 未授权 / 隔离 | PASS |
| 访客 durable | PASS |
| capabilities / NO_GO_PUBLIC | PASS |

安全报告：`docs/ui3/IDENTITY-I02-SECURITY.md`

## 8. 产物

| 产物 | 路径 |
|------|------|
| Debug APK | `docs/ui3/evidence/i02/Lumivance-identity-i02-debug.apk` |
| SHA-256 | `7EBB78E706F88ADF8199B53A47119793FDDA31048778EBF0F27EE11499784F38`（见 `docs/ui3/evidence/i02/APK-SHA256.txt`） |
| 截图 | `docs/ui3/evidence/i02/0*.png` |
| 录屏 | `docs/ui3/evidence/i02/i02-auth-flow.mp4` |
| 原型对照 | `docs/ui3/identity-3.1/Identity-Preview.html` vs 资产页 |

## 9. 开发 / 生产差异

| | 开发 | 生产（未启用） |
|--|------|----------------|
| API | `http://10.0.2.2:3000`（模拟器） | HTTPS 正式域名 |
| Email | FileCapture / Mailpit | 合规供应商 + 密钥注入 |
| 证书 | 禁止 release 绕过 | 严格校验 |
| 发布 | NO_GO_PUBLIC | 待授权 |

## 10. I03 前置条件

1. 访客空间 ↔ 正式账户稳定关联与迁移向导  
2. 设备 / 会话列表与远程撤销 UI  
3. 明确「切换账户对当前空间影响」的确认流  
4. 迁移事务、冲突策略、回滚与审计  
5. 可选：生物识别解锁会话、Passkey / OAuth 接入  

## 11. 回滚方案

1. 客户端回退至基线 `28c3fcd` 或 I01 标签构建  
2. 服务端停用 `/otp/*` 与 `/token/refresh`；guest 可降级内存（仅临时）  
3. DB：保留 `0002` 表或按备份还原；勿在无备份时 DROP  
4. 清除设备 `EncryptedSharedPreferences` 会话后不影响业务本地库设计目标  

## 12. 停止点

本轮 **I02 完成，停止**。不发布生产、不启动 I03、不改无关业务模块。等待验收。

