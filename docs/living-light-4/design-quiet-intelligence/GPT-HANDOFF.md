# Lumivance Living Light 4.0 — Quiet Intelligence / 静谧智能

## 交给 muse的实施指令

把此目录完整放进 `D:\Lumivance\docs\living-light-4\design-quiet-intelligence\`（或经所有者确认的设计目录）。首先读取 `Lumivance-LL4.html` 和两张 Overview 图以及 `screens/` 中的逐页截图。

这是所有者待确认的新视觉设计方案。它不是实际 Android APP，也不代表所有设计入口已有后端能力。遵守 G01 的安全门禁；若 G01 尚未完成，先完成唯一 Launcher、可信服务地址、访客真实 AI、多页面返回和身份信任边界修复，再应用 G02/G03 的视觉方案。以实际 Git HEAD 为基线，建立独立分支，保留 RC.1 与此前的可用回滚点。

### 1. 复刻原则

- HTML 内嵌 CSS、SVG 图标和具体布局是视觉真源；截图是视觉核对基准，而不是让 AI 重新猜测的灵感图。
- 复用已有可信本地 Web 视觉层和原生业务核心。将视觉层拆成组件和设计 Tokens 后接入真实业务，禁止把整个演示脚本当作 APP 业务层。
- 不把桌面左右检查栏、手机外框、假状态栏、假系统 Home Bar、PREVIEW/SIMULATION 标签和演示数据直接带进正式 APP；系统栏由 Android 处理，Web 端根据真实 Insets 适配。
- 禁止 Material 化，禁止擅自换字体、缩减留白、使用通用聊天模板或把所有页面变成重复卡片。
- 此原型的 Canvas 生命球是视觉概念；必须保留工程已有的 Strands WebGL2、Electric Border、Canvas 兼容降级及 MotionPolicy。以新方案的颜色、尺寸、位置和节奏适配真实引擎，而非替换它。原有六个主题不要因本原型只有四个示例而删除。
- 如已确认正式品牌图标，保留它。HTML 中的线性品牌标记仅是本方案的视觉提案。

### 2. 设计系统（默认主题）

| Token | 值 | 用途 |
|---|---|---|
| bg | #F8F7F1 | 暖白纸感底色 |
| paper | #FFFEFA | 清晰表面 |
| ink | #192D27 | 主文字 |
| muted | #75827A | 辅助文字；实际测量对比度，必要时加深 |
| line | #E3E5DB | 分隔线 |
| accent | #28594A | 主要按钮、选中与行动 |
| soft | #E8EEE4 | 次级控件底色 |
| hero | #183B34 → #102C28 | 沉浸式深翡翠区域 |
| glow | #B5DFC7 | 柔和生命光 |
| gold | #D4B984 | 审批辅助色 |

字体系：大标题 28–32 CSS px，中文使用清晰宋/衬线风格（原型 Noto Serif CJK SC，实际可用且有授权的等效字族）；正文采用系统中文无衬线，12–14px 为原型基准，实际移动端须根据字号、对比度和可访问性提高；主操作触控目标至少 48dp。标题短、行高 1.28–1.45；正文 1.6–1.8。字体文件未打包，需检查实际 Android 字体效果及授权。

布局：原型手机内容区 400×858 CSS px，主内容左右 20px，卡片内边距 14–19px，主区域圆角 20–27px，普通输入 12–14px，分隔线 1px；一级导航固定，主内容独立滚动，助手输入栏固定在导航上方；随 IME、系统 Insets 与系统字号变化。原型并未证明 48dp、TalkBack 或所有无障碍指标通过，正式实现须补测。

### 3. 页面映射及真实接线

| 原型路由 | 正式业务 |
|---|---|
| today | 真实日期、用户身份、待办、日程、可配置卡片、Lumi 语音入口 |
| life | 模块 Registry、真实摘要、私人模块、Studio |
| assistant | 真实对话、模型、流式 SSE、附件、GenUI 及权限网关 |
| memory | 用户记录、时间轴、AI 记忆授权 |
| me | 统一个人空间、身份中心、模型、设置、安全入口 |
| voice | 实际 ASR/TTS、LumiState、RMS；不可用时真实降级 |
| agent | 真实任务、事件、审批、幂等执行、自动化 |
| studio | propose-ai、Schema 校验、预览、安装及版本 |
| module | 真实私人模块运行、CRUD、统计、权限 |
| appearance | 现有 Visual Lab、主题与 MotionPolicy |
| layout | Personal Configuration Engine、草稿/预览/确认/恢复 |
| privacy | 真实权限、记忆控制、LocalLock、身份与数据 |
| model | 原生安全密钥输入、Model Gateway、能力矩阵 |
| welcome | 安全身份入口、访客及邮箱认证 |
| journal | 真实用户记录及附件 |
| schedule | 真实待办、日程及持久化 |

原型演示的任务、计划、AI 文本、钓鱼模块、图表、用户身份、语音波形和日期均为示例，正式版本禁止复用这些演示状态。原型不存在真实 API Key 输入框、真实登录、网络或录音。未实现功能不显示假成功；财务、健康等占位入口按真实能力矩阵处理。不得删除此前已实现但本原型未画出的页面与业务功能。

### 4. 安全与实施

保持唯一 Launcher、可信服务端连接、外部 Intent 隔离、IdentitySessionState、LocalLockStore、Keystore、安全 Native Bridge、所有权及审批。密钥录入须走可信原生界面；不把 token 或 API Key 返回 Web。模型输出只用受控 UI Schema，禁止任意脚本。配置预览与正式配置隔离。保留历史主题/布局/数据及回滚。不得放开支付或公网发布，不使用未经授权的付费模型。

G02 首先在独立设计分支适配 Tokens、图标、视觉组件、交互原型；G03 实现 5 个主页面并实际接线；G04/G05 完成扩展页面。每次按统一主题、数据、视口、字号和采样时刻截图，并与 `screens/` 比较。动态区域单独录屏，不能用随机帧像素差异判断。对比固定测试数据只用于隔离测试环境。

### 5. 验收

- 在 320、360、390、430 CSS px 及更大视口检查无裁切、重叠、横向溢出；检查真机 DPI、系统字体、刘海、IME 和返回键。
- 五主页面及全部真实子页面操作闭环，禁止仅验证标题可显示。
- 访客无需邮箱，配置受授权模型后完成真实多轮对话，创建待办并持久化。
- Agent 审批、Studio 真模型生成、模块安装/记录/升级、布局恢复、安全门闩、账户隔离均实际复验。
- 同一 APK 的唯一入口、MuMu 截图、实际 Android 真机截图/录屏、APK 哈希、真实测试日志。未获得真机、语音、视觉模型证据，继续 BLOCKED。
- 不以静态截图或浏览器测试替代 Android 真机验收。未通过关键安全门禁不进入下一阶段。

保持 `paymentsEnabled=false`，`PUBLIC_RELEASE_GATE=NO_GO_PUBLIC`。按已有 G00–G07 路线推进，不擅自重开大范围功能开发。
