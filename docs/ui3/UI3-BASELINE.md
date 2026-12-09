# Lumivance UI 3.0 · Living Light — U00 工程基线审计与页面映射

> 审计日期：2026-12-09（Asia/Shanghai）  
> 基线提交：`b88719d`（`v1.0.0-candidate`）  
> 备份分支：`ui/living-light-v3`（指向同一提交，未改业务）  
> 设计包：`docs/ui3/design-pack/Lumivance-UI-3.0/`（自桌面 zip 解压）  
> **本轮仅审计与方案；未改 Compose 业务代码。等待验收后才可进入 U01。**

---

## 1. 审计结论（一句话）

现有 Android 是 Material3 + 五入口壳 + 本地 Store 为主、部分 HTTP API 类未接线到 UI 的候选版；HTML 原型是 11 页离线演示。可行：在保留全部已实现业务的前提下，按 U01→U09 渐进原生重构视觉与交互。阻塞公开「语音已可用」宣称：工程内无 ASR/TTS、无 RECORD_AUDIO。

---

## 2. 工程基线证据

| 项 | 实测 |
|---|---|
| Git | `main` = `b88719d`，审计前 clean；已建 `ui/living-light-v3` |
| Tag | `v1.0.0-candidate` |
| APK | `android/app/build/outputs/apk/debug/app-debug.apk` · 约 9.6MB · mtime 2026-12-09 09:39 Asia/Shanghai · SHA-256 `BF553CB413EC9826073FF6245244EA5FBD9BDA4FA16DF58E57FC911ABD643737` |
| versionName / Code | `1.0.0-candidate` / `30` |
| SDK | `minSdk=26` · `compileSdk/targetSdk=35` |
| Compose | BOM `2024.12.01` · Material3 · Kotlin Android + Compose plugin |
| Manifest | 单 Activity；`allowBackup=false`；无 INTERNET / RECORD_AUDIO 权限声明（与 ChatApi/语音目标冲突，U04 须补权限方案） |
| 导航 | `NavDestination` 五入口；`AppShell` Material NavigationBar；无 Navigation Compose / 无深链 |
| 架构 | 无 ViewModel；UI 直持 Local*Store；无 Repository 层 |
| 主题 | Color/Theme/Type；体验设置主题/密度/高对比；色板不等于 Living Light tokens |
| 动效 | 无统一 MotionPolicy；无 Reduce Motion |
| 真机/模拟器截图 | 本轮未执行安装截图（标记：未测试） |

### 2.1 本地服务探测（Windows · 127.0.0.1:3000）

| 端点 | 结果 |
|---|---|
| GET /health | status=ok；database.configured=false |
| GET /v1/release/status | publicLaunch=NO_GO_PUBLIC；versionCandidate=1.0.0-candidate |
| GET /v1/billing/policy | paymentsEnabled=false；导出/删除不设会员墙 |

模拟器访问本机常用 10.0.2.2:3000 或 adb reverse；真机不默认可达 localhost。禁止为测试放开明文生产通信。

### 2.2 设计包阅读范围

| 资产 | 状态 |
|---|---|
| Lumivance-UI-3.0-Prompts.md | 已读 U00–U09 契约 |
| design-tokens.json | 已读 light/dark/hc + androidTargets |
| source/index.html + styles.css + app.js | 已确认 11 renderer |
| Preview PNG（Mobile/Assistant/Voice 等） | 已目视 |
| references/Strands · ElectricBorder | 已读 props/用法；Web React，不可 import |
| React Bits 选型地图 | 手册内 P0/P1/P2；MIT+Commons Clause 须逐组件核 LICENSE |

---

## 3. 现有 Android 可达结构

### 3.1 五主入口（真实）

