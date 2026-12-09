# UI3 · 视觉组件注册表（U02）

> 命名可演进；**效果**必须保留，禁止同名空壳。

| 组件 | 类别 | 实现来源 | React Bits? | 授权/说明 | Token | 动效开关 | a11y | 降级 |
|------|------|----------|-------------|-----------|-------|----------|------|------|
| Color/Type/Space/Shape | Foundation | U01 Compose tokens + Preview CSS vars | 否 | 内部 | LumiTokens / `--*` | n/a | sp 字号 | 高对比主题 |
| MotionPolicy | Foundation | U01 + experience prefs | 否 | 内部 | reduce/lowPower | FULL/REDUCED/NONE | prefers-reduced-motion | 停 RAF |
| GlassSurface / nav glass | Surfaces | Preview `.nav` backdrop-filter | 概念对齐 | Preview 资产 | `--nav` | reduce 关 blur 可保留静态 | focus-visible | 实色底 |
| Aurora / soft bg | Surfaces | Preview hero / gradients | 否 | Preview | warm white | motion | — | 静态渐变 |
| BentoCard / Magic Bento | Surfaces | Preview `.bento .tile` | 概念 | Preview | shapes | hover | button | 去 hover |
| SpotlightCard | Surfaces | Preview block/hero | 概念 | Preview | — | — | — | 静态 |
| SpecularButton | Controls | Preview `.primary` | 概念 | Preview | accent | — | button | 平面按钮 |
| SpringCheck | Controls | Preview `.check` + shell | 概念 | Preview | — | — | aria-pressed | 无动画 |
| SquishSwitch | Controls | Identity 资产 / Me 设置 | 概念 | Identity | — | reduce | switch | 瞬时 |
| LumiOrb | AI | Preview `drawOrb` Canvas | 否 | Preview | accent/speed | startCanvas | aria-hidden | 单帧 |
| PromptBar | AI | Preview `.prompt` + shell | 概念 | Preview | — | energy class 仅真实 pending | textarea label | 无 energy |
| VoicePill / CallChip | AI | Voice 入口预留 | 概念 | — | — | U04 | — | 文案诚实 |
| StatusMark | AI/Feedback | Identity / Preview statusdot | 否 | — | — | — | — | 静态 |
| GooeyNav | Navigation | Preview `.navindicator` | 概念对齐 React Bits Gooey | Preview | — | motion | aria-current | 无滑动指示 |
| AnimatedList | Navigation | Preview `.list` / shell | 概念 | — | — | — | — | 静态列表 |
| FadeContent | Navigation | Preview `.reveal` | 概念 | Preview | — | motion | — | 无 reveal |
| GradualBlur | Navigation | Preview blur / 底栏 | 概念 | Preview | — | reduce | — | 无 blur |
| SwipeToast | Feedback | `#u02toast` | 否 | 自主 | — | opacity | live 可加 | 即时 |
| Empty/Error/Loading | Feedback | shell emptyState / answer pending | 否 | 自主 | — | — | 文本 | 静态 |
| Module Registry UI | Life | `ShellProjections.life` | 否 | 契约 | — | — | — | unavailable 标注 |

## React Bits

官方文档：https://www.reactbits.dev/get-started/index  
本轮 **未** 引入 npm React Bits 包；视觉以 `Lumivance-Preview.html` 原始 CSS/Canvas 为准，组件语义对齐，避免 CDN 依赖。
