# 架构终稿摘要 — 1.0.0-rc.1

## 总览

```
Android Compose UI  ←→  Native Bridge  ←→  Nest API (:3000)
                              ↓
                     PostgreSQL + 文件幂等存储
                              ↓
              Provider Adapters / Capability Gateway
```

## 核心引擎（工程存在性）

| 引擎 | 位置倾向 | 备注 |
|---|---|---|
| Identity | server | OTP/会话；生产禁固定 OTP |
| Model Gateway | server | 用户配置 Provider |
| Lumi Intelligence / Visual | server+assets | Living Light |
| Memory / Context | server | |
| Generative UI | server schema + client render | |
| Capability Gateway | server | 幂等、审批、SSRF 边界 |
| Agent / Workflow / Automation | server 进程内 | 非独立云 worker |
| Personal Module / Studio | server+client | |
| Personal Configuration / Designer | server+client | schema 1.0.0 |

## 数据

- 主库：PostgreSQL（Drizzle）  
- 辅：Gateway 幂等磁盘记录等——**备份须包含**（见 BACKUP-RESTORE）

## 安全边界

Release Guard、LocalLock、Vault、用户隔离、模块 schema、动态 UI 消毒、日志脱敏。详情 `SECURITY-FINAL.md`。
