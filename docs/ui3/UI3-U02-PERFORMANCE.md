# UI3 · U02 性能记录

## I04 参考

Identity 冷启动壁钟中位 **3027ms**（设备 V2344A / Android 12 / IdentityExperienceActivity）。  
**仅作历史参考，不作跨设备结论。**

## U02 本会话

| 项 | 状态 |
|----|------|
| HybridActivity 冷启动对比 | **BLOCKED** — 模拟器 adb 离线，未采到有效样本 |
| 一级导航切换 | **BLOCKED**（设备） |
| WebView 内存 / FPS | **未测** — 不编造 |
| 后台动画 | Preview `visibilitychange` + `startCanvas` 停 RAF；shell 不并行跑隐藏页独立 RAF |

## 工程措施

- 单 WebView，Tab 切换不重建。
- 投影按需 `queryProjection`；`projectionDirty` 刷新。
- Orb 仅在 DOM 存在 canvas 时动画。
- `reduceMotion` / `prefers-reduced-motion` 停连续特效。

## 恢复设备后必测

同机同法：force-stop → start HybridActivity → screencap 壁钟；记录与 I04 中位对比（同方法）。
