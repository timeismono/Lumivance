# Lumivance UI 3.0 · Living Light — U01 设计系统报告

> 完成时间：2026-12-09（Asia/Shanghai）  
> 基线：`ui/living-light-v3` @ `f98a2bf`（U00）  
> **本轮范围：统一原生设计系统基建。不是完整页面重构。停止于此，等待验收后才可进入 U02。**

---

## 1. 结论（一句话）

已落地 Living Light Tokens / `LumivanceTheme` / MotionPolicy / 基础 Compose 组件库 / Debug-only Design Gallery，并产出可安装 debug APK；业务页尚未按新组件全面重绘，正式导航未暴露调试入口。

---

## 2. 交付清单对照

| # | 要求 | 状态 |
|---|---|---|
| 1 | 完整设计系统源码 | **DONE** · `android/.../ui/designsystem/` |
| 2 | 基础 Compose 组件库 | **DONE** · `components/LumiComponents.kt` |
| 3 | 统一主题系统 | **DONE** · Living Light / 深森林夜色 / 高对比 / 跟随系统 / 强调色覆盖 |
| 4 | MotionPolicy | **DONE** · `motion/MotionPolicy.kt` + `LumiVisualState` |
| 5 | Design Gallery | **DONE** · Debug Activity + Screen；`DESIGN_GALLERY_ENABLED` |
| 6–9 | 主题截图 | **PARTIAL** · 无 ADB 设备；交付 token-faithful 静帧（见证据） |
| 10 | Gradle 编译与测试日志 | **DONE / BLOCKED** · assemble **PASS**；unitTest executor **环境失败** |
| 11 | APK 路径与 SHA-256 | **DONE**（见下） |
| 12 | Git 提交与回滚 | **DONE**（见下） |
| 13 | 本报告 | **DONE** |
| 14 | 未完成 / 风险 / 性能 | **DONE**（§7） |

---

## 3. 工程结构（未强制独立 Gradle Module）

```
ui/designsystem/
  tokens/          LumiColors · Spacing · Shapes · Typography
  theme/           LumivanceTheme · LocalLumiTheme
  motion/          MotionPolicy · MotionLevel · LumiVisualState
  components/      Lumi* 基础组件
  icons/           LumiIcons（语义占位，矢量包 U02+）
  a11y/            LumiA11y
  personalization/ LumiPersonalization ← LocalExperienceStore
  gallery/         DesignGalleryScreen
src/debug/         DesignGalleryActivity + manifest merge
```

兼容桥：`ui/theme/Theme.kt` → 委托至 designsystem，避免打断既有 import。

---

## 4. 主题与个性化能力

| 能力 | 实现 |
|---|---|
| Living Light 默认（暖白） | `LumiPalette.Light` = `#F7F7F2` / `#335E50` |
| 深森林夜间 | `LumiPalette.Dark` = `#101D1A` |
| 高对比度 | `LumiPalette.HighContrast` + 夜色 HC 变体 |
| 跟随系统 | `ThemeMode.SYSTEM` |
| 用户强调色 | `ExperienceStore.accentColorArgb` + Gallery 色板 |
| 系统字体缩放 | Compose `sp`；Gallery 标注大字号提示 |
| 减少动效 / 低性能 | `MotionPolicy.fromPrefs`；体验设置新增开关（不覆盖其它 prefs） |
| 自定义主题版本 | Personalization 快照可扩展；本轮未做多版本云同步 |

禁止项遵守：未开 `RECORD_AUDIO`；未改后端/库表；`paymentsEnabled` 未触碰；公开状态仍为 **NO_GO_PUBLIC**。

---

## 5. 组件与 React Bits 预留

已实现（可交互 + 状态 + 基础语义）：  
`LumiPageScaffold` · `LumiTopBar` · `LumiSectionHeader` · `LumiSurface` · `LumiGlassSurface` · `LumiButton` · `LumiIconButton` · `LumiTextField` · `LumiListRow` · `LumiSettingsRow` · `LumiSwitch` · `LumiCheckbox` · `LumiRadio` · `LumiSlider` · `LumiSelect` · `LumiChip` · `LumiDialog` · `LumiBottomSheet` · `LumiToast` · `LumiSkeleton` · `LumiEmptyState` · `LumiErrorState` · `LumiLoadingState` · `LumiStatusMark`

React Bits（原生近似预留，**禁止 WebView 套壳**）：Glass Surface / Status Mark 本轮有基础；Gooey Nav、Squish Switch 物理形变、Shader Orb、Electric Border、真实语音等属 **U03/U04**，仅通过 `MotionPolicy` + `LumiVisualState` 契约预留。

