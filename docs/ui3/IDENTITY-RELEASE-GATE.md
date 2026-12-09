# Identity Experience 3.1 — 发布门槛（I04）

## 状态矩阵

| 层级 | 状态 | 含义 |
|------|------|------|
| 开发阶段验收 | **CONDITIONAL_PASS（待你确认）** | I01–I04 功能/安全在本地可验收 |
| 内部测试准入 | **CONDITIONAL** | FileCapture + 内网 API；需真机生物识别人工项 |
| 正式公开发布 | **NO_GO_PUBLIC** | 公网邮件未验证；支付关闭 |

硬约束（本轮不变）：

- `paymentsEnabled=false`
- `NO_GO_PUBLIC`
- 未授权不采购/注册付费邮件服务

## 公网邮件门槛（阻塞）

完成前不得取消 NO_GO_PUBLIC：

1. 选择合规 SMTP/供应商（本仓库仅提供适配器与模板）。
2. 配置：`EMAIL_PROVIDER=smtp`、`SMTP_HOST/PORT/FROM/USER/PASS`、`IDENTITY_PEPPER`（≥24，非默认）。
3. `LUMIVANCE_RELEASE_MODE=production` 启动校验通过（`assertIdentityProductionSafe`）。
4. 投递验证：真实收件箱收到 OTP；失败路径有用户可读错误且不泄露枚举信息。
5. DNS：SPF / DKIM / DMARC 按域名配置（运维清单，非代码内嵌）。
6. 生产禁止：FileCapture、Mailpit、localhost SMTP、固定 OTP。

模板见根目录 `.env.example` 与 `docs/ui3/IDENTITY-I02-EMAIL.md`。

## 生产 fail-closed

`server/src/identity/release-guard.ts`：

- 弱/默认 pepper → 拒绝启动
- file/mailpit email → 拒绝启动
- 测试 OTP 覆盖 → 拒绝启动
- 缺 `DATABASE_URL` → 拒绝启动

Android release：`IDENTITY_API_BASE=https://invalid.local`；禁止明文 HTTP。

## 数据库兼容与回滚

| 迁移 | 内容 |
|------|------|
| `0002_identity_auth.sql` | 用户/会话/OTP |
| `0003_identity_center.sql` | 资料/迁移作业 |

回滚建议：

1. `git revert` I04 提交或回退至 `581b4f6`（仅当需撤销 I04 加固时）。
2. 停用 migration preview 的 proof 字段前，确保无生产依赖（当前无公网）。
3. 表结构向前兼容：新增请求字段 `sourceGuestAccessToken`；旧客户端无 proof → 403（安全优先）。

## 未完成 / 已知风险

见 `IDENTITY-I04-REPORT.md` §风险与 `IDENTITY-SECURITY-FINAL.md` §残留风险。

## 停止点

**I04 完成后停止。** 未经验收不得启动 U02 或其他阶段。
