# Lumivance UI 3.0 · U01 正式交付验收报告

> 验收执行：2026-12-09 Asia/Shanghai  
> 分支：`ui/living-light-v3`  
> 设备：MuMu Player 12（`127.0.0.1:16384` · 机型 V2344A）  
> **本轮结论：PARTIAL PASS（设计系统主体可验收；业务页未按 Living Light 整页重绘属 U02；单元测试执行器环境阻塞）**  
> **未启动 I00 / U02。**

---

## 1. 一句话结论

U01 统一设计系统（Tokens / Theme / MotionPolicy / 组件库 / Design Gallery / 个性化持久化）在工程中有真实源码与 MuMu 实机截图；业务首页/助手/我的已接新主题色，但布局仍是过渡态 Material 壳，不能宣称 UI 重构完成。

---

## 2. 实现矩阵（源码路径 · 状态 · 证据）

| 能力 | 路径 | 状态 | 测试证据 |
|---|---|---|---|
| LumivanceTheme | `ui/designsystem/theme/LumiTheme.kt`；桥接 `ui/theme/Theme.kt`；`MainActivity.kt` 接线 | **DONE** | MuMu Gallery 暖白/夜色/高对比截图 |
| Design Tokens · Color | `ui/designsystem/tokens/LumiColors.kt`（Light/Dark/HC = `#F7F7F2`/`#101D1A`/`#FFF`） | **DONE** | 与 `design-tokens.json` 对齐；截图 01–03 |
| Typography | `tokens/LumiTypography.kt`（`sp` 字号，跟随系统缩放） | **DONE** | 截图 04（`font_scale=1.35`） |
| Spacing | `tokens/LumiSpacing.kt`（4…40dp · touchMin 48） | **DONE** | Gallery 布局 |
| Shapes | `tokens/LumiShapes.kt`（8…28 · pill） | **DONE** | 截图 05–07 |
| MotionPolicy | `motion/MotionPolicy.kt`（FULL/REDUCED/NONE · `fromPrefs` · `LumiVisualState`） | **DONE** | Gallery 开关；编译 `MotionPolicyTest` |
| 基础 Compose 组件 | `components/LumiComponents.kt`（见 §2.1） | **DONE** | 截图 05–07 |
| Design Gallery | `gallery/DesignGalleryScreen.kt`；`src/debug/.../DesignGalleryActivity.kt` | **DONE** | Debug-only；分区导航 theme/buttons/select/states |
| 个性化持久化 | `data/LocalExperienceStore.kt` + `personalization/Personalization.kt` | **DONE** | theme/HC/reduceMotion/lowPower/accent/energy* prefs；体验设置接线 |
| 深色主题 | `LumiPalette.Dark` + `ThemeMode.DARK` | **DONE** | `02-gallery-dark.png` |
| 高对比度 | `LumiPalette.HighContrast` + prefs | **DONE** | `03-gallery-hc.png`（开关 ON） |
| 系统字体缩放 | Typography 全 `sp`；无硬编码 `dp` 字号 | **DONE** | `04-gallery-large.png`（系统 `font_scale=1.35`） |
| 减少动效 | `reduceMotion` → `MotionLevel.NONE` | **DONE** | Gallery/体验设置开关；策略单元测试源码已编译 |
| 低性能降级 | `lowPowerVisuals` → `MotionLevel.REDUCED` · 关闭连续特效 | **DONE** | Gallery 开关 |

### 2.1 组件清单

| 组件 | 文件内符号 | Gallery 展示 |
|---|---|---|
| LumiPageScaffold / TopBar / SectionHeader | ✓ | 全页 |
| LumiSurface / LumiGlassSurface | ✓ | 截图 07 |
| LumiButton（主/次/危险/禁用/加载） | ✓ | 截图 05 |
| LumiIconButton / TextField | ✓ | 05 |
| LumiListRow / SettingsRow | ✓ | 06 |
| LumiSwitch / Checkbox / Radio / Slider / Select / Chip | ✓ | 01/06 |
| LumiDialog / BottomSheet / Toast | ✓ API | Dialog/Sheet 未单独截图（代码就绪） |
| LumiSkeleton / Empty / Error / Loading / StatusMark | ✓ | 07 |

### 2.2 未完成 / 非本轮范围

