# Lumivance · Generative UI

> P14｜2026-12-08（Asia/Shanghai）

## 原则

- **原生 Compose 组件注册表**，禁止用 HTML/JS/WebView 脚本当功能。  
- 生成图片只能展示且带来源标签，**不是**可操作 UI。  
- 文/图/估计/绑定数据必须有 `source`。  
- 动作只通过 `capabilityId` + 能力网关；模型不能直接写库。  
- 不执行模型提供的代码表达式。

## Schema

- 版本：`0.1.0`（`packages/ui-schema`）  
- 限额：深度 ≤4，组件 ≤40，子节点 ≤20  
- 未知类型 / MapBlock → 降级 TextBlock  
- 危险 `actionId`（shell/sql/eval）→ 拒绝整计划

## 服务端

- `POST /v1/ui/validate`  
- `GET /v1/ui/fixtures/weekend-budget`  
- `POST /v1/ui/actions/execute`（走 gateway）

## 客户端

- `GenerativeUiRenderer` 渲染 Text / Budget / Itinerary / Button|Form|TodoConfirm  
- 按钮点击不直接信任模型结论，只上送 action 到网关

## 示例

用户「周末家庭活动预算800元」→ fixture `weekend-budget.v0.1.json`：文本 + 行程 + 预算表 + 需审批按钮。