| Nav ID | 屏 | 主要源码 | 数据 |
|---|---|---|---|
| nav.today | 今天 | TodayScreen.kt | LocalLifeStore 待办/日程；LocalSuggest |
| nav.life | 生活 | LifeHomeScreen.kt | LocalHomeStore / LocalModulesStore |
| nav.assistant | 助手（堆叠） | AppShell 内联 + generative + Agent + Studio | 生成式 demo plan；Agent/Studio 本地演示面板 |
| nav.memory | 记忆 | PersonalMemoryScreen.kt | LocalPersonalStore / LocalMemoryStore |
| nav.me | 我的（堆叠） | Experience / Agent / Sensitive / Privacy / Legal | prefs + 本地清除 |

### 3.2 现有组件 / 能力碎片

| 组件 | 路径 | 备注 |
|---|---|---|
| 主题色 | ui/theme/* | 须迁移到 Living Light tokens（U01） |
| 状态块 | StateBlocks.kt | Empty/Error/Offline/Loading/DemoBadge |
| 生成式 UI | ui/generative/* | 受控 Schema；助手页现用 demoWeekendBudget |
| Agent 面板 | ui/agent/AgentPanel.kt | 本地策略演示；文案指向 /v1/agent |
| Studio 面板 | ui/studio/StudioScreen.kt | 本地预览；真实 API 未接线 UI |
| 隐私 | ui/privacy/PrivacyPanel.kt | 本地 prefs 计数/清除 |
| 合规 | ui/legal/LegalPanel.kt | 静态说明 |
| a11y | Contrast.kt / TouchTarget.kt | 有；需纳入新主题 |
| HTTP | ChatApi / UiSchemaApi / DevApi | 类存在，主 UI 未统一接线 |
| 访客 | LocalGuestStore | 存在 |
| 模型设置模型 | ModelSettingsState | 数据类；Me 页文案硬编码 |

### 3.3 明确缺失（相对 UI3 目标）

- Lumi Orb / Energy / Voice Session / Prompt Bar / Gooey Nav / Magic Bento 视觉体系
- Navigation 子栈（voice / agent / studio / privacy / appearance / about 独立路由）
- ASR / TTS / RECORD_AUDIO / 音频焦点
- 统一 ViewModel + 错误/加载态
- INTERNET 权限与可配置 baseUrl（模拟器/真机）
- Reduce Motion、Orb 关闭、能量强度持久化（部分主题已有，未覆盖 Orb）

---

## 4. 原型 11 页 ↔ 现有工程映射

| # | 原型 page | 原型要点（演示） | 现有映射 | 可保留真实业务 | 必须补齐（UI/接线） | 未知 / 风险 |
|---|---|---|---|---|---|---|
| 1 | today | 问候、Lumi Hero+Orb、今日安排、建议 | TodayScreen | 待办/日程 CRUD、建议逻辑 | Living Light 布局、Orb 入口、Prompt 条 | 问候文案个性化来源 |
| 2 | life | Bento 模块网格、筛选、创造入口 | LifeHomeScreen | 模块列表/安装态 | Magic Bento；入口不伪造能力 | 原型家庭共享等是否已有真实能力 |
| 3 | assistant | 对话/任务/创造分段、Prompt Bar、示例卡片 | Assistant 堆叠页 | UI Schema 渲染、Chat API（待接线） | 三分段、真实会话流、去掉示例回答 | SSE 在 UI 的完整态 |
| 4 | memory | 相册/时间线示意 | PersonalMemoryScreen | 日记/相册元数据/记忆开关与撤销 | Masonry；隐私保护展示 | 缩略图真实源 |
| 5 | profile | 设置索引 | Me 堆叠 | 各设置能力已散落在 Me | 改为索引页 + 子路由 | — |
| 6 | voice | Orb 大球、模拟波形/字幕 | 无 | 无 | 全新 VoiceSession；不得用模拟冒充 | ASR/TTS 服务与成本 |
| 7 | agent | 任务列表、二次确认演示 | AgentPanel 本地 | /v1/agent runs/preauth/tick | 真实状态列表、审批范围文案 | 面板与 API 全接线 |
| 8 | studio | Stepper 三步、钓鱼日志示例 | StudioPanel 本地 | /v1/studio propose/publish/rollback | Stepper + 真实隔离模块 | 示例模块禁止写入生产 |
| 9 | privacy | 导出/清除确认 | PrivacyPanel | 本地清除；/v1/data export·delete-space | 接服务端导出；危险确认 | 清除范围文案准确性 |
| 10 | appearance | 主题/能量/动效/大字 | ExperienceSettings 子集 | 主题/密度/高对比 prefs | Orb/Energy/Reduce Motion 配置 | 与旧色板迁移 |
| 11 | about | 版本/发布/计费示意 | LegalPanel | version、billing/release 文案 | 读真实 versionName + billing/release | — |

主导航：原型 bottom nav = 今天/生活/助手/记忆/我的 与现有 NavDestination 一致。voice/agent/studio 挂助手；privacy/appearance/about 挂我的。

---

## 5. 接口与状态机映射（保留，不重写服务端）

| 域 | 主要 API | UI3 绑定建议 |
|---|---|---|
| 身份 | POST /v1/identity/guest · me/logout | 启动访客；token 不入库不提交 |
| 生活 | /v1/life/* | Today/Life（现多本地 Store，可渐进对齐） |
| 聊天 | /v1/chat/sessions · messages · SSE | Assistant Prompt Bar |
| 网关 | /v1/gateway 审批/执行 | 高风险确认；Call Chip |
| Agent | /v1/agent/preauth · runs · tick | Agent 页真实状态 |
| Studio | /v1/studio/propose · install-test · publish · rollback | Stepper |
| UI Schema | /v1/ui/validate · actions | 生成式卡片 |
| 记忆 | /v1/memory | Memory；默认关 |
| 敏感 | /v1/sensitive | 财务/健康；删除审批 |
| 导出 | /v1/data/export · delete-space | Privacy |
| 计费 | /v1/billing/policy | About；禁止购买入口 |
| 发布 | /v1/release/status | About；NO_GO_PUBLIC |
| 扩展边界 | /v1/extensions/validate | Studio 拒 E4 |
| 多模态 | /v1/ai/multimodal | 附件路径（U04 评估） |

LumiVisualState（U03 建议，UI 不得伪造成功）：Idle | Listening | Recognizing | Thinking | Speaking | Executing | AwaitingApproval | Succeeded | Failed | Paused | Unavailable。由 Chat/Agent/Gateway/Voice adapter 映射；Orb/Energy 只消费状态。

---

## 6. 组件移植清单（React Bits → Compose 近似）

| 优先级 | 参考 | 原生策略 | 阶段 |
|---|---|---|---|
| P0 | Strands → Lumi Orb | Compose Canvas；API33+ 可选 AGSL；低端静态 | U03 |
| P0 | Electric Border → Lumi Energy | Canvas 描边/柔光；默认非电弧 | U03 |
| P0 | Voice Pill / Prompt Bar | Compose；真权限与真会话 | U04 |
| P0 | Glass / Gooey Nav | 浮动圆角 NavigationBar + 指示器动画 | U02 |
| P0 | Status Mark / Call Chip | 真实状态枚举绑定 | U05 |
| P0 | Stepper / Refine Frame | Studio 三步 | U05 |
| P0 | Spring Check | 待办勾选 | U02/U07 |
| P1 | Soft Aurora / Magic Bento | 局部背景 + 网格 | U02 |
| P1 | Masonry | 记忆 | U02 |
| P1 | Glide/Jelly/Wake | 设置控件 | U06 |
| P2 | 其它特效 | 默认不进主路径 | 后置 |

授权：每个实际采纳组件核对 LICENSE / Commons Clause / NOTICE；允许原创近似；禁止 WebView 套壳 HTML。

---

## 7. 风险与约束

| 风险 | 等级 | 缓解 |
|---|---|---|
| 用原型示例回答/进度冒充真实 AI | 高 | 契约禁止；UI 显式区分 demo/real |
| 无 ASR/TTS 却做真实语音宣称 | 高 | U04 先方案；拒绝则文字降级 |
| 同屏多 Shader 耗电 | 中 | 同屏最多一个持续光效；Reduce Motion；不可见停止 |
| 旧色板/设置迁移覆盖用户 prefs | 中 | U01 迁移映射，不 clear |
| Me/Assistant 堆叠过重 | 中 | U02 拆子路由 |
| Manifest 缺网络/麦克风权限 | 中 | U02/U04 显式补齐与说明 |
| React Bits 商业再分发约束 | 中 | NOTICE + 原创近似优先 |
| Gradle 单测 worker 环境不稳 | 低 | 已知；以 assemble + 手工回归为主 |

---

## 8. 分阶段实施方案（严格停轮）

| 阶段 | 目标 | 入口条件 | 停止点 |
|---|---|---|---|
| U00 | 本基线 | — | 当前；等你验收 |
| U01 | Living Light Design System + MotionPolicy | U00 验收 | 主题样本截图后停 |
| U02 | 五主页 + Gooey Nav 轻量实现 | U01 | 导航回归后停 |
| U03 | Orb / Energy + 状态映射 + 降级 | U02 | 性能/录像后停 |
| U04 | Prompt Bar / Voice（真实或明确未接入） | U03 | 权限与降级证明后停 |
| U05 | Agent / Studio 真实接线 UI | U04 | 审批/回滚证据后停 |
| U06 | 隐私 / 外观 / 关于 | U05 | 清除/导出隔离测试后停 |
| U07 | 微交互精修与性能 | U06 | 测量报告后停 |
| U08 | 全量回归与安全 | U07 | 失败项复测后停 |
| U09 | 交付与回滚说明 | U08 | 等你决定是否发布 |

工作方式：在 ui/living-light-v3 开发；保留 main / v1.0.0-candidate APK 可回滚；每轮真实命令日志 + 截图 + 变更报告；不自动连跑下一 U。

---

## 9. 回归矩阵（U00 预登记）

| 用例 | U00 | 后续 |
|---|---|---|
| 五入口切换 / 恢复默认导航 | 源码具备 | U02 测 |
| 待办本地 CRUD | 源码具备 | U02 |
| 生成式卡片点击 | demo 接线 | U04 真会话 |
| Agent morning-brief API | 服务有；UI 演示 | U05 |
| Studio propose API | 服务有；UI 演示 | U05 |
| 导出/delete-space | 服务 PASS（P28） | U06 |
| billing payments=false | PASS | U08 |
| release NO_GO_PUBLIC | PASS | U08 |
| 语音真链路 | 无 | U04 方案 |
| 真机安装截图 | 未执行 | U01+ |

---

## 10. 性能预检（目标值 · 非本轮实测）

来自 design-tokens.json：页边距 20dp；触控 ≥48dp；过渡 220ms / 反馈 120ms；Orb idle ≤15fps · active ~30 · 高质量上限 60；Energy 默认 soft、强度 45%、速度 40%、默认无电弧。本轮未在设备上采样 CPU/GPU/帧率（标记：未测试）。

---

## 11. 未完成事项（诚实）

1. 未安装 APK 到模拟器/真机截取重构前对照图（可在 U01 开始前补拍）。
2. 未打开浏览器跑原型自动化（BROWSER-TEST.md 为设计包自测，不计入 Android 通过）。
3. 未逐文件核验 React Bits 上游 LICENSE 全文（U03/U09 交付 NOTICE）。
4. 未确认生产 ASR/TTS 供应商与计费（阻塞 U04 真实语音验收口径）。
5. 设计包解压进仓库增大体积；若希望改外置，下轮可调整。

---

## 12. 请你验收

请确认是否：

1. 接受本映射与 U01→U09 顺序；
2. 允许在 ui/living-light-v3 开始 U01 Design System；
3. 语音：优先系统 SpeechRecognizer / 自有后端，或 U04 先做「未接入 + 文字降级」方案再等你授权供应商。

回复「U00 通过，开始 U01」或指出需修订的映射项即可。本轮停止。
