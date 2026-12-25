# H04 开源项目评估

> 查证日期：2026-12-25（Asia/Shanghai）
> 范围：nowinandroid、compose-samples、lottie-android、compose-shimmer、coil、react-bits、kizitonwose Calendar、vico、echarts、open-webui、assistant-ui、Vercel AI SDK、Google A2UI、LangGraph、AFFiNE、Logseq、AppFlowy，共 17 个候选。
> 性质：评估文档。**本文不引入任何依赖、不改构建配置**；下文「条件采用」均指未来满足触发条件后另行立项、单独评审与真机/构建验证，不构成 H04 的采用决定。
> 许可证结论以官方仓库 `LICENSE` / README 许可证声明为准（经 browser.search 查官方仓库核实，链接见各条目与文末来源）；维护状态以搜索结果中官方仓库更新/最新发布信息为准，第三方聚合站数据仅作辅助并已注明。许可证解读不是法律意见，正式商用/上架前须复核当时版本原文。

## 0. 结论先行

**H04 不新增任何第三方依赖。** 理由不是这些项目不好，而是 Lumivance 当前形态决定了收益/成本比：

1. **现有依赖面极小且可控。** Android 侧只有 Compose BOM 2024.12.01、core-ktx、activity-compose、lifecycle、webkit、security-crypto、biometric、fragment 等官方 AndroidX 库（见 `android/app/build.gradle.kts`，minSdk 26 / compileSdk 35）；服务端 NestJS 11 只有 Nest 官方包 + drizzle-orm + postgres + class-validator 等十余个包（见 `server/package.json`）；PWA 与 living shell 是原生 JS/CSS，无 React、无构建链。每引入一个库，都要长期承担版本升级、传递依赖、安全公告响应与包体积成本，而当前没有哪块功能被「缺一个库」真正卡住。
2. **多数候选与技术栈错位。** Lumivance 是 Kotlin Compose + WebView living shell（原生 JS）+ NestJS + 原生 PWA。react-bits、assistant-ui 是 React 生态；open-webui、AFFiNE、Logseq、AppFlowy 是整套产品而非可嵌入的库；把它们塞进来等于引入第二套前端框架或第二套后端，与「Android + iPhone PWA 共用核心、Platform Adapter 隔离」的既定架构冲突。
3. **四个候选不是宽松开源，踩中会直接伤到产品。** react-bits 是 MIT + Commons Clause（非 OSI 开源，禁止转售/再分发组件本身，含移植版）；open-webui 自 v0.6.6 起是 BSD-3 + 品牌保护条款（超 50 用户不得改品牌，非 OSI）；Logseq 与 AppFlowy 客户端是 AGPL-3.0 强 copyleft（网络使用也要开源修改）；AFFiNE 后端是 EE 商业许可 / MPL-2.0 混合。这四类**代码一行都不进仓库**，只看产品与交互思路。
4. **真正值得留作「条件采用」的只有少数成熟库**：Coil（原生图片加载）、Vico（原生图表）、kizitonwose Calendar（原生复杂日历）、Lottie（设计师交付 AE 动画时）、ECharts（living shell 出现复杂可视化时）、Vercel AI SDK（服务端多模型适配成本失控时）。它们全部是 Apache-2.0 / MIT、维护活跃，但触发条件目前一个都没满足（见 §3）。
5. **A2UI 是唯一值得持续跟踪的协议级候选**：其「声明式 JSON + 客户端可信组件目录」与 H03 Generative UI 的既定方向（声明式 UI Schema、禁止任意代码、副作用走 Action Gateway/Approval）高度同构。但协议 1.0 于 2026-11-11 才发布、一年内迭代四版、Compose 渲染器成熟度待核实，H04 只吸收概念、不换协议、不引 SDK。

一句话：**借思路，不借代码；缺能力先自研薄层，证明自研成本过高后再按 §5 的门禁引入成熟库。**

## 1. 评估基线（Lumivance 现状）

