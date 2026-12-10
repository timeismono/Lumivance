# Context Authorization（U04-E）

## 引擎

`server/src/ai/context-engine.ts`

按授权组装：当前对话、长期记忆、附件、生活模块、模型偏好、用户明确个人信息。

## 预算

默认 `maxTokens=6000`，预留 system/reply；超出则省略并在 preview 中可见。

## 授权关闭后

对应类别 **不得** 自动注入新请求。权限在业务层判断，不只靠提示词。

## 可见性

`POST /v1/ai/context/preview` 返回 `sourcesView` / used / omitted，供 UI 展示「本次使用了哪些上下文」。
