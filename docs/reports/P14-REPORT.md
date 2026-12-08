# P14 — 生成式 UI Schema 引擎

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PASS**

## 交付

| 层 | 内容 |
|---|---|
| Schema | `packages/ui-schema` v0.1.0：限额、未知降级、禁危险动作、Map 降级 |
| 服务端 | `/v1/ui/catalog` · `validate` · `fixtures/weekend-budget` · `actions/execute` |
| 聊天 | 含「周末/预算」时返回 `uiPlan`（同步 + SSE `done`） |
| Android | Compose 注册表：Text / Budget / Itinerary / Form / Button / TodoConfirm / Image 占位 |
| 文档 | `docs/architecture/GENERATIVE-UI.md` |

## 证据

```text
packages/ui-schema: npm test → 5/5 pass
server jest ui-schema → 2/2 pass
server jest capability-gateway → 3/3 pass
server build → ok
```

冒烟（本机 `start:prod`，Asia/Shanghai 同日）：

- `GET /v1/ui/catalog` → schemaVersion `0.1.0`
- `GET /v1/ui/fixtures/weekend-budget` → `ok=true`，5 组件
- `POST /v1/ui/validate` forbidden/deep → `FORBIDDEN_ACTION` / `TOO_DEEP`
- `POST /v1/ui/actions/execute` 无 token → `{ ok:false, reason:approval_required }`
- `POST /v1/gateway/approvals` + execute → `written:true`，`GET /v1/gateway/todos` 可见

## 安全边界

- 无 HTML/JS/WebView 动态执行
- 动作仅 `capabilityId` + 网关；模型不能直接写库
- 生成图仅展示并带来源标签

## 未宣称

- 真机 APK 安装（本环境无 Android SDK）
- 模型自由生成任意合法 Schema（当前为服务端规则化计划 + fixture）

## 下一轮前置

P15：今天首页真实本地待办/日程与 UI 卡片写入闭环。