| 维度 | 现状（本工作树实测） | 对选型的影响 |
|---|---|---|
| Android | Kotlin + Compose（BOM 2024.12.01）、Material3、minSdk 26、compile/targetSdk 35、Java 17；WebView living shell（androidx.webkit 1.12.1）承载主要生活界面，原生层做身份/生物识别/桥接 | 新库须兼容 BOM 2024.12 与 minSdk 26；已要求更新 BOM 的库（如 Vico 新版）会连带触发 Compose 升级，成本不止一行依赖 |
| PWA | 原生 HTML/CSS/JS（`pwa/`），无 React、无打包器；iPhone Safari 须真机验证 | React 生态库（react-bits、assistant-ui）无法直接用，引入即新增框架与构建链，且 Safari 兼容要重测 |
| 服务端 | NestJS 11（Express 平台）+ Drizzle ORM + PostgreSQL；模型密钥只在服务端 `.env` | AI SDK 类候选只能进服务端、且必须藏在自有网关/审批层之后；ESM-only、Node 大版本要求须先核对部署环境 |
| 安全红线 | 声明式 UI Schema only、禁止任意代码执行、副作用经 Action Gateway/Approval、支付关闭、密钥不进客户端/APK/仓库 | 任何「模型直接生成可执行 UI/代码」的方案直接否决；远程下发的动画/图表配置一律按不可信输入处理 |
| 维护人力 | 单人项目 + AI 协作，阶段封存以真机/Docker 实测为准 | 依赖数量本身是负债：每个库都要跟版本、看 changelog、处理 breaking change。单维护者小库尤其要算「作者停更后谁接手」 |

评估维度（每条目统一）：许可证 → 维护状态 → 与上表兼容性 → 采用/不采用 → 性能与安全影响。

## 2. 总表

判定分三档：**参考**＝只学思路/查文档，不引代码不引依赖；**条件采用**＝未来触发条件满足后可另行立项引入；**不采用**＝明确排除（含许可证红线）。

| 项目 | 官方仓库 | 许可证（已核实） | 维护状态（2026-12-25 查证） | 判定 |
|---|---|---|---|---|
| nowinandroid | android/nowinandroid | Apache-2.0 | 活跃，2026-12-21 更新 | 参考 |
| compose-samples | android/compose-samples | Apache-2.0 | 活跃维护，未归档；过时示例会被移除 | 参考 |
| lottie-android | airbnb/lottie-android | Apache-2.0 | 成熟，最新版 6.7.1；提交节奏放缓（第三方统计称约 9 个月无新提交，待复核） | 条件采用 |
| compose-shimmer | valentinilk/compose-shimmer | Apache-2.0 | 1.5.0（约 2026-07）；单维护者 | 不采用（自研替代） |
| coil | coil-kt/coil | Apache-2.0 | 活跃，3.7.0（2026-12-08） | 条件采用（优先级最高） |
| react-bits | DavidHDev/react-bits | **MIT + Commons Clause v1.0（非 OSI）** | 活跃，2026-12 更新 | 不采用（许可证+栈错位） |
| Calendar | kizitonwose/Calendar | MIT | 2.10.1（2026-03）；单维护者，提交间隔较长 | 条件采用 |
| vico | patrykandpatrick/vico | Apache-2.0 | 活跃，v3.4.0（2026-11-28） | 条件采用 |
| echarts | apache/echarts | Apache-2.0（内嵌少量 BSD-3 子组件） | 活跃，6.1.0（2026-05-19），ASF 顶级项目 | 条件采用 |
| open-webui | open-webui/open-webui | **BSD-3 + 品牌保护条款（v0.6.6+，非 OSI）** | 活跃 | 不采用（整套产品+品牌条款） |
| assistant-ui | assistant-ui/assistant-ui | MIT（Assistant Cloud 为独立商业服务） | 活跃，2026-12-24 有提交 | 参考（React 栈错位） |
| Vercel AI SDK | vercel/ai | Apache-2.0 | 极活跃，v7（2026-06-25 GA），发版非常频繁 | 条件采用（仅服务端，须隔离） |
| A2UI | a2ui-project/a2ui（Google 发起） | Apache-2.0 | 协议 1.0（2026-11-11）；一年四版，仍在快速演进 | 参考+跟踪（概念对齐） |
| LangGraph | langchain-ai/langgraph（+ LangGraph.js） | MIT（LangSmith/托管部署为商业产品） | 活跃，Python 1.2.x / JS 1.7.x（2026-11） | 不采用（现阶段；自研状态机优先） |
| AFFiNE | toeverything/AFFiNE | **混合：前端/BlockSuite MIT；后端 EE 商业许可，CE 部分 MPL-2.0** | 活跃，0.27.4（2026-08），仍 0.x | 不采用（整套产品+后端许可） |
| Logseq | logseq/logseq | **AGPL-3.0** | 活跃，2.0.4（2026-12-04）；DB 版 beta | 不采用（copyleft+栈错位） |
| AppFlowy | AppFlowy-IO/AppFlowy | **AGPL-3.0（客户端）；自托管服务端为商业许可、闭源** | 活跃，0.15.x–0.16.0（2026-12） | 不采用（copyleft+整套产品） |

