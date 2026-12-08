# Lumivance · 数据与 API 契约

> P02｜2026-12-08（Asia/Shanghai）

---

## 1. 身份、空间与所有权

| 概念 | 规则 |
|---|---|
| User | 可空（本地访客以设备侧稳定 ID 表示）；注册后有服务端 userId |
| Space | 每人默认 1 个 Personal Space；共享 Space 预留，默认不自动邀请 |
| Membership | role：owner/member/…；授权在服务端强制 |
| Resource | 每条业务记录绑定 `spaceId` + `ownerUserId`；跨空间访问默认拒绝 |
| 访客→账号 | 显式迁移；冲突需用户确认；禁止静默合并他人数据 |

隔离测试：**A 用户无法读写 B 的 space 资源**（P08 负例）。

---

## 2. 本地 vs 云权威

| 数据类型 | 首期权威 | 同步 |
|---|---|---|
| 待办/日程 | 本地 | 默认关；手动/显式范围 |
| 会话草稿 | 本地 | 不上云除非设置 |
| 记忆 | 本地+可选云 | 默认关；用途授权 |
| 附件 | 本地优先 | 禁止默认上传私人相册 |
| 账户会话 | 服务端签发 | 客户端安全存储刷新策略 |

冲突：首期以「显式手动同步 + 修订号/updatedAt」；多端高级 CRDT **未实现**。

---

## 3. 生活域 vs 专业模型

- Life Domain：个人/家庭/工作/健康/财务/兴趣等可重组视图。  
- 专业表：Todo、Event、LedgerEntry… **不**塞进无类型大 JSON 表作为唯一存储。  
- 跨域关联：relation 表 / 索引；事件总线通知；模块不可直读他模块私有表绕过授权。

---

## 4. 网络契约（候选）

- 传输：HTTPS；本地开发可用明文仅限调试且 **Release 剔除**。  
- 信封：`requestId`（客户端生成 UUID）全链路日志关联。  
- 错误码：稳定字符串枚举 + HTTP 状态；例如 `AUTH_REQUIRED`、`FORBIDDEN`、`VALIDATION_FAILED`、`CONFLICT`、`RATE_LIMITED`、`UPSTREAM_TIMEOUT`、`OFFLINE`。  
- 幂等：写操作支持 `Idempotency-Key`。  
- 分页：cursor 或 page；默认 limit 上限。  
- OpenAPI：`packages/contracts` 为源；P06 起生成。

### 4.1 最小资源（P06–P07）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/health` | 存活 |
| GET | `/v1/dev/echo` | 非生产测试回显（Release 禁用） |
| POST | `/v1/dev/records` | 测试库写入（仅开发） |

生产个人数据路由在认证完成前不开放。

---

## 5. 导出 / 删除 / 备份

- 导出：版本化归档（manifest + 实体 JSON/文件清单）。  
- 删除：独立确认；区分 UI 删除、索引、备份保留期。  
- 卸载模块 ≠ 删除业务事实（除非用户确认数据删除）。

---

## 6. 日志脱敏

禁止记录：密码、Token、完整对话默认正文（可采样开关）、原始健康/财务字段、精确身份证等。保留：requestId、userId 哈希或内部 id、错误码、耗时、模型名（非 Key）。

---

## 7. 测试矩阵（契约级）

| 用例 | 期望 |
|---|---|
| 无 Token 读个人资源 | 401/403 |
| A Token 读 B 资源 | 403 |
| 重复 Idempotency-Key | 同一结果，无双写 |
| 超大附件 | 拒绝 |
| 未知字段 | 忽略或 400（按端点严格度） |
