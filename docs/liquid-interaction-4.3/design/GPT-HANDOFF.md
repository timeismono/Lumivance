# Lumivance 4.3 — Liquid Interaction 交接

以 Liquid-Interaction.html 的实际视觉、组件 CSS 与交互行为为本轮参考。先打开 HTML，实际操作 Life → 日程卡片 → 返回，以及 Me → Liquid Lab → 骨架、空、错、离线及局部刷新。保留 Orbit Cinematic 4.2 独立启动及身份设计，不用此原型的简化欢迎页替换它。

## 实施要求
- 审计实际 G01/G01.1/LI 基线；唯一 Launcher、可信服务连接、访客 AI、LocalLock、Native Bridge 等 P0 必须保留。不要整体重写业务。
- 原型延续 LL4 的本地 CSS/Canvas，增加液态玻璃层次、触摸坐标聚光、导航指示器、共享元素转场、独立状态示例。不是 React Bits 官方组件移植。正式工程优先查阅 React Bits 实际组件源码/许可证，复用现有 Strands / Electric Border，并以成熟 Glass Surface / Magic Bento / Spotlight Card / Gooey Nav 等实际可用实现提升视觉。不要为了库重写整个项目；不使用不可信 CDN。
- 重点参考 JS `navigate`, `transition`, `fallbackTransition`, `decorate`, `renderScheduleState`, `demoState`。原型使用 View Transition API（支持时）或本地几何动画兼容路径。正式工程以稳定业务 ID 记录来源路由、卡片、滚动位置、主题和身份；从详情返回时先恢复目标布局，最后一帧与真实卡片完全对齐；处理动画中断、目标卡片缺失、手势取消、数据变更与安全锁。不得以固定延时掩盖问题。原型回退路径为概念实现，需在目标 WebView 上严格验收。
- 玻璃材质优先用于导航、浮层、重点卡片；聚光跟随触摸坐标；真实状态驱动加载和业务动画。所有页面必须具有对应 skeleton、loading、refresh、empty、error、offline、permission 状态。此原型只完整演示日程的状态组件，正式版应将真实状态系统应用到所有需要的页面。保持可读性、48dp 触控、减少动效和质量降级。
- 原型本地演示数据、预置 AI 计划、模拟语音、示例模块、模拟延迟与状态按钮不得进入正式业务。真实凭证只能由可信原生链路处理。模拟系统状态栏、手机外框、左右预览控制面板不得打包进 APK。
- 使用 MuMu 和授权 Android 真机检查正反向动画逐帧、系统返回、键盘、滚动恢复、异常状态、帧时间与内存；保留所有既有 BLOCKED 状态，不能用 Chromium 测试冒充真机测试。公开发布仍 NO_GO_PUBLIC，支付关闭。
- 每个阶段独立提交，交付实际截图/录屏、APK SHA-256、测试与回滚。以所有者实际体验为准。