## 3. 逐项评估

### 3.1 Android / Compose 参考系

#### nowinandroid（android/nowinandroid）— 参考
- **许可证**：Apache-2.0（官方仓库 README 许可证声明 + LICENSE 文件）。
- **维护**：Google Android 团队官方示例应用，2026-12-21 仍有更新，约 22k stars。它是「官方推荐架构的活样板」，跟随最新 Compose/Kotlin 演进。
- **兼容性**：同为 Kotlin + Compose，但它是纯原生多模块架构（Hilt、Room、WorkManager 等全家桶），Lumivance 是 Compose 外壳 + WebView living shell + 自有桥接，架构并不对齐；照搬模块划分等于重构。
- **判定理由**：它的价值在查「官方现在怎么做状态管理/离线/测试」，不在抄代码。真要摘录片段，Apache-2.0 允许，但须保留版权与 NOTICE 并在仓库留痕；H04 无此需求。
- **性能/安全**：不引入依赖即无影响。注意其依赖版本通常比 Lumivance 的 BOM 2024.12 新，查文档时勿把新 API 当作现基线可用。

#### compose-samples（android/compose-samples）— 参考
- **许可证**：Apache-2.0（Copyright The Android Open Source Project）。
- **维护**：官方示例集，未归档；README 明示过时示例会被移除（如 Crane 已于 2024-08-02 移除），`compose-latest` 分支追 alpha 版 Compose。
- **兼容性**：单个示例可读性强，但各示例的 Compose 版本不一，且多为教学简化版（无真实数据/权限/异常处理）。
- **判定理由**：当字典查（动画、手势、布局写法），不当代码来源直接粘贴——粘贴即要自己补齐生产级边界，且版本对齐成本常高于自研。
- **性能/安全**：无依赖引入，无影响。

### 3.2 Android 功能库（条件采用 / 自研替代）

#### coil（coil-kt/coil）— 条件采用，优先级最高
- **许可证**：Apache-2.0。
- **维护**：活跃。3.7.0 于 2026-12-08 发布，2026 年内多次发版；约 12k stars。Coil 3 已是 Compose Multiplatform 库，Maven 坐标 `io.coil-kt.coil3:coil-compose`，网络层可插拔（OkHttp/Ktor 分开引入）。
- **兼容性**：与 Compose 栈天然契合，minSdk 要求（23）低于 Lumivance 的 26。但当前图片/相册走 WebView living shell 与自有 `AlbumAssetHandler`，原生层没有成规模的远程图片列表；现在引入是为不存在的需求买单。另注意 Coil 3 的坐标与包名（`coil3.*`）与 2.x 不兼容，网上旧教程多已失效，引入时须按 3.x 官方文档走，并核对它对 Kotlin/Compose 版本的最低要求是否迫使 BOM 升级。
- **触发条件**（满足任一再立项）：原生 Compose 界面出现需要缓存、降采样、占位/错误态的远程或相册图片列表；或 WebView 图片路径被实测证明为性能瓶颈。
- **性能/安全**：收益是内存/磁盘缓存与解码降采样，避免大图 OOM；代价是新增 OkHttp 等传递依赖与磁盘缓存中的私人图片副本——缓存目录、清理策略、是否缓存敏感相册图必须先定；远程 URL 须做域名白名单与重定向控制，防 SSRF 式内网探测与解码炸弹（超大尺寸图片）。密钥与签名 URL 不得进日志。

#### lottie-android（airbnb/lottie-android）— 条件采用
- **许可证**：Apache-2.0；`lottie-compose` 为其 Compose 制品，Maven Central 最新可见 6.7.1。
- **维护**：Airbnb 出品、生态成熟（约 35.8k stars），但发版/提交节奏明显放缓，第三方统计称仓库约 9 个月无新提交（该数据来自聚合站，引入前须到官方仓库复核最近提交与 issue 响应）。成熟且 API 稳定，停更风险的影响小于小库，但不能假设它会跟随新 Compose 版本快速适配。
- **兼容性**：Compose 制品可直接用；但 Lumivance 的动效主场是 living shell（CSS/JS 动画）与自有视觉语言，没有 After Effects 设计交付链。没有设计师产出的 Bodymovin JSON，Lottie 只是空转的播放器。
- **触发条件**：出现成套 AE 动画资产交付（如品牌动效、空状态插画动画），且 CSS/Compose 原生动画被实测证明做不到或成本过高。
- **性能/安全**：复杂 JSON 解析与逐帧绘制吃 CPU，低端机须实测帧率与发热；动画 JSON 一律视为不可信输入——只播打包内资产，禁止远程下发后直接播放（表达式/外部图片引用是已知攻击面），并限制文件大小与图层数。包体积增量须计入 APK 预算。

