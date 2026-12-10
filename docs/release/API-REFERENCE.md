# API 参考摘要 — 1.0.0-rc.1

Base：`http://<host>:3000/v1`（模拟器宿主：`10.0.2.2:3000`）

权威实现：`server/src` 各 module controller。下列为交接索引，非 OpenAPI 全量导出。

| 域 | 前缀 / 要点 |
|---|---|
| Identity | 注册/OTP/会话/身份中心；生产禁固定 OTP |
| Chat / SSE | 会话、发送、流式；依赖用户模型配置 |
| Gateway | `/gateway/*` 能力调用、审批；幂等键；失败 **4xx** |
| Agent | `/agent/plan`、`/runs/*` tick/pause/resume |
| Automation | 调度配置；依赖服务进程在线 |
| Workflow | 工作流执行 |
| Modules / Studio | 私人模块安装与创造 |
| Memory / Life / Home | 记忆与生活数据 |
| Personal Config | schema 1.0.0 个性化包 |
| Health | 运维 `health-check.ps1` 探测 |

认证：Bearer / 会话策略见 Identity 模块。勿将密钥写入客户端日志。
