# UI3-U06 Performance

## MuMu 条件

设备：`127.0.0.1:16384`（MuMu）  
APK：`docs/ui3/evidence/u06/Lumivance-u06-debug.apk`

| 指标 | 结果 |
|---|---|
| 冷启动（force-stop → start 近似） | ~2706 ms（`PERF-COLD.txt`） |
| 主题切换 | 服务端 apply + 本地 token 应用；不重建 WebView |
| 布局草稿保存 | 单次 PUT draft；冷启动不加载全部历史 |
| 历史版本 | 列表按需 `history`；恢复单次 restore |
| 私人主题 | 每空间最多 20；非冷启动全量加载 |

## 约束遵守

- 禁止个性化导致反复重建整个 WebView  
- 冷启动不加载全部私人主题/历史/动态模块（按需 API）  
- orb/blur 参数有上限，防止 GPU 无限增长  
