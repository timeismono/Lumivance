# UI3 · U02 视觉对照

## 真源

- `docs/ui3/Lumivance-Preview.html`（及 design-pack 同步副本）
- 打包：`android/app/src/main/assets/living/index.html`（Android embed CSS）
- Shell 绑定：`living/living-shell.js`（不替换基础 CSS/Canvas）

## 本轮证据

| 项 | 状态 | 路径 |
|----|------|------|
| HTML Preview 截图 | **有** | `docs/ui3/evidence/u02/html-shots/preview-full.png` |
| Android 五页实机截图 | **BLOCKED** | MuMu adb `127.0.0.1:16384` 本会话离线 |
| 并排对照 / 录屏 | **BLOCKED** | 依赖实机 |
| 静态差异分析 | 待设备恢复后补测 | — |

## 对照方法（设备恢复后）

统一：暖白主题、默认字号、视口、空/真实数据状态、动画采样时刻。  
动态 Orb/指示器单独评价，不以单帧像素差一票否决。

## 已知还原说明

- 底栏 / Orb / Bento / Prompt 直接来自 Preview，未 Material 化。
- Today/Life/Assistant/Memory/Me 内容改为真实投影或诚实空状态（去掉示例待办/假 AI 回答）。
- Voice 页去掉假听麦/假字幕。
