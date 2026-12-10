# 回滚指南

**禁止**仅用 `git reset` 声称系统已安全回滚。

## 客户端

1. 保留上一候选 APK + SHA。  
2. `adb install -r` 旧包；验证数据/配置。  
3. 确认 Bridge / API 兼容矩阵（见 VERSION / RELEASE-MANIFEST）。

## 服务端代码

1. 检出已知良好提交（U08 tip `1645419…` 或带标签回滚点）。  
2. 重新 build + 启动。  
3. `health-check.ps1`。

## 数据库

- 可逆迁移：按 Drizzle 策略下行（若有）。  
- **不可逆**：使用验证过的 `pg_restore` 备份点。

## 模块 / 个性化

按版本表回退模块包与 Personal Config schema 兼容版本。

## Gateway 幂等

恢复服务数据目录中的幂等文件，避免重复副作用。

## 跨版本检查

回滚后跑：健康检查、登录、一条 Gateway 写、一条审批路径。
