# LI03 · 触屏聚光、材质与稳定导航

建立 `li-surface.js/css`，不新增依赖。沿用现有主题；普通卡片用边缘高光/表面渐变/柔影，导航轻磨砂、Prompt聚焦表面、Sheet不透明优先。真正折射仍由现有Lumi着色器承担，未将CSS高光包装成完整GlassSurface物理折射移植。五级完整光学材质尚未验收，阶段PARTIAL。

触屏Pointer坐标驱动局部聚光，移动超过8px立即取消按压，不捕获滚动，不做无触摸的假hover，不建立常驻RAF。系统减少动效和Static/Eco/高对比度分别降级。

导航按钮DOM在结构未变化时复用，选中胶囊以WAAPI移动，不再每次数据刷新重建。恢复实际路由选中项；固定5入口，不重建WebView。材质参数读取现有Personal Config的安全有界字段，不创建第二份用户配置。

来源研究：2026-12-11 React Bits `c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3` 的SpotlightCard、GlassSurface、GooeyNav源码及官方GlassSurface/MagicBento/FluidGlass示例页面。Spotlight坐标与表面/边缘分层思路用于原生vanilla实现；未直接复制组件，未引入React/Three/额外WebGL。官方现版本包含比项目需求更复杂的常驻着色器调度，故不全量移植。官方当前许可证MIT+Commons Clause，禁止将组件或移植组件包作为单独商品再分发。既有Strands/Electric来源沿用原交付，公开商用法务限制不自动解除。

官方资料：
- https://www.reactbits.dev/components/glass-surface
- https://www.reactbits.dev/components/magic-bento
- https://www.reactbits.dev/components/fluid-glass
- https://github.com/DavidHDev/react-bits/blob/c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3/src/content/Components/SpotlightCard/SpotlightCard.jsx
- https://github.com/DavidHDev/react-bits/blob/c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3/src/content/Components/GlassSurface/GlassSurface.jsx
- https://github.com/DavidHDev/react-bits/blob/c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3/src/content/Components/GooeyNav/GooeyNav.jsx
- https://github.com/DavidHDev/react-bits/blob/c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3/LICENSE.md

其他指定组件（CardSwap/ScrollStack/TiltedCard/AnimatedList/Stepper等）尚未逐项完成依赖与参数评估，不宣称复用；避免无关插件堆叠。研究与实际触屏效果、依赖成本不同，后续逐页选用。
