# UI Hybrid P2 · 投影与审批写入

> 时间：2026-12-09（Asia/Shanghai）  
> 分支：`feature/hybrid-ui`  
> `paymentsEnabled=false` / `NO_GO_PUBLIC`：未改

## 完成

| 能力 | 实现 |
|---|---|
| `queryProjection` resource=`today` | `LifeProjection` ← `LocalLifeStore` 只读摘要 |
| `capabilityIntent` | 入队 `PendingCapabilityStore` → `ApprovalActivity` → `CapabilityExecutor` |
| Web 叠加 | `assets/visualparity/hybrid-overlay.js` 替换 Today 列表为真实投影 |
| 安全 | 写入一律审批；拒绝 `shell.*` / secret 参数；无通用 JS 桥 |

允许：`todo.create|update|delete`，`schedule.create|delete`。

## 验证

```text
adb shell am start -n com.lumivance.app/.hybrid.HybridActivity --ez seedTodo true
```

今日列表应显示「P2 本机投影验证」；点勾选/添加/删除会弹出原生「批准并执行」。

## 下一阶段（P3，未开始）

语音 / Identity 原生接线；生成式 UI 隔离 WebView。