#### kizitonwose Calendar — 条件采用
- **许可证**：MIT。
- **维护**：单维护者项目，2.10.1（2026-03）为搜索可见最新版，约 5.6k stars；第三方统计称距上次提交约 111 天（截至 2026-11-28 同步数据）。功能完备但更新节奏慢，引入即要接受「跟版靠自己」的可能。
- **兼容性**：Android Compose 制品 `com.kizitonwose.calendar:compose` 使用 `java.time`，minSdk 26 正好满足（java.time 自 API 26 可用），无需 desugaring。它只提供日历逻辑与滚动容器，单元格 UI 全部自绘——与 Lumivance 自有视觉语言不冲突，这是它比 Material DatePicker 更合适的原因。注意不要误引 `compose-multiplatform` 制品（那是给 CMP 项目的，会带入 kotlinx-datetime）。
- **触发条件**：原生层需要无限滚动月视图/周视图、跨月选择、农历或节假日叠加等自研成本明显过高的日历；简单的单月网格自研即可（约百行），不构成引入理由。
- **性能/安全**：LazyRow/LazyColumn 实现，性能风险低；无网络、无权限。无障碍（TalkBack 日期朗读）、本地化（周起始日、月份名）仍是自有责任，引入不免除。

#### vico（patrykandpatrick/vico）— 条件采用
- **许可证**：Apache-2.0。
- **维护**：活跃，v3.4.0 于 2026-11-28 发布，约 3.2k stars；已演进为 Compose Multiplatform 图表库，制品分 `compose` / `compose-m3` 等。注意 groupId 已由旧的 `com.patrykandpatryk.vico` 更名为 `com.patrykandpatrick.vico`，旧坐标教程不可照抄。
- **兼容性**：Material3 制品与现有栈对齐；但其新版 POM 引用 compose-bom 2025.06.00，高于 Lumivance 的 2024.12.01——引入很可能连带要求升级 Compose BOM，须先做版本对齐实验，不能只加一行依赖就宣称兼容。当前图表需求在 living shell 内用 Canvas/SVG 自绘即可满足（生活数据量小、图表类型少）。
- **触发条件**：原生 Compose 界面出现需要坐标轴、缩放、手势探查、多序列的正式图表，且自绘成本/正确性被证明不足。
- **性能/安全**：纯本地绘制，无网络；数据量大时须做抽稀，避免主线程卡顿。无额外权限。

#### compose-shimmer（valentinilk/compose-shimmer）— 不采用，自研替代
- **许可证**：Apache-2.0；Maven Central 最新 1.5.0（约 2026-07），Kotlin Multiplatform 库，单维护者。
- **兼容性**：技术上可直接用于 Compose，问题不在兼容而在性价比：shimmer 骨架屏闪光本质是一个 `Brush.linearGradient` + 无限动画，核心实现几十行，且 Lumivance 有自有视觉语言（living light），现成库的默认观感大概率还要改。
- **判定理由**：为几十行可自研、且必须贴合自有设计语言的效果引入单维护者依赖，要长期跟它的 Compose 版本适配，收益为负。需要时在设计系统内自研并写测试。
- **性能/安全**：自研版注意动画在页面不可见时暂停，避免无谓重绘耗电；无安全面。

### 3.3 Web / living shell 侧

#### echarts（apache/echarts）— 条件采用
- **许可证**：Apache-2.0（ASF 顶级项目）；LICENSE 内含子组件说明，少量内嵌 d3 代码为 BSD-3-Clause，分发时保留 NOTICE 即可。注意 `echarts-gl` 是独立包、非 ASF 项目、许可证不同（BSD-3/MIT 元数据不一致），不在本评估通过范围内，需要 3D 图表时另行评估。
- **维护**：活跃且治理成熟，6.1.0 于 2026-05-19 发布，约 68k stars。6.x 相对 5.x 有视觉与 API 变化，引入时直接以 6.x 为基线，不要抄 5.x 配置。
- **兼容性**：纯 JS，可进 living shell / PWA 而不引入框架，这是它相对 React 图表库的根本优势。代价是体积：全量包约 368KB（第三方测算），在 WebView 内首屏加载与解析成本不可忽略，必须按需引入（`echarts/core` + 所需 chart/component）并懒加载，只在图表页加载。
- **触发条件**：living shell 出现自绘 Canvas/SVG 难以胜任的复杂可视化（多轴联动、大数据量散点/热力、复杂 tooltip 探查），且数据量与交互复杂度有实测依据。生活类小数据图表（周趋势、占比）自绘更轻、更贴视觉语言。
- **性能/安全**：Canvas 渲染大数据量有优势，但低端机 WebView 须实测；`option` 配置若拼接用户/模型文本，tooltip/formatter 的 HTML 渲染路径是 XSS 面——formatter 一律返回纯文本或经转义，禁止把模型输出当 HTML 注入；图表数据不出设备、不加遥测。引入时锁定版本并本地打包，禁止运行时从 CDN 拉脚本（与 WebView 安全基线冲突）。