---

## 6. 构建证据

### 6.1 APK

| 项 | 值 |
|---|---|
| 路径 | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 大小 | 以本地 `app-debug.apk` 为准（约 9.3 MB） |
| mtime | 2026-12-09 10:51 Asia/Shanghai |
| SHA-256 | `03F7F01207A0879969AB1F00A905B3CAC95A0DB3AA16B1AB7979E33604839976` |
| versionName / Code | `1.0.0-candidate` / `31` |

### 6.2 Gradle

| 任务 | 结果 | 日志 |
|---|---|---|
| `:app:assembleDebug` | **BUILD SUCCESSFUL** | 本地 `docs/ui3/evidence/u01/assembleDebug.log`（`*.log` gitignore） |
| `:app:compileDebugUnitTestKotlin` | **SUCCESS** | 本地 `compileUnitTest.log` |
| `:app:testDebugUnitTest` | **FAILED（环境）** | 本地 `testDebugUnitTest.log` · `GradleWorkerMain` CNF |

失败现象（与历史 P 轮一致）：`ClassNotFoundException: worker.org.gradle.process.internal.worker.GradleWorkerMain`。测试源码已编译；执行器无法拉起。**标记：未在本机跑通 JUnit 执行。**

新增测试源码：`MotionPolicyTest` · `LumiThemeResolveTest` · `LivingLightContrastTest`。

### 6.3 截图证据

`adb devices` 为空（无模拟器 / 真机）。交付 Design Gallery **token-faithful** 静帧（色值对齐 `LumiPalette` / `design-tokens.json`）：

| 文件 | 说明 |
|---|---|
| `docs/ui3/evidence/u01/gallery-light-default.png` | 暖白默认 |
| `docs/ui3/evidence/u01/gallery-dark-forest.png` | 深森林夜色 |
| `docs/ui3/evidence/u01/gallery-high-contrast.png` | 高对比 |
| `docs/ui3/evidence/u01/gallery-large-type.png` | 大字号预览 |
| `docs/ui3/evidence/u01/render_gallery_shots.py` | 复现脚本 |

**非设备截图**；验收可用 Debug APK →「我的」→「Design Gallery（仅 Debug）」在真机补拍。

### 6.4 Design Gallery 暴露策略

- `BuildConfig.DESIGN_GALLERY_ENABLED`：debug=`true`，release=`false`
- `DesignGalleryActivity` 仅 `src/debug` + debug Manifest（`exported=false`，非 LAUNCHER）
- 正式导航无入口；LegalPanel 仅在 Debug 显示按钮

---

## 7. 未完成事项 · 授权风险 · 性能

### 未完成（明确不属 U01 宣称完成）

- 五主入口业务页未用 Lumi* 全面替换（→ U02）
- Orb / Energy / Voice Pill / Prompt Bar / Shader（→ U03+）
- 矢量 Icon 包、完整字体授权嵌入
- 真机/模拟器运行截图、JUnit 执行器修复
- 旧 `BrandPalette` 与 Living Light 并存（P27 测试兼容）；后续统一

### 授权风险

- React Bits：仅作交互语义参考，未拷贝源码进仓；后续若引入近似实现须核 LICENSE（MIT + Commons Clause）
- 系统 SansSerif：未嵌入商业字体；上架前确认品牌字体授权

### 性能预检

- MotionPolicy 默认 Orb idle FPS cap 15 / active 30；`reduceMotion`/`lowPower` 关闭连续特效
- Glass 本轮为半透明填充+描边，非实时 blur（避免低端机过载）
- Design Gallery 滚动列表尚无无限动画循环

---

## 8. Git 与回滚

- 分支：`ui/living-light-v3`
- U01 提交：`7f8ed64`
- 回滚：`git checkout ui/living-light-v3 && git reset --hard f98a2bf`（回到 U00 基线）  
  或：`git revert 7f8ed64`
- 勿将本轮描述为「UI 重构已完成」或公开上线。

---

## 9. 验收建议

1. 安装上述 debug APK，打开「我的」→ Design Gallery，切换暖白/夜色/高对比、强调色、减少动效。  
2. 确认 release 构建无 Gallery Activity / 无入口按钮。  
3. 确认现有 Today/Life/Assistant/Memory/Me 业务仍可用（视觉仍为过渡态）。  
4. 通过后授权 U02；**不得自动进入 U02。**
