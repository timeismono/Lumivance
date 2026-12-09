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
adb shell am start -n com.lumivance.app/.hybrid.HybridActivity --ez seedTodo true --es seedTitle "P2本机投影验证"
```

MuMu 证据（`docs/ui3/evidence/hybrid-p2/`）：

- `01b-today-list.png`：今日列表已替换为 **LocalLifeStore** 数据（含「P2本机投影验证」），并显示「添加本机待办 / bridge v2 · 已接 LocalLifeStore」
- Bridge 日志：`ready` + 多次 `queryProjection` ok
- `ApprovalActivity`：**exported=false**（仅由 `HybridActivity` 经 `ActivityResult` 拉起，防止外部直启）

APK SHA-256：见同目录 `APK-SHA256.txt`

## 下一阶段（P3，未开始）

语音 / Identity 原生接线；生成式 UI 隔离 WebView。
