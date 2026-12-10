# 版本兼容矩阵 — 1.0.0-rc.1

| 组件 | 版本 | 兼容约束 |
|---|---|---|
| android.versionName | 1.0.0-rc.1 | 与 server 1.0.0-rc.1 配套 |
| android.versionCode | 33 | 单调递增；覆盖安装保留数据 |
| server.version | 1.0.0-rc.1 | 须含 U08 Gateway 修复 |
| api | /v1 | 客户端勿混用旧无网关语义 |
| database migrations | 0001–0003 | 回滚用备份恢复，非裸 git reset |
| ui.livingLight | UI3 | 主题资源随客户端 |
| module.schema | 0.1.0 | 不兼容包拒绝安装 |
| personalConfig.schema | 1.0.0 | 旧包导入需迁移/拒绝策略 |
| nativeBridge | u09-rc1 | 与 HostBridge 常量一致 |
| paymentsEnabled | false | 全环境 |

## 客户端 ↔ 服务端

| 客户端 | 服务端 | 结果 |
|---|---|---|
| 1.0.0-rc.1 (U09) | 1.0.0-rc.1 + U08 gateway | **支持** |
| U07/U08 APK (同 SHA AB3E…) | U08/U09 server | 可用但 versionName 仍为旧展示 |
| 1.0.0-rc.1 | 无幂等磁盘的旧 server | **不推荐** |

正式稳定版标记：**禁止**（仍为 rc.1）。
