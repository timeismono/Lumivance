# LI01 · Liquid Interaction 基线审计

日期：2026-12-11。源码基线 `9a50281b6eeff662823aef209ba4efc20a019242`，原分支 `feature/g03-orbit-cinematic-4.2`，工作区干净。独立实施分支 `feature/li43-liquid-interaction`。Android 基线 g03.11 / 53；根 VERSION 与 CURRENT 落后于 G03，不能用作当前验收结论。

## 实际入口与风险

| 层 | 实际位置 | 审计结果 / 优先级 |
|---|---|---|
| 桌面 | LauncherActivity → IdentityExperienceActivity → HybridActivity | Manifest 唯一 Launcher；其他业务 Activity 不导出。合并 Manifest 和恶意入口需构建后复验 |
| 身份 | assets/identity + IdentityBridge | 保留 Orbit 3800ms、LocalLock 优先、真实认证；本轮不重写认证 |
| 主壳 | assets/living/index.html → ll4-boot.js → living-shell.js | vanilla JS、单 WebView；适合原地增量，无需 React |
| 路由 | ll4-boot navStack；shell patchNav | 单栈已有回归；缺来源卡片、布局就绪与转场取消协调，LI02 优先 |
| 渲染 | render/safeRender | innerHTML 重建内容区；异步投影/流式更新也触发，可能丢输入、焦点和 Canvas；不得把每次刷新都当页面导航 |
| 返回 | lumiBack + 原生 OnBackPressedCallback | 普通返回已接；预测返回进度/取消未接；modal.remove 无退出生命周期 |
| 状态 | proj、agentUi、studioUi、pcUi、voiceUi | 状态分别维护，初始 null/空数组/错误混用；LI04 建立统一可复用契约，禁止伪造数据 |
| 动效 | MotionPolicy.kt / LumiEngine / personal config | 多套配置需聚合；personal motion 有 reduceMotion/speed/pageTransition；必须保留六主题与五质量档 |
| GPU | Strands / Electric / Canvas | 引擎 mountAll 会销毁重挂；FPS sampler 常驻 RAF；LI06 需实测上下文与后台工作，不能声称60FPS |
| 隐私 | 临时视觉层/编辑草稿 | 只限内存，后台与身份门禁立即清除；严禁序列化私密页面到磁盘/localStorage |

## 页面覆盖计划

五主页面：today/life/assistant/memory/profile。
子页面：voice/agent/studio/privacy/appearance/about/schedule/journal/module/layout/modelCenter/control/welcome/designStudio/layoutStudio/aiDesigner/visualLab/audioDiag。

LI02 优先 Life 模块卡片、Today 待办入口、Me 设置卡片的展开与返回；通用路由采用轻量空间位移，不能用统一淡入冒充卡片共享元素。滚动/焦点/编辑恢复与转场中断独立测试。相册 overlay、多级 Sheet、编辑确认及业务状态逐阶段补齐，不将通用 CSS 选择器视为全部页面验收。

## 设计来源与许可

沿用 `docs/living-light-4/design-quiet-intelligence/`、`docs/orbit-cinematic-4.2/design/`，以及现有 Lumi Visual Engine、Strands、Electric Border。Orbit Identity 4.1 独立目录尚未发现，4.2 是现有身份设计资产；不臆造缺失稿。

2026-12-11 实际访问 React Bits 官方目录、Glass Surface / Magic Bento / Fluid Glass 页面、SpotlightCard / GlassSurface / GooeyNav 官方源码与 LICENSE.md。当前许可证为 **MIT + Commons Clause**，不是无附加限制的 MIT。需要保留版权与条款，不允许单独出售/再分发组件或移植包。研究清单、版本与依赖细项在后续来源表逐项记录，未研究者不得写“已复用”。

共享元素选 WAAPI + FLIP：不依赖 WebView 新版 View Transition API，不新增 React/GSAP、远程脚本或 WebGL 上下文。原生预测返回参考 AndroidX BackEventCompat 回调，有条件支持；无对应系统环境仅作兼容测试，不能冒充系统手势实测。

## 门禁

LI01 审计结果 PARTIAL：结构与风险已定位；原机实际构建、运行、逐帧、TalkBack及完整业务矩阵待执行。G01 及历史 BLOCKED 未销账。LI02 只动视觉生命周期及必要原生回调，基础身份与审批安全如有新失败则隔离并停止扩大视觉集成。paymentsEnabled=false；PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
