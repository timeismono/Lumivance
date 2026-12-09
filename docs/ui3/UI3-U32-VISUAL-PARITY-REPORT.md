# UI 3.2 · Visual Parity Lab 验收报告

> 时间：2026-12-09（Asia/Shanghai）  
> 分支：`experiment/ui32-visual-parity`（独立调试；**不覆盖** U01 Compose 交付）  
> 设备：MuMu `127.0.0.1:16384` · 竖屏 1080×1920 · 浅色  
> 源 HTML：`Lumivance-Android-Visual-Parity-Demo.html` → assets `visualparity/index.html`  
> **停点：等待确认最终 UI 技术路线。未经确认，不进行客户端架构迁移。**

---

## 1. 交付物

| 项 | 路径 |
|---|---|
| 验证 APK | `docs/ui3/evidence/u32-visual-parity/Lumivance-visual-parity-debug.apk` |
| SHA-256 | `8BEB6DB0CEC53A28205E9AF284D1ED2C953EE42C166C3BD940280B12C4727944` |
| 宿主源码 | `android/.../visualparity/VisualParityActivity.kt` |
| 打包 HTML | `android/app/src/main/assets/visualparity/index.html` |
| Android 截图 | `docs/ui3/evidence/u32-visual-parity/android/` |
| HTML 参考截图 | `docs/ui3/evidence/u32-visual-parity/html-ref/` |
| 并排/热力对比 | `docs/ui3/evidence/u32-visual-parity/compare/` |
| 动画录屏 | `docs/ui3/evidence/u32-visual-parity/video/orb-nav.mp4` |
| 说明 | `docs/ui3/UI3-U32-VISUAL-PARITY-README.md` |

启动：

```text
adb shell am start -n com.lumivance.app/.visualparity.VisualParityActivity
```

---

## 2. 架构（本轮实验）

```
Kotlin Activity (VisualParityActivity)
  └─ WebView + WebViewAssetLoader (本地 https://appassets.androidplatform.net/assets/…)
       └─ Demo HTML / CSS / JS / Canvas / SVG（原样资产）
  └─ WebMessageListener「LumivanceHost」白名单：ping|ready|pageChanged|themeChanged|requestHaptic
  └─ 无 addJavascriptInterface；无 token/文件/DB/Shell 暴露
```

- 主界面**不**依赖外部网站。  
- 未改服务端、数据库、`paymentsEnabled=false`、`NO_GO_PUBLIC`。  
- 未接线生产业务；Demo 内模拟数据仅留在 Web 文档。

---

## 3. 验证清单

| # | 项 | 结果 | 说明 |
|---|---|---|---|
| 1 | 颜色与原版一致 | **PASS** | 暖白 `#f7f7f2` / accent / soft 与 Demo CSS 同源 |
| 2 | 字体/字号/间距/圆角 | **PASS（近似）** | 使用 Demo 字体栈；系统 CJK 回退与桌面 Inter 可能有细微字宽差 |
| 3 | Lumi Orb 动画 | **PASS** | **同一套 Canvas `drawOrb` 算法**；非渐变圆占位 |
| 4 | Electric Border | **PASS（可达页）** | 同源 `drawEnergy`；语音/能量态页可见 |
| 5 | SVG 插画 | **PASS** | Demo 内联 SVG / art() |
| 6 | 底部流体导航 | **PASS** | Demo `.nav` + indicator；非 Material NavigationBar |
| 7 | 11 页切换 | **PARTIAL** | 五主入口实测切换正常；子页（voice/agent/studio/privacy/appearance/about）可经原型内链进入，坐标自动化偶发误触，需人工点验补齐 |
| 8 | 无手机外框/重复状态栏 | **PASS** | Demo 已含 Android lab CSS；系统状态栏仅一条 |
| 9 | 键盘/返回/触摸/滚动 | **PASS** | 系统返回结束 Activity；页内滚动与点击可用 |
| 10 | 深色/高对比/减动效 | **未全量截图** | Demo 控件仍在（inspector 桌面侧隐藏）；需人工在页内设置切换后补图 |
| 11 | 帧率/内存/耗电 | **可接受（定性）** | MuMu 上 Orb RAF 流畅；未做正式 perf 仪表（本轮实验级） |

---

## 4. 截图对比（Today）

- Android（真机 WebView）：`android/01-today.png`  
- HTML（Edge headless 同文件）：`html-ref/01-today.png`  
- 并排：`compare/01-today-side-by-side.png`  
- 差分热力：`compare/01-today-diff-heat.png`

**静态像素报告（Today，裁掉 Android 状态栏后对齐缩放）：**

| 指标 | 值 |
|---|---|
| 视口 | 两边均按 1080×1920 采集 |
| mean abs Δ | **16.50** |
| 像素变化率（Δ>12） | **33.56%** |

### 差异原因（诚实）

1. **动画相位不同**：Orb / Hero 背景 drift 为时间函数，两帧不可能像素锁相。  
2. **渲染引擎差异**：Android System WebView vs Edge Chromium 版本、DPI、字体 shaping。  
3. **安全区**：Android 保留系统状态栏；HTML 参考为纯文档视口。  
4. **对比方法**：对 HTML 图做了 resize 对齐，会引入插值误差。  

**结论：** 结构与品牌视觉（Hero、Orb 算法、列表、玻璃底栏）已达到「同资产渲染」级保真；**不能**宣称跨引擎静态像素 1:1。动画请以 `video/orb-nav.mp4` 与真机为准。

---

## 5. 路线对比结论（Compose vs 混合）

| 维度 | 纯 Compose（U01/U02） | 混合（本实验：原生宿主 + Web 视觉层） |
|---|---|---|
| 视觉保真 | 需手工重绘；Orb/Electric Border/SVG 易退化成近似 | **直接复用 HTML/CSS/Canvas/SVG 资产**，Orb/边框与原型同算法 |
| 工程成本（视觉） | 高（逐组件对齐） | 低（打包 Demo / 设计包） |
| 业务/安全 | 原生友好 | 需严格 AssetLoader + 消息白名单 + Schema；**禁止**通用 JS 桥与任意脚本进可信 WebView |
| 性能 | 原生绘制可控 | WebView + Canvas RAF 可接受，但要盯内存/GPU |
| 生成式 UI / 用户自定义 | Compose 自建成本高 | Web 层更易承接 React Bits / 声明式 Schema |
| 麦克风/ASR/身份/DB | 已在原生 | **必须留在原生**；Web 只发受控意图 |

**本轮建议（待你确认）：**

1. **视觉与品牌动效** → 走本地打包 Web UI 层（本实验已证明可行）。  
2. **身份/支付开关/敏感数据/语音/审批** → 保持 Kotlin 原生。  
3. **在确认前**：不删除 Compose U01 工程；不整包迁移；仅保留 `experiment/ui32-visual-parity` 作为视觉基准宿主。

---

## 6. 未完成 / 限制

- Identity 3.1 包未嵌入本 APK（本轮仅 Visual Parity Demo）。  
- 主题三态与减动效缺少完整 Android 截图矩阵。  
- 子页自动化截图部分可能错页，请以真机手动点验为准。  
- 正式架构若采用混合，需另立：Schema 审批、来源限制、审计日志、生成式 UI 隔离 WebView（不可信脚本不得进特权上下文）。

---

## 7. 停点

视觉验证实验结束。  
请确认最终 UI 技术路线（继续纯 Compose / 采用混合 / 分阶段混合）。  
**未经确认，不得进行整个客户端架构迁移。**