| 项 | 说明 |
|---|---|
| 业务五页 Living Light 重绘 | **U02**；今日/助手/我的仅为主题色覆盖旧壳 |
| Glass 真模糊 / Orb Strands | **U03**；现为半透明填充+描边 |
| Specular / Electric 物理级动效 | 预留 MotionPolicy；未做 Shader |
| JUnit 进程执行 | `GradleWorkerMain` CNF（环境）；`:compileDebugUnitTestKotlin` **PASS** |
| 矢量 Icon 包 | `LumiIcons` 语义占位 |
| Dialog/BottomSheet 独立 MuMu 截图 | 代码有，验收未弹窗截 |

---

## 3. 视觉验收（MuMu 真实运行 · 禁止 HTML 替代）

目录：`docs/ui3/evidence/u01/acceptance/`

| # | 文件 | 内容 |
|---|---|---|
| 1 | `01-gallery-light.png` | Living Light 暖白默认 |
| 2 | `02-gallery-dark.png` | 深森林夜色 |
| 3 | `03-gallery-hc.png` | 高对比（开关开启） |
| 4 | `04-gallery-large.png` | 系统大字号 `font_scale=1.35` |
| 5 | `05-buttons-fields.png` | 按钮 + 输入 |
| 6 | `06-switches-select.png` | 开关/勾选/单选 |
| 7 | `07-surfaces-states.png` | Surface/Glass + 状态/加载/空/错 |
| 8 | `08-app-today.png` | 当前 APP 首页「今天」 |
| 9 | `09-app-assistant.png` | 当前「助手」 |
| 10 | `10-app-me.png` | 当前「我的」 |

**观感评注（验收员可见）：** Gallery 暖白留白与组件一致性达标；业务页仍偏信息堆叠、底栏为旧 NavigationBar，高级感明显弱于 `Lumivance-Preview.html`——属 U02，不计入 U01「设计系统已交付」否定项。

MuMu 为平板横屏（约 2208×1080 逻辑宽）；非手机竖屏构图。

---

## 4. 工程验收

### 4.1 Gradle

| 任务 | 结果 | 日志 |
|---|---|---|
| `:app:assembleDebug` | **BUILD SUCCESSFUL** | `acceptance/assemble.log` / `acceptance-assemble.log` |
| `:app:compileDebugUnitTestKotlin` | **SUCCESS** | 同上链路 |
| `:app:testDebugUnitTest` | **FAIL（环境）** | `acceptance/unit-test.log` · `ClassNotFoundException: GradleWorkerMain` |

### 4.2 APK

| 项 | 值 |
|---|---|
| 路径 | `android/app/build/outputs/apk/debug/app-debug.apk` |
| 大小 | 9,895,816 bytes |
| mtime | 2026-12-09 12:18 Asia/Shanghai（Me 崩溃修复后重建） |
| SHA-256 | `18FDFFC4F6C83453E29428D95903E397BC8AF662E54264AC88CCFC1A14EE4F57` |
| versionName / Code | `1.0.0-candidate` / `31` |

### 4.3 API 回归（本机 `127.0.0.1:3000`）

| 端点 | 结果 |
|---|---|
| GET `/health` | `status=ok`（database.configured=false） |
| GET `/v1/release/status` | **`publicLaunch=NO_GO_PUBLIC`** |
| GET `/v1/billing/policy` | **`paymentsEnabled=false`** |
| POST `/v1/identity/guest` | **ok** · `kind=guest` · 返回 sessionToken（未写入本报告明文） |

### 4.4 本轮缺陷修复（U01 相关稳定性）

| 缺陷 | 修复 |
|---|---|
| 「我的」嵌套 `verticalScroll`（`SensitiveScreen` 在 Me 滚动 Column 内）→ Compose `IllegalStateException` | 去掉 `SensitiveScreen` 内层滚动，由 Me 父级滚动 |

---

## 5. Git 与回滚

| 项 | 值 |
|---|---|
| U01 功能提交 | `7f8ed64` |
| 验收期修复将追加提交 | Gallery 分区导航 · Me 滚动崩溃修复 · 本报告 |
| 回滚到 U00 基线 | `git reset --hard f98a2bf` |
| Identity / U02 | **未启动**（Identity 仍 QUEUED） |

---

## 6. 验收建议勾选

- [ ] MuMu 打开 Design Gallery，切换暖白/夜色/高对比/减少动效  
- [ ] Debug 有 Gallery；Release 无入口（`DESIGN_GALLERY_ENABLED=false`）  
- [ ] 今天/助手/我的可进入且不再崩溃  
- [ ] 确认 `paymentsEnabled=false` / `NO_GO_PUBLIC`  
- [ ] 同意：U01 = 设计系统基建，≠ 完整页面 Living Light 重构  

**正式验收通过后**，可按你指令启动 I00 或 U02（二者均不自动执行）。
