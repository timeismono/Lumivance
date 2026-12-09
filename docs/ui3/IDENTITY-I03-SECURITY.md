# I03 威胁模型与安全审计

## 资产

- Access / Refresh tokens（仅 Android Keystore）  
- 个人空间 JSON 数据  
- 迁移任务与审计日志  
- 生物识别（本机模板，系统保管）

## 威胁与缓解

| 威胁 | 缓解 |
|------|------|
| Web 窃取令牌 | Bridge 永不回传；API 仅 native |
| 伪造迁移目标 | 服务端用 Bearer 会话确认 targetUserId |
| 跨账户撤销会话 | userId 绑定查询与更新 |
| UI 假删除会话 | 必须服务端 revoke + refresh 吊销 |
| 静默覆盖数据 | 默认不迁移；冲突策略显式；默认 retain 源 |
| 生物识别当登录 | `serverAuthenticated:false`；文案强制说明 |
| 非法 Bridge 类型 | 白名单 + schema |
| 公网邮件未就绪 | `publicEmailDelivery:false`（发布阻塞） |

## 测试（E2E）

见 `docs/ui3/evidence/i03/e2e-*.log`：多会话撤销、迁移幂等、跨用户拒绝、资料读写、能力矩阵。

## 残留风险

- 冲突启发非完美语义合并  
- chat 内存数据无法跨进程恢复  
- 公网邮件投递未验证  