#### react-bits（DavidHDev/react-bits）— 不采用（许可证 + 栈错位）
- **许可证**：**MIT + Commons Clause License Condition v1.0**，不是纯 MIT、不是 OSI 开源。可免费用于（含商业）应用/网站/产品，但**不得出售、转授或再分发组件本身——无论单独、打包还是移植版**；其工具与音效库另有托管/再分发限制。把它的组件移植成 Compose 或原生 JS 再随产品分发，正落在条款射程内，风险不可接受。
- **维护**：活跃（2026-12 仍更新），组件数量多、视觉效果强；但它本质是「复制粘贴的代码目录」而非版本化依赖，抄进来即自担维护。
- **兼容性**：React 组件，Lumivance 无 React；大量效果依赖 WebGL/shader 与重动画，在 Android WebView 与 iPhone Safari 上帧率、发热、耗电都未经验证，且与 living light 的克制视觉语言未必一致。
- **判定理由**：许可证已足够否决代码复用；栈错位与性能风险进一步否决。只允许看效果找灵感，任何相似效果必须独立实现，不得对照其源码移植。
- **性能/安全**：不引入即无影响。

#### assistant-ui（assistant-ui/assistant-ui）— 参考
- **许可证**：MIT；可选的 Assistant Cloud（托管线程持久化/分析）是独立商业服务，不在 MIT 范围内——若误用其云端，私人对话数据即出境到第三方，与 Lumivance 数据红线冲突，必须明确禁用。
- **维护**：活跃，2026-12-24 仍有提交，约 13.8k stars，YC 背景；提供 AI SDK / LangGraph 等适配器。
- **兼容性**：TypeScript/React 库，Lumivance 前端无 React；为聊天 UI 引入 React + 构建链，会同时冲击 living shell 与 PWA 两条线，且 iPhone Safari 须全量重测。Lumivance 的对话界面与 Generative UI 是核心差异化资产，本就不应外包给通用聊天组件库的默认形态。
- **判定理由**：参考其流式渲染、工具调用呈现、线程状态等交互模式即可；代码与依赖不进仓库。未来若前端整体迁 React（当前无此计划），再重新评估。
- **性能/安全**：不引入即无影响；注意其生态默认把模型密钥放服务端的做法与 Lumivance 一致，但这不是引入理由。

### 3.4 AI / Agent 层

#### Vercel AI SDK（vercel/ai）— 条件采用（仅服务端，须隔离）
- **许可证**：Apache-2.0，仓库内无企业版目录；但其 AI Gateway 是 Vercel 的付费托管服务，纯模型字符串路由可能默认走网关——使用时必须显式配置 provider 直连，禁止无意中把请求与数据送入第三方网关。
- **维护**：极活跃，v7 于 2026-06-25 GA，约 28k stars；同时发版频率极高、schema 漂移快（第三方统计称 90 天内上百次发版），跟版成本与 breaking change 风险显著高于普通库。v7 要求 Node.js 22 且 ESM-only，引入前必须核对 NestJS 部署环境的 Node 版本与模块系统兼容性（当前 `server/package.json` 未声明 engines，此项为待核实）。
- **兼容性**：服务端 TypeScript 与 NestJS 同栈，`ai` core 包可独立于其 React UI hooks 使用——只允许用 core，UI hooks 与前端无关、不用。它解决的是多 provider 统一 API、流式、结构化输出、工具调用的适配层问题；Lumivance 已有自有模型接入与 Action Gateway/Approval 安全层，SDK 不得绕过或替代审批层，工具执行仍须经自有网关。
- **触发条件**：接入的模型 provider 数量或流式/结构化输出的适配维护成本被实测证明失控，且自研薄适配层无法承受。单 provider 阶段引入它纯属增加漂移面。
- **性能/安全**：锁定精确版本、升级走单独评审与回归；密钥只在服务端；对 provider 的请求/响应日志脱敏；工具调用参数按不可信输入校验。传递依赖面大，引入时须做依赖审计并纳入安全公告跟踪。

