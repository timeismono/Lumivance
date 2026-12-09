# I03 开发前审计

> 基线：`b452c76` + `60246df` · 2026-12-09

## I02 遗留 / 发布阻塞

| 项 | 状态 | I03 处理 |
|----|------|---------|
| 公网邮件投递 | 阻塞正式发布 | **不采购**；保持 FileCapture；报告中列为阻塞 |
| Guest→Account 迁移 | deferred_i03 | **本轮实现** |
| 设备/会话管理 UI | 无 | **本轮实现** |
| 身份中心真实数据 | 演示文案 | **本轮绑定 API** |
| 生物识别 | policy 关闭 | 评估后实现 **本地解锁**（非服务端认证）或诚实标注 |
| sessions 缺客户端元数据 | 仅 tokenHash | **0003 扩展** last_seen / ua / label（最小） |

## 数据模型结论

- **身份**：Postgres users / spaces / memberships / sessions / credentials / refresh / audit  
- **业务**：`server/data/*/store.json` 按 `spaceId` 分桶（life / personal / sensitive / memory / modules / home / experience / agent / studio）  
- **chat**：内存会话（不在 space-wipe 列表）→ 迁移范围标注为 **不可持久迁移 / 本轮不迁移**  
- **本地 Android**：LocalLifeStore 等与服务端 space 分离 → 迁移文案区分「云端空间数据」与「本机未上传数据」

## 迁移原则（已确认）

1. 登录 **永不**默认合并  
2. 先扫描预览 → 用户勾选 → 冲突策略 → 复制校验 → 用户授权后才处理源数据  
3. 敏感域可迁移但 **默认不勾选**；授权凭证 / Keystore **永不复制**  
4. Studio 模块按 moduleId + version + schema 冲突检测  

## 安全阻塞修复（I03 优先）

- 会话列表与撤销必须以服务端为准（禁止仅 UI 删除）  
- Bridge 不回传令牌（延续）  
- 迁移 API 校验：调用者须拥有目标账户；源须为本人可控 guest 空间或显式绑定关系  

## 不做

- 不改 I01/I02 品牌 welcome/intro/methods 视觉  
- 不开启支付 / 公网发布  
- 不伪造云同步可用  
- 不进入 I04  
