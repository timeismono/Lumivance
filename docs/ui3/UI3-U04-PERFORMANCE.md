# UI3-U04 Performance

测量环境：MuMu Player 12 · ADB `127.0.0.1:16384` · 本机 Nest `127.0.0.1:3000`。

## 冷启动（HybridActivity）

| 方法 | 结果 |
|---|---|
| PowerShell Stopwatch ×5（force-stop → start） | `2353,6201,2977,1727,2081` · **median 2353ms** |
| `am start -W` TotalTime 样本 | 2210ms |
| U03 报告对照 | 1178ms（不同轮次/口径；**不宣称本轮更快**） |

## 模型链路（本机服务端）

| 指标 | 样本 |
|---|---|
| Ping MiniMax | ~1–2s（含网络） |
| Stream 短回复首包到完成 | `stream-deltas.txt` ~5s 量级 |
| 周末场景（含上游） | ~11.5s latency 记入 usage ledger（`avgLatencyMs`） |
| 用量未知 | stream 路径 `usageUnknown=true`（上游 SSE 未回传 usage） |

## 客户端

- WebGL Orb 沿用 U03 分级；本轮未重测 GPU 帧时间（无虚报 FPS）  
- 后台：离开 voice 页 stop 采集；LocalLock / onDestroy release  

## 区分

网络延迟（上游）≠ 服务端编排 ≠ WebView 渲染。证据未混合伪造。