#### A2UI（a2ui-project/a2ui，Google 发起）— 参考 + 持续跟踪
- **许可证**：Apache-2.0（根 LICENSE 另含一个 vendored 脚本的 MIT 声明，与主体无关）。
- **维护**：2025-12-15 公开（v0.8），协议 1.0 于 2026-11-11 发布；一年内四次版本迭代，官方仍提示预期变更。提供 React/Angular/Lit/Flutter/SwiftUI/Jetpack Compose 等渲染器，但各渲染器成熟度不一（有来源称 Android 侧仍停留在 0.9.1，引入前须核实 Compose 渲染器的版本与完整度）。项目由 Google 主导、贡献需签 Google CLA，未移交基金会，协议方向由 Google 决定。
- **兼容性**：理念与 H03 完全同构——agent 只发声明式 JSON、客户端用自有可信组件目录渲染、不执行 agent 代码，正是 Lumivance「声明式 UI Schema only + Action Gateway」的外部印证。但 Lumivance 已有自有 ui-schema 与双端（Compose + PWA）渲染路径，换协议等于重写 schema、渲染器与测试，且要追一个刚到 1.0 的快速演进规范。
- **判定理由**：H04 吸收其目录/白名单/流式更新等设计经验，对照检查自有 schema 的完备性；不引 SDK、不换协议。待协议稳定（至少一个大版本周期无破坏性变更）且 Compose/PWA 双端渲染器成熟后，再评估「自有 schema 与 A2UI 对齐/互转」的价值。
- **性能/安全**：其安全模型（组件白名单、数据与代码分离）值得借鉴；无论用不用 A2UI，自有实现都必须坚持：schema 严格校验、未知组件拒绝渲染、动作只经 Action Gateway、模型输出永不成为可执行代码或 HTML。

#### LangGraph（langchain-ai/langgraph / LangGraph.js）— 不采用（现阶段）
- **许可证**：MIT（Python 与 JS 库本体）；LangSmith 观测与托管部署是商业产品，默认不接入，避免私人数据外送。
- **维护**：活跃，Python 1.2.x / JS `@langchain/langgraph` 1.7.x（2026-11），约 45k stars；提供状态图、checkpoint、human-in-the-loop 中断、流式。
- **兼容性**：JS 版可进 NestJS，但会带入 langchain-core 等传递依赖与它自己的状态/checkpoint 持久化模型，与现有 PostgreSQL + Drizzle 数据层重复建设；其「agent 自主编排」心智与 Lumivance「副作用必须经审批、模型不能自批」的红线需要大量约束层才能调和，约束层写完，剩下的图执行器自研并不难。
- **判定理由**：Lumivance 当前工作流复杂度（对话 + 工具 + 审批）用显式状态机 + 数据库状态即可清晰表达且可测；引入通用 agent 框架是为未来假想复杂度预付依赖与认知成本。若未来出现长时、多分支、可恢复的复杂编排且自研状态机被证明失控，再重新评估——届时也只评估 JS 版并隔离在服务层之后。
- **性能/安全**：不引入即无影响；其 checkpoint 若存私人对话状态，数据治理成本另算，这也是现阶段不引入的原因之一。

#### open-webui（open-webui/open-webui）— 不采用
- **许可证**：v0.6.5 及以前为 BSD-3-Clause；**v0.6.6（2025-04）起为 BSD-3 + 品牌保护条款**：部署用户超 50 人/30 天即不得移除或更改 Open WebUI 品牌，除非企业许可或书面授权；官方自认非 OSI 批准许可证。Lumivance 是要以自有品牌上架的产品，此条款直接冲突。
- **维护**：活跃的整套自托管 AI 聊天产品（Svelte 前端 + Python 后端），功能面极大。
- **兼容性**：它是竞品形态的完整应用，不是库；嵌入或 fork 等于再养一套前后端，与 NestJS + Compose/living shell 全面重复，且其插件/工具执行面与 Lumivance 安全红线（禁止任意代码、审批前置）相悖。
- **判定理由**：许可证与形态双否决。仅可作为「通用 AI 聊天产品做到什么程度」的竞品观察对象，不看其源码做实现参考，避免品牌条款与代码来源污染。
- **性能/安全**：不引入即无影响。

### 3.5 知识库 / 工作空间类（整套产品，全部不采用）

