# UI3-U08 Data Recovery

## 范围

隔离开发库（本地 Postgres `lumivance_dev`），**未**对真实用户库做破坏性测试。

## 已验证

| 项 | 结果 |
|---|---|
| 服务端进程重启 | 身份 guest 可再发；Gateway 幂等文件可跨重启 |
| 客户端 force-stop | am start 冷启动可用 |
| 个性化配置历史恢复 | journey H |
| 待办幂等不重复写 | journey B |
| Postgres 启动恢复 | 本轮曾中断后 `pg_ctl start` 恢复 |

## 未完整演练

| 项 | 状态 |
|---|---|
| 正式 pg_dump/restore 剧本演练 | PARTIAL — 有迁移与回滚文档，缺本次独立 dump 文件证据 |
| 版本升级前自动备份 | NOT_TESTED |

不得宣称「已证明生产级可靠备份」——当前为开发隔离环境恢复能力。
