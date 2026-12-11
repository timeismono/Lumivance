# 组件研究与来源

官方索引：https://www.reactbits.dev/get-started/index 。2026-12-11访问、运行官方Glass Surface / Spotlight Card / Gooey Nav效果，截图在evidence/components；源码固定到`c58b18c20c0ef0e22a22b01fec3ae2ff59f5d5e3`，31个指定组件的源码文本获取、导入项、可提取参数、SHA-256见source-inventory.json。自动提取不是完整人工安全审计，未提取的参数仍需核查；每个组件不等于已引入App。

人工重点研究SpotlightCard的坐标/表面分层、GlassSurface的WebGL折射/背景捕获成本、GooeyNav的着色器胶囊。LI43使用本地自主vanilla实现，无新增React/GSAP/Motion/OGL/图标库依赖；不直接复制31个组件。成熟算法思路用于触屏适配，真实光学透镜继续复用已有Strands。旧Strands/Electric版权来源与商业化条件仍按原交付待确认，不因本轮研究自动解除。

当前React Bits许可证为MIT + Commons Clause，允许按其条件纳入应用，但限制单独售卖/再分发组件、组件包和移植组件。禁止将其宣传成无附加限制MIT。引入代码时必须随包保留对应版权和完整许可，并逐项核对图标/图片/附带依赖；本轮未新增此类第三方运行时代码。官方示例截图只用于内部研究，不作为产品美术资源。

研究取舍：FluidGlass/GlassIcons增加GL/光学成本；ReflectiveCard可能涉及camera/video，不引入相机权限；RippleDistortion引入OGL；AnimatedContent依赖GSAP/ScrollTrigger；CountUp/Stack涉及motion/react；其余列表/卡片/导航只在具体业务收益成立后选用，未为视觉替换当前架构。
