# P07 — 第一个端到端可运行版本

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PARTIAL**
- 标签建议：暂缓 `v0.1.0`（缺真机↔Postgres 全链路）

## 已证明

| 链路 | 证据 |
|---|---|
| HTTP 客户端 → Nest `/health` + `/v1/dev/echo` + `POST /v1/dev/records` | `tests/smoke/p07-dev-api.ps1` → `P07_SMOKE_OK store=memory` |
| Dev 路由生产关闭意图 | `NODE_ENV=production` / `ENABLE_DEV_ROUTES=false` 抛 NotFound |
| Android 客户端代码 | `android/.../data/DevApi.kt`（模拟器 `10.0.2.2`） |

## 未证明 / 阻塞

| 项 | 状态 |
|---|---|
| 真机/模拟器 → 后端 | BLOCKED（SDK 空） |
| Postgres 持久化写入 | BLOCKED（Docker 未装；本次为 memory store） |
| Release 剔除调试入口的自动化检查 | 待补 |

## 产物

- `docs/setup/RUNBOOK.md`
- Dev module + DTO 校验
- Smoke：`tests/smoke/p07-dev-api.ps1`

## 下一轮

P08 身份/会话设计与实现骨架；在 SDK/Docker 补齐前继续服务端能力，设备证据保持诚实 BLOCKED。
