# Identity Experience 3.1 — 最终安全审计（I04）

> 基线：`581b4f6` · 审计日：2026-12-09 · 约束：`paymentsEnabled=false` · `NO_GO_PUBLIC`

## 1. 结论摘要

| 域 | 结论 |
|----|------|
| OTP / 会话 / 刷新轮换 | **PASS**（回归 A3/A5/A6） |
| 邮箱枚举 | **PASS**（统一错误文案；capabilities 不泄露账户存在） |
| 生产 fail-closed | **PASS**（`release-guard.ts` + unit） |
| FileCapture 生产禁用 | **PASS**（`isFileCaptureAllowed`） |
| 迁移跨账户 | **PASS（I04 加固）**：必须 `sourceGuestAccessToken` 证明源访客空间所有权 |
| Hybrid Bridge | **PASS（源码审计）**：白名单 + Origin 校验；令牌不回传 Web |
| 本机生物识别 | **PASS（设计）**：仅 LocalLock；明确 `serverAuthenticated=false` |
| 公网邮件 | **BLOCKED / NO_GO_PUBLIC** |

## 2. OTP 与邮件

- 6 位码：`crypto.randomBytes` 拒绝采样，无模偏差。
- Hash：`sha256(pepper:otp:challengeId:code)`，明文不入库。
- TTL 10min、最多 5 次尝试、60s 重发冷却、邮箱窗口限流。
- 消费：`UPDATE … WHERE consumed_at IS NULL` 竞态安全。
- FileCapture 仅非 production；生产强制 SMTP/合规 Provider。
- `OTP_FIXED_CODE` / `ALLOW_INSECURE_OTP` 在 production 启动即失败。

## 3. 令牌与会话

- Access TTL 1h；Refresh 30d；刷新旋转 + 旧 refresh 拒绝（回归 A5）。
- Logout / revoke 使 access 失效（回归 A6）。
- Android：`EncryptedSharedPreferences` + Keystore；Web 永不接收 token。

## 4. 迁移所有权（I04 修复）

I03 预览仅校验源空间存在，**知晓 UUID 即可预览他人访客数据**。  
I04 要求：

1. 目标会话为 registered 且拥有目标空间。
2. 请求携带仍有效的 **guest access token**。
3. Token 解析后 `kind=guest` 且 `spaceId` / `userId` 与源空间一致。

无证明 / 伪造正式账户 token → `403 SOURCE_PROOF_*`（回归 B2）。

Android 在访客升级为正式账户时保留 `previousGuestAccessToken`（仅本机加密仓）。

## 5. Hybrid

| 控制 | 状态 |
|------|------|
| AssetLoader 本地资源 | PASS |
| WebMessage Origin = appassets | PASS |
| Bridge ALLOWED 白名单 | PASS（含 setLocalLock / identityState） |
| 外链导航拒绝 | PASS |
| mixedContent NEVER | PASS |
| 正式构建 WebView debug | 仅 `BuildConfig.DEBUG` |
| 正式构建明文 HTTP API | Activity 拒绝 `http://` |
| Release IDENTITY_API_BASE | `https://invalid.local` 占位 |

## 6. 本机锁定

- `LocalLockStore`：偏好持久 + 进程内解锁闩。
- Hybrid / Identity `onStop` 重锁（进入壳层时 suppress）。
- 生物识别成功 ≠ 服务端认证；无法绕过已撤销会话。

## 7. 日志与密钥

- Bridge 审计 JSONL 不含 token / OTP。
- Pepper / SMTP 凭据仅环境变量；`.env.example` 无真实密钥。
- APK 资源不含认证密钥。

## 8. 残留风险

| 风险 | 等级 | 说明 |
|------|------|------|
| 公网邮件未验证 | 阻塞发布 | 保持 NO_GO_PUBLIC |
| 访客证明 token 在升级后仍有效直至过期 | 中 | 可后续改为一次性 migration grant |
| Bridge 恶意消息仪器测试 | BLOCKED | 需 Android instrumented |
| Keystore 故障注入 | BLOCKED | 需专用设备用例 |

## 9. 明确不做

- 不采购/注册付费邮件服务。
- 不放宽 Bridge 边界给后续模块。
- 不开启支付。
