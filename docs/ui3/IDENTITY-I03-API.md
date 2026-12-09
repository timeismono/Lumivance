# Identity I03 · API 契约

> Base：`/v1/identity` · 延续 I02 OTP/guest/refresh

## 身份中心

| Method | Path | 说明 |
|--------|------|------|
| GET | `/profile` | 资料、邮箱验证、能力声明（含未实现项） |
| PATCH | `/profile` | `{ displayName?, avatarEmoji? }` |
| GET | `/sessions` | 会话列表；`isCurrent`；UA 摘要（非精确设备指纹） |
| POST | `/sessions/:id/revoke` | 撤销其他会话（当前会话请用 logout） |
| POST | `/sessions/revoke-others` | 撤销全部其他会话 |
| GET | `/security/events` | 认证审计事件（当前用户） |

## 迁移

| Method | Path | 说明 |
|--------|------|------|
| GET | `/migration/catalog` | 可迁移类别与冲突策略 |
| GET | `/migration/scan?spaceId=` | 扫描空间桶计数 |
| POST | `/migration/preview` | `{ sourceSpaceId, categories, idempotencyKey }` |
| POST | `/migration/execute` | `{ jobId, categories, conflictPolicy, sourceDisposition, confirmPhrase? }` |
| GET | `/migration/:jobId` | 任务状态 |

### 冲突策略

`keep_both` | `skip` | `keep_target` | `replace_target`

### 源数据处理

- `retain`（默认）
- `wipe_after_success` + `confirmPhrase=WIPE_SOURCE_AFTER_MIGRATION`

### 不可迁移

- 内存 chat 会话  
- 认证凭证 / refresh / Keystore  

## capabilities 增量

`identityCenter` `sessionManagement` `guestMigration` `cloudSync:false` `backup:false` `biometricUnlockLocal` `publicEmailDelivery:false`