这三者常被当作「本地优先知识库」候选，但它们是完整应用而非可嵌入组件；Lumivance 的记忆/日记/目标是自有数据模型与产品形态，借鉴只到产品层。

#### AFFiNE（toeverything/AFFiNE）— 不采用
- **许可证**：混合许可——`packages/backend` 与 `packages/common/native` 之外（含前端、BlockSuite 编辑器）为 MIT；后端目录为 AFFiNE EE 商业许可（生产使用需有效订阅，开发/测试可复制修改），其中 Community Edition 分发部分与客户端下发文件为 MPL-2.0。GitHub 对仓库许可证识别为 NOASSERTION，正因这种混合。另有「未来转 Apache-2.0」的公开说法，但截至查证根 LICENSE 未变，不以未兑现承诺做决策。
- **维护**：活跃，稳定版 0.27.4（2026-08-18），仍为 0.x，API 与功能可大幅变化；约 73k stars。
- **兼容性**：React/TypeScript 整套工作空间（文档+白板+数据库），与 Compose/living shell/NestJS 无嵌入点；其后端许可使「拿它做 Lumivance 同步后端」在生产上需要付费订阅且受制于人。
- **判定理由**：产品层可参考其 local-first、块编辑器与白板融合的取舍；代码（含 MIT 部分的 BlockSuite）不引入——块编辑器与 Lumivance 的日记/记忆形态并不等同，引入即背一整套编辑器模型。
- **性能/安全**：不引入即无影响。

#### Logseq（logseq/logseq）— 不采用
- **许可证**：**AGPL-3.0** 强 copyleft：分发修改版或让他人通过网络使用修改版，必须以同许可证开放源码。与 Lumivance 闭源上架路径冲突，代码不可进仓库。
- **维护**：活跃，2.0.4（2026-12-04），约 46k stars；主语言 Clojure；新 DB 版（SQLite 图谱）仍 beta，官方提示数据丢失可能并建议备份——其数据层正处迁移期，更不适合作为依赖地基。
- **兼容性**：Clojure/Electron 整套应用，与现有栈零嵌入点。
- **判定理由**：仅参考其大纲式记录、双链与图谱的产品思路（且须独立实现）；不读源码做移植，避免 copyleft 污染。
- **性能/安全**：不引入即无影响。

#### AppFlowy（AppFlowy-IO/AppFlowy）— 不采用
- **许可证**：客户端仓库 **AGPL-3.0**；当前自托管服务端为闭源商业许可（免费档席位有限，扩席付费），原 AGPL 的 AppFlowy-Cloud 仓库已归档、不再维护新服务端功能。open-core 分裂意味着「开源自托管全功能」并不成立。
- **维护**：活跃，0.15.x–0.16.0（2026-12），约 79k stars；Flutter + Rust 客户端。
- **兼容性**：Flutter 整套应用，与 Compose 栈冲突；服务端闭源与 Lumivance 自有 NestJS 后端重复且不可控。
- **判定理由**：同 Logseq——AGPL + 整套产品双否决，只作竞品观察。
- **性能/安全**：不引入即无影响。

## 4. 许可证红线清单（长期有效）

| 类别 | 项目 | 红线 |
|---|---|---|
| 非 OSI、附带商业限制 | react-bits（MIT+Commons Clause）、open-webui（BSD-3+品牌条款） | 代码不进仓库；react-bits 组件含移植版不得再分发，open-webui 超 50 用户不得去品牌 |
| 强 copyleft | Logseq、AppFlowy 客户端（AGPL-3.0） | 代码不进仓库、不对照源码移植；网络服务场景同样触发开源义务 |
| 混合/商业后端 | AFFiNE（MIT + EE/MPL-2.0）、AppFlowy 服务端（商业许可） | 不以其后端做生产地基；MIT 部分也不因「能用」就引入整套模型 |
| 宽松但有云端钩子 | assistant-ui（Assistant Cloud）、Vercel AI SDK（AI Gateway）、LangGraph（LangSmith） | 库本体可用 ≠ 云服务可用；默认禁用其托管服务，私人数据不出自有服务端 |
| 宽松可用 | Apache-2.0：nowinandroid、compose-samples、lottie、compose-shimmer、coil、vico、echarts、Vercel AI SDK、A2UI；MIT：Calendar、assistant-ui、LangGraph | 仍须保留版权/NOTICE、锁定版本、走 §5 门禁；「许可证没问题」不等于「应该引入」 |

## 5. 未来引入任何依赖的门禁（建议固化为流程）

