# P27 — 真实试用、视觉与可访问性

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS（Beta 准备）** · `versionName=0.9.0-beta`（无新 semver 里程碑 tag；功能基线仍为 v0.9.0）

## 交付

- 视觉：字阶 `Type.kt`、Theme 高对比度方案、DESIGN-SYSTEM / PD-12 Beta 收敛
- 可访问性：`minTouchTarget`、导航/状态语义、离线/错误 liveRegion、高对比度开关
- 对比度单测：`ContrastTest`（主文字 AA）
- 试用：`docs/trial/BETA-CHECKLIST.md` + `FEEDBACK.md`
- 壳标注：**Beta 试用版**

## 证据

```text
assembleDebug PASS → app/build/outputs/apk/debug/app-debug.apk (~9.6MB) · 2026-12-09 09:20 Asia/Shanghai
node scripts/contrast-check.mjs → CONTRAST_OK（主文字/危险色 AA；muted 大字 AA）
Gradle testDebugUnitTest：BLOCKED（GradleWorkerMain ClassNotFoundException，环境 worker  classpath）
修复：LocalMemoryStore.create 类型错误（否则无法编译）
Gradle Wrapper 已落仓
```

## 未宣称

外部用户招募已批准、品牌字体商用授权完成、无障碍正式认证、正式商店上架、真机 TalkBack 录屏。
