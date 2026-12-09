# Identity Experience 3.1 — 集成契约（封存）

> 后续 Life / Assistant / Memory / Agent / Studio / 自定义模块 **必须** 复用本契约。  
> **禁止** 另建登录状态、令牌存储或认证系统。

## 1. 当前用户身份

| 能力 | 服务端 | Android |
|------|--------|---------|
| 查询 me | `GET /v1/identity/me` | `IdentityBridge` → `authStatus` / `identityState` |
| 资料 | `GET/PATCH /v1/identity/profile` | `getProfile` / `updateProfile` |
| 能力门闩 | `GET /v1/identity/capabilities` | 启动时可读；含 `paymentsEnabled=false` |

`IdentitySessionState` 正交轴：`auth × localLock × network × migration × service`。

## 2. 当前个人空间

- 会话绑定 `spaceId`；业务 API 经服务端 `assertSpaceAccess`。
- 客户端不得信任 Web 传入的 `spaceId` 作为授权依据。

## 3. 会话监听

- Access 过期：原生刷新；失败 → `Auth.EXPIRED` / 回身份页。
- 撤销：`401` → 清仓 → 身份页。
- 事件：`POST logout`、`sessions/*/revoke`、安全事件列表。

## 4. 本地安全锁定

- `LocalLockStore` + `LocalBiometricGate`。
- 保护：应用壳入口 / 身份 UI 继续操作；**不**保护服务端授权。
- Bridge：`setLocalLock` / `biometricUnlock` / `biometricStatus`。

## 5. 服务端权限与敏感再认证

- 敏感写操作：registered + 有效 access。
- 迁移 wipe：确认短语 `WIPE_SOURCE_AFTER_MIGRATION`。
- 未来 MFA / step-up：经 Identity Provider 扩展，不由业务模块自建。

## 6. 账户切换与退出

- `logout` 撤销服务端会话并清本机 token。
- 默认 **不** 删除本地生活 JSON。
- 切换账户：先 logout，再 OTP / guest。

## 7. 用户数据迁移扩展

- Catalog：`GET /v1/identity/migration/catalog`
- Preview：`sourceSpaceId` + **`sourceGuestAccessToken`** + categories + idempotencyKey
- Execute：jobId + conflictPolicy + disposition
- 未接入类别必须在 catalog 标 `available:false`，禁止伪造进度。
- 敏感记忆 / 凭证 / 设备密钥 / 第三方授权：**默认不迁移**。

## 8. 安全审计事件

- 服务端：`security/events` + DB audit。
- 客户端：`identity-bridge-audit.jsonl`（无密钥）。

## 9. Provider 扩展

`AuthPolicy.providersEnabled` 开关：guest / emailOtp 已开；password / phone / passkey / OAuth 关闭。  
新 Provider 只能经 Identity 模块接入，统一发会话。

## 10. 业务模块接入清单

1. 读 `identityState` / `me`，勿自建 SharedPreferences 登录旗标。  
2. 网络调用带原生持有的 Bearer（经自有 API 客户端，不经 Web）。  
3. 需用户身份 UI 时打开 `IdentityExperienceActivity`，勿嵌入非受信 HTML。  
4. 尊重 `NO_GO_PUBLIC` / `paymentsEnabled=false`。
