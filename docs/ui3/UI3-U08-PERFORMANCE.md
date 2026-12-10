# UI3-U08 Performance

## 条件

MuMu `127.0.0.1:16384` · `adb am start -W` · n=10  
原始：`docs/ui3/evidence/u08/perf-cold-raw.json`

| 指标 | U08 | U07（同方法） |
|---|---|---|
| median TotalTime | **2709 ms** | 1993 ms |
| P90 | 4676 ms | 2398 ms |
| max | 5303 ms | 4615 ms |

**不可直接横向定论回归**：本轮测量时有 60min soak 与服务器重启并行，设备负载更高。口径一致但环境噪声大。

## 稳定性

`soak.mjs` 约 60 分钟完成；见 `soak-summary.json`。  
中途因服务端重启出现短暂失败（约 12 次），恢复后持续 `ok`；以文件内 `ok/fail` 为准。
