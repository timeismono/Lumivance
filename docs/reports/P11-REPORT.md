# P11 — 智能路由、权重与能力网关

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PASS**（核心路由/审批/隔离单测 + HTTP 冒烟通过；Android 仅为设置入口占位）

## 产物

| 项 | 路径 |
|---|---|
| 确定性路由 | `server/src/ai/router.ts` |
| 能力网关/审批令牌 | `server/src/ai/capability-gateway.ts` |
| API | `/v1/gateway/route|prefs|autonomy|capabilities|approvals|execute|todos|audit` |
| 单测 | router + capability-gateway（10 tests total suite green） |
| Android 设置入口 | `Me` 页普通模式文案 + `ModelSettingsState` |

## 实测证据

- `route?task=text` → `MiniMax-M3.1-Flash`（weighted_rank）
- `todo.create` 无审批 → `approval_required`
- 审批后写入 → `written=true`，todos=1
- `route?task=image` → `no_eligible_model`（失败封闭）
- 单测覆盖：权重、禁用、预算、参数篡改、跨用户、禁止 shell

## 验收门槛

| 门槛 | 结果 |
|---|---|
| 路由/权重/成本限制可复现 | PASS |
| 模型不可自行提权 | PASS（写入必须审批令牌） |
| 无匹配模型明确说明 | PASS |
| 不静默切到禁用服务 | PASS |

## 下一轮

P12：对话会话 +（尽量）流式 + 候选待办审批写入真实闭环。
