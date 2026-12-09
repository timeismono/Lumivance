# U03 视觉资产与 React Bits 审计

基线：`6cace2b`

## 已阅读

- Living Light UI 3.0 design pack（含 Preview、tokens、prompts）
- `docs/ui3/Lumivance-Preview.html` / design-pack Preview
- Visual Parity Demo（`VisualParityActivity` + `assets/visualparity`）
- Identity 3.1 / U01 Design System / U02·U02.1 报告
- `assets/living/index.html` + `living-shell.js` 现有 Canvas `drawOrb` / `drawEnergy`

## React Bits（官方存在性）

依据 [reactbits.dev/llms.txt](https://reactbits.dev/llms.txt) 与组件页：

| 名称 | 分类 | U03 采用 |
|------|------|----------|
| Strands | Animations | **是** — 用户提供完整 JS+CSS 源码本地打包 |
| Electric Border | Animations | **是** — 同上 |
| Soft Aurora | Backgrounds | **概念对齐** — CSS 多层极光（未嵌入完整 Perlin shader，避免远程依赖） |
| Glass Surface | Components | **概念对齐** — CSS backdrop-filter + 边缘高光 |
| Silk / Iridescence / Crystalized Ball / Gooey Nav / Gradual Blur / Glare Hover / Spotlight Card / Specular Button / Lattice Loader / Status Mark | 官方存在 | **未整页移植** — 不重写 Living Light；后续按需局部对齐 |

授权与依赖：仅使用用户提供的 Strands / Electric Border 源码（已入库 `docs/ui3/design-pack/.../references/*-user-supplied.txt`），**无 CDN、无远程 JS**。

## 适配结论

- 原始实现为 **WebGL2 (#version 300 es)** React 组件；本轮改编为 **vanilla IIFE**（`lumi-engine/*`），挂入现有 Hybrid WebView。
- 现有 Canvas orb/energy **保留**为 Eco/Static 与回滚路径。
- 不重写五大页面布局；通过引擎挂载 + Visual Lab / Appearance 入口集成。
