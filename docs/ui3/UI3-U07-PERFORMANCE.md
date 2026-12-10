# UI3-U07 Performance

## 方法

同一 MuMu `127.0.0.1:16384` · `adb am start -W` · n=10  
原始：`docs/ui3/evidence/u07/perf-cold-raw.json`

| 指标 | ms |
|---|---|
| median TotalTime | **1993** |
| P90 | 2398 |
| max | 4615（首样偏高） |
| min | 1563 |
| mean | ~2263 |

历史口径不同，不可直接横向对比。相对 U06 手工 ~2706ms，本轮统一 am start -W 中位数约 **2.0s**。

## 优化

- 冷启动仅 core 投影  
- 延迟 Agent/Studio/Automation 与 Personal Config  
- 后台降低视觉  
- 不绕过身份/锁

## 渲染

保留 Ultra→Static 降级；隐藏页不要求持续高开销（visibility pause）。  
FPS 目标 60：模拟器未接 GPU profiler → U08 真机补测。
