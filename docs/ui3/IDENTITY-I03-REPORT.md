# Identity Experience 3.1 — I03 交付报告

> 基线：`b452c76` + `60246df` · 状态：**待验收**  
> 约束：`paymentsEnabled=false` · `NO_GO_PUBLIC` · **未启动 I04**

## 1. 范围

身份中心、会话管理、访客升级/数据迁移、本机生物解锁（非服务端认证）。  
不重新设计 I01/I02 品牌 welcome/intro/methods。

## 2. 审计

见 `docs/ui3/IDENTITY-I03-AUDIT.md`。

## 3. 服务端

| 项 | 路径 |
|----|------|
| 迁移 SQL | `server/drizzle/0003_identity_center.sql` |
| 迁移引擎 | `server/src/privacy/space-migrate.ts` |
| Identity Center | `server/src/identity/identity-center.service.ts` |
| API | `docs/ui3/IDENTITY-I03-API.md` |
| 迁移协议 | `docs/ui3/IDENTITY-I03-MIGRATION.md` |

## 4. Android / Web

- Bridge v3：profile / sessions / migration / biometric*  
- `LocalBiometricGate`：BiometricPrompt，明确非服务端登录  
- 可信资产：identity / devices / security / privacy / migrate / profileEdit  
- Hybrid「我的」→ `openIdentity` 打开身份中心（`route=identity`）

## 5. 明确未实现（诚实标注）

| 功能 | 状态 |
|------|------|
| 云同步 / 备份 | **未实现** |
| 公网邮件投递 | **发布阻塞**（FileCapture 本地已验证） |
| 账户硬删除完整流 | 入口说明；需后续确认短语+二次认证增强 |
| Chat 内存会话迁移 | **不可迁移** |

## 6. 测试

脚本：`tools/i03_e2e_identity.mjs`  
日志：`docs/ui3/evidence/i03/e2e-*.log` → **I03_E2E_PASS**

覆盖：资料读写、多会话、撤销、迁移预览/执行/幂等、跨用户拒绝、访客数据复制。

## 7. 产物

| 产物 | 路径 |
|------|------|
| 报告 | 本文 |
| 安全 | `IDENTITY-I03-SECURITY.md` |
| APK | `docs/ui3/evidence/i03/Lumivance-identity-i03-debug.apk` |
| SHA-256 | `FBB9642ABECC56951018B9065C8120EFBF1A371A079281EF7B6F279EF4257F5E` |
| 截图/录屏 | `docs/ui3/evidence/i03/` |

## 8. 回滚

1. `git revert` I03 提交或回退至 `60246df`  
2. 停用 `/profile` `/sessions` `/migration/*`  
3. 保留 `0003` 表或按备份还原  
4. 客户端清除会话 prefs 不影响业务 JSON（默认）

## 9. 停止点

**I03 完成，停止。** 不进入 I04，不公网发布，不开启支付。
