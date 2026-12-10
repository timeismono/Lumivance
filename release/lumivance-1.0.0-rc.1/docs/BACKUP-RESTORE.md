# 备份与恢复

## PostgreSQL

```powershell
# 备份（PostgreSQL + server/data 含 gateway 幂等）
powershell -File scripts\ops\backup.ps1

# 恢复（隔离目录，确认目标库；勿覆盖真实用户数据）
powershell -File scripts\ops\restore-postgres.ps1 -BackupFile <path\to\postgres.dump.sql>
```

覆盖真实用户数据前必须二次确认。U09 证据备份样例见 `docs/ui3/evidence/u09/backups/`。

## 必须一并考虑的非 PG 数据

| 类型 | 说明 |
|---|---|
| Gateway 幂等磁盘记录 | 服务数据目录（见 server 配置） |
| 本地邮件 FileCapture | 仅开发；勿当生产邮件 |
| Android 本机偏好 | 卸载即失；覆盖安装通常保留 |
| API Key / .env | **禁止**打进公开交付包 |

## 验证清单

身份账户、对话、记忆、生活数据、Agent/Automation 配置、私人模块与版本、个性化配置——恢复后抽样 API/UI 核对。