1. **触发条件先行**：写明自研方案的实测短板（性能数据、维护成本、正确性问题），无实测不引入。
2. **许可证复核**：以引入版本 tag 的 LICENSE 原文为准（含子目录与传递依赖），非 OSI / copyleft / 品牌条款直接否决；结果记入仓库第三方清单并保留 NOTICE。
3. **版本对齐实验**：在独立分支验证与 Compose BOM 2024.12.01、minSdk 26、NestJS 11、Node 版本的兼容；若迫使框架大版本升级，升级本身单独评审。
4. **体积与性能预算**：记录 APK / WebView 资源增量，低端机与 iPhone Safari（涉及 PWA/living shell 时）实测帧率、启动与发热。
5. **安全面审查**：网络、权限、缓存私人数据、远程配置/资产加载、HTML 注入路径逐项过；远程下发内容一律不可信；密钥与私人数据不出自有边界。
6. **退出成本**：依赖藏在自有接口之后，写明停更/换库时的替换路径；单维护者库额外要求「可 fork 自维护」的评估。
7. **锁定与跟踪**：精确锁定版本，升级走单独变更与回归；纳入安全公告跟踪，不用浮动版本。

## 6. H04 行动项

- [x] 完成 17 个候选的许可证核实与分档（本文）。
- [ ] H04 不新增依赖；如 H04 出现图片/图表/日历等具体需求，先自研薄层并留实测数据，再按 §5 评估 Coil / Vico / Calendar / ECharts。
- [ ] 对照 A2UI 的组件目录与流式更新设计，复查自有 ui-schema 的白名单与校验完备性（只查设计，不引 SDK）。
- [ ] 核实服务端部署 Node 版本与 ESM 兼容性现状，为未来是否评估 Vercel AI SDK 留档（当前 `server/package.json` 未声明 engines）。
- [ ] 建立仓库第三方许可证清单文件（当前依赖的 NOTICE 归集），为上架做准备；此项为建议，待负责人确认后另行执行。

## 附：主要来源（官方仓库优先，2026-12-25 查证）

- nowinandroid：https://github.com/orgs/android/repositories （android/nowinandroid，Apache-2.0，2026-12-21 更新）
- compose-samples：https://github.com/android/compose-samples/ （Apache-2.0，未归档）
- lottie-android：https://github.com/airbnb/lottie-android （Apache-2.0）；Maven Central `com.airbnb.android:lottie` 6.7.1
- compose-shimmer：https://github.com/valentinilk/compose-shimmer （Apache-2.0）；Maven Central 1.5.0
- coil：https://github.com/coil-kt/coil （Apache-2.0，3.7.0 / 2026-12-08）
- react-bits：https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md （MIT + Commons Clause v1.0）
- Calendar：https://github.com/kizitonwose/Calendar （MIT）
- vico：https://github.com/patrykandpatrick （vico，Apache-2.0，v3.4.0 / 2026-11-28）；Maven Central `com.patrykandpatrick.vico`
- echarts：https://github.com/apache/echarts （Apache-2.0，6.1.0 / 2026-05-19）；https://github.com/apache/echarts/blob/master/LICENSE
- open-webui：https://github.com/open-webui/docs/blob/HEAD/docs/license.mdx （v0.6.6+ 品牌保护条款）；官方 LICENSE 原文见其仓库
- assistant-ui：https://github.com/assistant-ui/assistant-ui （MIT，Assistant Cloud 为独立服务）
- Vercel AI SDK：https://github.com/vercel/ai （Apache-2.0，v7 / 2026-06-25；仓库链接经搜索结果中的项目引用核实）
- A2UI：https://github.com/a2ui-project/a2ui/ （Apache-2.0，协议 1.0 / 2026-11-11）
- LangGraph：https://github.com/langchain-ai/langgraph （MIT）
- AFFiNE：官方仓库根 LICENSE 与 `packages/backend/server/LICENSE`（MIT + EE/MPL-2.0 混合，经搜索结果中对官方文件的引用核实）；稳定版 0.27.4
- Logseq：官方仓库 `logseq/logseq` LICENSE.md（AGPL-3.0，经搜索结果核实）
- AppFlowy：https://github.com/AppFlowy-IO/AppFlowy （AGPL-3.0 客户端；服务端商业许可）

> 注：维护状态中的 star 数、提交间隔等为查证时点快照（部分来自聚合站对 GitHub 数据的同步），仅用于判断活跃度量级，不作为精确指标；正式引入任何一项前，须按 §5 到官方仓库复核当时状态。
