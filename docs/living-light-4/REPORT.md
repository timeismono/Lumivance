# Living Light 4.0 — Quiet Intelligence 实施报告

日期：2026-12-11
分支：`design/ll4-quiet-intelligence`（基线 rc.1 tip `4f971b0` / 标签 `v1.0.0-rc.1`，所有者明确选择不等 G01）
门禁：`paymentsEnabled=false`，`PUBLIC_RELEASE_GATE=NO_GO_PUBLIC`（未改 VERSION/门禁，未合并 main/rc，未打标签）
阶段判定：**PARTIAL**（视觉层 16 路由已按原型复刻并截图比对；APK/真机/语音未验证，见下）

## 做了什么

- G02 tokens/组件：`android/app/src/main/assets/living/ll4.css`，从原型 HTML 提取
  tokens（bg #F8F7F1 / paper #FFFEFA / ink #192D27 / line #E3E5DB / accent #28594A /
  soft #E8EEE4 / hero #183B34→#102C28 / glow #B5DFC7 / gold #D4B984）与组件
  （hero、dateband、task、bento tile、pill、listitem、composer、memoryhero、journal、
  profile、voice、themechoice、layoutitem、switch 等），由 HybridActivity 在
  u07-polish 之后注入。原型四主题（Living Light/Deep Ocean/Obsidian/Golden Hour）
  映射到现有 Lumi 预设；六个生命球预设全部保留（视觉实验室）。
- G03 五主页面：today/life/assistant/memory/me 按原型版式重写渲染器，接真实投影
  （真实日期/问候/待办、模块 Registry、日记、身份 kind），演示数据全部移除。
- G04/G05 扩展页：voice/agent/studio/module/appearance/layout/privacy/model/
  welcome/journal/schedule 全部有 LL4 页面；agent/studio/model/设计/布局工作台
  保留原有真实接线（审批、幂等、SSE、Personal Config、Studio 生成），外层换 LL4 页头与组件样式。
- Chrome：顶栏（品牌/返回+标题）、底栏（今日/生活/助手/记忆/我的，助手深色胶囊）
  与原型一致；子页隐藏底栏；假状态栏/Home Bar/PREVIEW/SIMULATION 标签不进 APP。
- 身份入口：identity welcome 改为 LL4 设计（暖白、居中生命球、衬线标题、
  「无需注册，开始体验」→ guest、「邮箱登录 / 注册」→ methods），真实认证流程不变。
- 生命球：保留 Strands WebGL2 / Electric Border / MotionPolicy；Canvas 降级配色
  适配 LL4 深翡翠。密钥仍只走原生界面，Web 层无 API Key 输入框。

## 逐页复刻结论（400×858，隔离测试投影，固定时钟 2026-12-11 09:41）

证据：`docs/living-light-4/evidence/prototype/*.png`（原型渲染，含假状态栏）与
`evidence/implementation/*.png`（实现版）+ `implementation/report.json`。
像素差为裁掉原型 36px 假状态栏后的平均绝对差（0–255），含动态生命球与真实数据差异，
仅作布局漂移参考，不作 PASS 判据。

| 路由 | 结论 | 像素差 | 说明 |
|---|---|---|---|
| today | PASS | 13.1 | 版式/hero/日期带/议程/记忆条一致；数据为真实投影 |
| life | PASS | 59.6 | 版式一致；差值大因测试投影多一个私人模块 tile 顶移宽 tile，且深色 tile 对位敏感 |
| assistant | PASS | 9.0 | 空状态/建议/composer 一致；真实 SSE 接线保留 |
| memory | PASS | 14.9 | hero/日记列表/长期记忆一致；多一行日记/相册/时间轴切换（保留原功能） |
| me | PASS | 5.7 | 与原型最接近 |
| voice | PARTIAL | 10.9 | 版式一致；真实 ASR/TTS 未验证（BLOCKED），状态文案为真实状态 |
| agent | PARTIAL | 17.3 | LL4 页头+真实工作台；原型「当前任务卡」在无任务时不出现，创建入口在前 |
| studio | PARTIAL | 23.4 | hero 一致；下方为真实 Studio 工作台（步骤/生成/安装），比原型多真实控件 |
| module | PARTIAL | 24.1 | 统计卡/图表/记录结构一致；无真实记录时图表为空态说明，不伪造统计 |
| appearance | PASS | 11.8 | 四主题卡/LIVE PREVIEW/动态视觉一致 |
| layout | PASS | 9.4 | 布局项/AI 设计/恢复默认一致；多「完整布局工作室」入口 |
| privacy | PASS | 10.4 | 私人空间/授权/账户安全一致；长期记忆为真实状态徽标而非演示开关 |
| model | PASS | 15.4 | 服务商卡/连接新服务/API Key 安全录入一致；状态为真实 hasApiKey |
| welcome | PASS | 31.0 | 版式一致；差值因原型含假状态栏与按钮文案位置，identity 版另见 welcome-identity.png |
| journal | PARTIAL | 21.9 | 标题/大图/衬线正文一致；测试日记正文短于原型演示文 |
| schedule | PASS | 7.0 | 议程/新建待办一致 |

有意差异（记录）：触控目标由原型 40–44px 提升至 ≥48px；muted 由 #75827A
加深为 #66756B（bg 上对比度 3.74 → 4.53，满足小字 4.5:1）；顶栏右侧图标
today/me 用 bell（原型 today/me 为 bell，life/memory 为 search，实现统一 bell→任务）。

## 验证证据

- 截图 harness：`tools/ll4-screenshot.mjs`（playwright-core + headless chromium，
  按 HybridActivity 注入顺序，隔离测试投影，明确非真实用户数据）。
  400×858：16/16 路由渲染、无横向溢出（report.json）。
  320/360/390/430 宽：各 16 路由无横向溢出（overflowX=false）。
- 交互回归（headless，mock Host）：today 渲染、待办勾选发出 todo.update 审批意图、
  底栏五页导航、助手建议填充输入框、composer 可见、子页隐藏底栏、
  外观主题切换 ocean 生效、返回导航、identity welcome 渲染 — 全部通过。
- 包测试：packages/contracts、module-schema、ui-schema `npm test` 均 exit 0。
- JS 语法：living-shell.js、index.html、identity/index.html、harness 均通过。
- 服务端未改动，未跑服务端测试（纯视觉层 + HybridActivity 注入列表一行）。

## 未验证 / BLOCKED

- APK 构建：本机无 JDK/Android SDK，**未构建**。所有者在 Windows 上执行：
  `cd D:\Lumivance\android && .\gradlew.bat :app:assembleDebug`
  （注意：本分支基线为 rc.1，不含 G01 的唯一 Launcher 等修复——所有者知情选择。）
- MuMu / 真机截图、真机 DPI/字体/刘海/IME/返回键：BLOCKED，待所有者构建后验证。
- 真机麦克风与完整 ASR→AI→TTS、图片理解/生图、生物识别/硬件 Keystore、
  公网邮件 OTP：继续 BLOCKED，未用浏览器/模拟器证据冒充。
- TalkBack 全量语义：已加 aria-label/role/aria-pressed/aria-checked 基础语义，
  真机 TalkBack 未测，PARTIAL。

## 回滚

- 分支 `design/ll4-quiet-intelligence` 独立于 rc.1；回滚即切回
  `feature/u09-final-rc`（`4f971b0`）或标签 `v1.0.0-rc.1`，无需改数据。
- 本次提交：G02 tokens、G03 五主页面+扩展路由、证据/报告（见 git log）。

## MuMu 实机旧 UI 紧急修复（2026-12-11）

所有者 MuMu 截图（09:19–09:20）显示旧 UI：今天页「早上好，访客。今天慢慢来。/
生活有光，我在身旁」、助手页旧分段与竖排 composer、我的页列表压缩错位。
阶段判定维持 **PARTIAL**，直到所有者 MuMu 复验。

### 根因（已复现，非猜测）

LL4 此前只靠 HybridActivity 在 onPageFinished 后 evaluateJavascript 注入
ll4.css + engine + living-shell.js 接管渲染；`living/index.html` 本身仍是
旧 UI（内置旧渲染器与旧文案）。无头复现：只加载 index.html 不注入，
截图即旧 UI（`evidence/mumu-fix/before-index-only-*.png`，文案与所有者
截图一致）；注入后才是 LL4。也就是说注入只要没生效、生效的是旧包资产、
或 WebView 命中旧缓存，看到的就是旧界面——结构上必然脆弱。之前的
harness 手动注入 shell，没覆盖「页面自带」这一真实要求，证据不成立。

### 结构性修复

- `living/index.html` 重写为纯 LL4 页面：ll4.css 以 link 加载，
  `ll4-boot.js`（新增）+ lumi-bundle + living-shell.js 以普通 script
  标签按序加载；静态首屏即 LL4 设计。旧内置渲染器/旧文案/旧底栏/
  桌面 rail/inspector/假状态栏全部删除，仓库内已无旧文案。
- `ll4-boot.js` 提供 shell 期望的全局（icons/ic/art/pages/state/
  renderers/render/goTo/toast/sheet/startCanvas），占位渲染器也是 LL4；
  shell 失败、投影未到、离线访客看到的都是 LL4。生命球 Canvas 降级
  改为深翡翠（不再洗白）；衬线栈改为 Noto Serif CJK SC / Source Han
  Serif SC / Songti SC / STSong / Georgia / serif。
- HybridActivity 注入改为幂等安全网（shell 已运行则跳过；真要注入时
  先 boot 后 shell，boot 本身幂等不重置 live renderers/state）。
- HybridActivity 与 IdentityExperienceActivity 的 WebView 缓存改为
  LOAD_NO_CACHE：打包资产不许被上一版 APK 的缓存顶替。identity 页
  本身自包含 LL4 welcome，不依赖注入。
- 关于页显示界面版本标记 `LL4-20261211-mumu-fix`，所有者可核对装的
  是不是新包。

### 复验（真实路径，证据在 evidence/mumu-fix/）

- 不注入、只开 index.html（mock Host 投影）：16 路由全部 LL4 渲染、
  无横向溢出（implementation/，harness 已改走真实加载路径）。
- 无宿主（投影缺失）：today/assistant 仍 LL4；shell 被阻断、全部 JS
  被阻断：仍 LL4 首屏，无旧文案（after-*-blocked-*.png）。
- 模拟原生重复注入：幂等，不回退、不重置（after-double-inject-me.png）。
- 320/360/390/430 宽：无溢出。packages 三组测试 exit 0；JS 语法全过。
- 逐页状态与上一节相同（11 PASS / voice·agent·studio·module·journal
  PARTIAL），但证据已换成真实加载路径；APK/MuMu/真机仍 BLOCKED，
  待所有者重新构建安装复验后才能升级判定。

### 所有者重新构建安装（Windows）

```powershell
cd D:\Lumivance
git fetch origin
git checkout design/ll4-quiet-intelligence
git pull
cd android
.\gradlew.bat :app:assembleDebug
adb connect 127.0.0.1:16384
adb -s 127.0.0.1:16384 install -r app\build\outputs\apk\debug\app-debug.apk
```

装好后先到「我的 → 关于 Lumivance」确认界面版本为
`LL4-20261211-mumu-fix`，再逐页截图与设计对比。

## G02：LL4 移植到 G01 基线（2026-12-11）

分支 `feature/g02-ll4-on-g01`，从 G01 `fix/g01-core-experience`（`2c34066`）
切出，一次 merge LL4 分支 `design/ll4-quiet-intelligence`（`0dde35a`）。
选 merge 而非逐个 cherry-pick：两边共同祖先 `4f971b0`，重叠文件仅 5 个，
一次冲突解决比六次重复冲突可控。版本升至 `1.0.0-g02` / versionCode 35
（可覆盖 G01 的 34 与 rc.1 的 33），界面版本标记 `LL4-20261211-g02-on-g01`。
阶段仍 **PARTIAL**，等所有者 MuMu 复验；paymentsEnabled=false，
PUBLIC_RELEASE_GATE=NO_GO_PUBLIC 未变。

### 冲突解决（5 个重叠文件）
- `AndroidManifest.xml`：G01 结构为准（唯一 LauncherActivity、其余
  exported=false、Hybrid adjustResize），图标换 LL4 自适应图标，名称 Lumivance。
- `living/index.html`：LL4 版为准（页面本身即 LL4，绝不回退旧 UI）。
- `living/living-shell.js`：3 处冲突取 LL4 版式，G01 功能以 LL4 样式整合：
  助手页顶部「对话历史 / 新对话」、我的页「服务连接」行、模型页
  「打开安全录入」接原生模型设置。G01 的 replyId 回复路由、lumiBack
  返回栈自动合并保留。
- `HybridActivity.kt` / `IdentityExperienceActivity.kt`：自动合并，
  G01 的 ServiceConnection 可信端点（默认 http://127.0.0.1:3000，
  MuMu 经 adb reverse）、空间隔离、来源校验、replyId 路由与
  LL4 的 LOAD_NO_CACHE、幂等注入安全网同时保留。

### G01 行为保留核对
唯一 Launcher + 外部启动拒绝（g01_entry_regression.py 对展开包名的
合并清单模拟运行 PASS；源码清单 LAUNCHER 计数=1）；身份入口收敛与
debug 入口移除；可信服务地址不退回 10.0.2.2 默认；访客真实 AI 的
chatHistory/原生连接与模型设置入口；WebMessage replyId 回复路由
（截图 harness 已按此协议更新，投影正常到达）；系统返回栈 lumiBack；
服务端改动未动。

### 验证证据
`evidence/g02-on-g01/`：真实加载路径（index.html 自带 LL4，无手动注入）
16 路由 400×858 截图 + 原型对照，全部无横向溢出；320/360/390/430
宽各 16 路由无溢出。逐页状态同上表（11 PASS，voice/agent/studio/
module/journal PARTIAL）；助手页多历史/新对话入口、我的页多服务连接行
为 G01 功能整合。生命球：livingLight 预设改深翡翠色板，Strands 暗色
分支底色由纯黑改深翡翠渐变，不再洗白/全黑。packages 三组测试 exit 0，
JS 语法通过。Android 单测/APK 本机无 JDK 未跑，BLOCKED，所有者在
Windows 执行 assembleDebug + testDebugUnitTest 后 adb install -r 覆盖安装，
先确认关于页界面版本标记，再 MuMu 逐页截图复验。

## G02 导航返回死循环修复（2026-12-11，所有者 MuMu 实测）

缺陷：私人模块页与创造（Studio）页左上角返回只能在两页间来回跳。
根因：两套导航栈互相污染——`ll4-boot.js` 顶栏返回用单步
`state.previous` 并经 `goTo(previous)` 前进式导航（goTo 又把当前页写回
previous，单步必然二页循环）；`living-shell.js` patchNav 另维护一套
stack 供系统返回 `lumiBack`，顶栏返回还会被 patched goTo 再 push 一次。

修复：统一一套历史栈，归 `ll4-boot.js` 所有。前进导航 push 离开页；
顶栏返回与系统返回共用 `lumiBack`，pop 目标页且不再 push；根页
（today/life/assistant/memory/profile）切换清栈；同页 goTo 不入栈；
栈空时根页返回 false 交宿主（HybridActivity finish，G01 契约不变），
子页无历史时回退其根页；voice 特殊逻辑保留（返回落 assistant，
栈中 voice 目标亦落 assistant 并清栈）；modal 优先关闭。shell 的
patchNav 只保留滚动保存 + pageChanged 通知包装，不再自维护栈。
不改视觉版式与 G01 安全/连接/桥接行为。版本升至 `1.0.0-g02.1` /
versionCode 36（覆盖 35），界面版本标记 `LL4-20261211-g02-navfix`。
阶段仍 **PARTIAL**，paymentsEnabled=false，NO_GO_PUBLIC 未变。

验证：`tools/ll4-nav-test.mjs` 无头浏览器真实 DOM 点击序列 43 项断言
全过——life→module→返回→life→再返回不回 module；life→studio→返回→
life；life→module→studio 连续返回逐级退回 life；assistant→studio
系统返回；voice 返回与越过 voice 返回；根页切换清栈；profile 子页链；
10 个子页逐个进入/返回；同页 goTo 不入栈；modal 优先关闭；根页系统
返回 false。16 路由截图抽查 `evidence/g02-navfix/` 无横向溢出、
无视觉回归；packages 三组测试 exit 0，JS 语法通过。Android 单测/APK
本机无 JDK 未跑，BLOCKED，所有者 Windows 重构建覆盖安装后 MuMu 复验
模块↔创造返回序列。

## G02 写日记弹窗样式修复（2026-12-11，所有者 MuMu 实测）

缺陷：今日页点「写下今天的一句话」后底部「日记标题」输入区完全没样式
（黑色粗体大标题、橙色边框原生输入框、原生小按钮挤在左下角）。
根因：`living-shell.js` 的 `promptSheet()` 把 `.modal` appendChild 到
`document.body`，而 ll4.css 的 `.modal/.sheet/.input/.primary/.secondary`
全部作用域在 `.phone` 之下，弹窗在 `.phone` 外样式全部失效。

排查清单（所有 appendChild 到 body / .phone 外的浮层）：
- `promptSheet` 弹窗（日记/新待办/私人主题名称）——已修，挂 `.phone`。
- 对话历史弹窗（history）——同类问题，已修，挂 `.phone` 并补 LL4 版式
  （衬线标题、列表项、关闭按钮、点遮罩关闭）。
- shell `toast`（u07-feedback）——样式本为全局未失效，统一改挂 `.phone`。
- ll4-boot 的 `toast`/`sheet`——原本就挂 `.phone`，确认无误（sheet 补抓手）。
- identity 页无 body 浮层。修复后 living 资产内无 `document.body.appendChild`。

修复：统一 `mountInPhone()` 挂载；sheet 按 LL4 重做（暖白纸感底、顶部
圆角 27px、抓手、衬线标题、标签、输入框圆角细边框+聚焦深翡翠描边、
按钮横排等宽 ≥52px 取消 soft 底/确定深翡翠、遮罩半透明深绿+模糊、
底部安全区 padding）。写日记改为一个 sheet 内同时填标题+多行内容，
一次提交；空标题/空内容不提交（原校验语义不变），改为留在弹窗内
标红空字段+提示，不再两步链式弹窗。数据流不变（diary.create
capabilityIntent，params title/body）。版本升至 `1.0.0-g02.2` /
versionCode 37（覆盖 36），界面版本标记 `LL4-20261211-g02-sheetfix`。
阶段仍 **PARTIAL**，paymentsEnabled=false，NO_GO_PUBLIC 未变。

验证：`tools/ll4-sheet-test.mjs` 无头浏览器真实点击 21 项断言全过——
日记弹窗挂 `.phone`、标题+内容同弹窗、27px 圆角/衬线标题/等宽
≥48px 按钮、空提交不发送且不关弹窗、填好提交 diary.create 只发一次
且日记经 projectionDirty 出现在记忆页、取消不提交、系统返回先关
弹窗、新待办弹窗同 LL4 样式、对话历史弹窗挂 `.phone`、toast 挂
`.phone`、body 上无浮层。截图 `evidence/g02-sheetfix/`（隔离测试数据）。
导航回归 `tools/ll4-nav-test.mjs` 43 项全过；packages 三组测试 exit 0；
JS 语法通过。Android 单测/APK 本机无 JDK 未跑，BLOCKED，所有者
Windows 重构建覆盖安装后 MuMu 复验写日记弹窗。

## G02 相册上传照片（2026-12-11，所有者确认要做）

功能：记忆页「相册」标签新增真实上传——LL4 空状态与网格下方均有
「上传照片」入口（≥52px），点开系统多选文档选择器（OpenMultipleDocuments，
仅 image/jpeg|png|webp|gif，一次最多导入 9 张）；缩略图三列网格（16px
圆角、方形裁切），点开全屏 LL4 预览（深绿遮罩、文件名+日期、关闭），
预览内删除为两步确认（删除照片→确认删除），真实删除索引与文件；系统
返回键先关预览（.modal + lumiBack）。助手页附件选择器与相册选择器是
两个独立 launcher，互不消费结果。

存储方案：设备本地私有存储，不走服务端。理由：云同步 NOT_IMPLEMENTED，
照片不出设备符合隐私定位与 AGENTS.md「禁止默认上传私人相册」红线。
照片存 `filesDir/album/<spaceKey>/`（index.json + `<uuid>-full.jpg` +
`<uuid>-thumb.jpg`），导入时重编码 JPEG（最长边 2048、缩略图 480），
顺带剥离 EXIF/GPS；投影只给 `/album/<uuid>/thumb|full.jpg` 相对 URL，
由 AlbumAssetHandler 在 appassets 域 serving，不把 base64 塞进投影 JSON，
不暴露 file://content:// URI。旧 album 元数据提示（无位图）不再投影
冒充照片（原 prefs 数据未删）。

隔离与限制：spaceKey 为 SHA-256(userId:spaceId) 摘要（local_offline 用
固定键，与 HybridActivity 的 SharedPreferences 隔离规则一致），换身份
目录不同，列表/serving/删除都只认当前空间索引，UUID 严格校验防路径
穿越。单张 ≤15MB、≤5000 万像素、仅 JPG/PNG/WebP/GIF（GIF 存静态首帧，
HEIC 等无法解码格式明确报错）、相册上限 500 张，超限均有中文提示。
相册照片不自动发给 AI，图像理解 BLOCKED 事实不变。版本升至
`1.0.0-g02.4` / versionCode 39，界面标记 `LL4-20261211-g02-album`。
阶段仍 **PARTIAL**，paymentsEnabled=false，NO_GO_PUBLIC 未变。

验证：`tools/ll4-album-test.mjs` 无头浏览器真实点击 20 项全过（mock
host 注入隔离测试图片，模拟原生 imported+projectionDirty 事件）——
空状态→上传→2 张缩略图网格→预览→返回先关预览→两步删除→删空恢复
空状态、助手附件回归（pickAttachment + BLOCKED 提示）、320/360/390/430
无横向溢出；截图 `evidence/g02-album/`。导航回归 43 项、sheet 回归
21 项全过（nav 测试点击句柄改为选择器点击，修重渲染 detach 脆弱性）；
packages 三组测试 exit 0；JS 语法通过。新增 Android 单测
LocalAlbumStoreTest（隔离键/尺寸缩放/穿越拒绝/双空间互不可见与删除）
与 HostBridgeSchemaTest album 校验，本机无 JDK 未运行，BLOCKED。
原生 picker、真实文件落盘与重启持久化本机无 MuMu 无法实测，BLOCKED，
所有者 MuMu 验证：导入图片到 MuMu→记忆/相册上传→杀进程重启照片还在
→预览删除→换访客/身份看不到原照片。

### G02 审批确认页 LL4 重做（所有者 MuMu 反馈「这个页面太丑」）

原生 ApprovalActivity 重做为 LL4 Quiet Intelligence：全屏透明窗 +
自绘深绿遮罩，暖白纸感卡片 27dp 圆角，衬线标题「需要你的确认」，
说明改人话「Lumi 想帮你做这件事，你确认后才会执行；拒绝不会有任何
改变。」，能力标识改小 pill（中文名 + 原始 id 小字保留透明），
summary 作 soft 底主体卡，paramsPreview 不再裸 JSON——解析为
「将写入的内容」可读键值行（标题/内容/标记完成/记录编号/模块/
记录内容/防重复编号等，嵌套对象展开一层，全部键可见；解析失败
如 280 字符预览截断则原样小字展示，不隐藏）。按钮横排等宽 52dp
圆角 16dp：拒绝 soft 浅绿底深字、批准深翡翠底白字，与写日记
sheet 一致；contentDescription 与初始焦点（默认落在「拒绝」）保留。

契约不变：RESULT_OK/RESULT_CANCELED + EXTRA_REQUEST_ID，
exported=false，Gateway/幂等/不自动写入语义未动。返回键与点卡外
遮罩明确为拒绝并回传 requestId（此前 finish 不带 requestId、
回调直接 return，pending 悬置；现在走正规拒绝路径），绝不默认批准。

新增共享 Ll4NativeStyle（LL4 色板/圆角/主次按钮/衬线），顺手统一
LegalActivity 与 IdentityGateActivity 的底色、衬线标题与按钮。
其余原生界面排查：CoreSettings 全部 AlertDialog（连接/模型配置/
删除确认等 8 处）与 HybridActivity 加载失败 AlertDialog 仍是
Material 原生样式，改造需逐个自定义 view 且涉及模型密钥输入，
列为后续项未大改；Compose 旧界面（ui/ 下各 Panel/Screen）不在
当前 Hybrid 入口路径，未动。

版本升至 `1.0.0-g02.5` / versionCode 40，界面标记
`LL4-20261211-g02-approvalfix`。阶段仍 **PARTIAL**，
paymentsEnabled=false，NO_GO_PUBLIC 未变。

验证：导航回归 43 项、sheet 回归 21 项、album 回归全过，
packages 三组测试 exit 0，审批协议未动。视觉稿截图
`evidence/g02-approvalfix/approval-visual-mock.png` 为无头浏览器
按相同 token/尺寸绘制的对照稿，非实机截图。本机无 JDK，
Kotlin 编译与 MuMu 实机效果 BLOCKED，所有者构建后新建待办
触发审批弹窗复验（批准/拒绝/返回键/点卡外四条路径）。

### G02 访客进入竞态修复（所有者 MuMu 反馈「有时候创建访客身份进不去」）

截图症状：访客页同时出现原生 Toast「身份已就绪」与页面 toast
「访客会话创建失败；可继续本地体验」，人停在访客页。根因三条叠加：
(1) 页面 requestGuestEntry 无 busy 守卫，连点多次 guestEnter 在原生
单线程 io 队列里逐个执行，每次都 createGuest 新建会话并 persistBundle
覆盖空间，HybridActivity onResume 发现 spaceId 与 openedSpace 不一致
又把人弹回 Identity；(2) runGuestEnter 先 onEnterApp（Toast+跳
Hybrid+finish 销毁 WebView）后 reply，成功回复与 Activity 销毁竞态
丢失，页面侧走失败分支；(3) maybeEnterApp 锁拦截时 mountWebUi 重挂
WebView，成功回复发往已销毁的旧页面，人停在访客页。

修复：全链路单飞——页面 guestBusy 守卫+按钮禁用/「正在进入访客
空间…」+15s 超时可重试，成功后保持 busy 等宿主导航不再闪失败，
LOCAL_LOCK_REQUIRED 直接进锁页；原生 GuestEnterGate 合并并发请求
（后续点击加入同一结果，只跑一次），先 reply 页面再 onEnterApp
导航；已有访客会话直接复用、已有账户会话绝不被访客覆盖（空间
不再中途变化，Hybrid 不再弹回）；失败文案改人话不露原始异常，
本地离线访客降级保持。成功 Toast 只在真正进入（或按设计停留
身份中心）时出现，锁拦截明确停在锁页且复用已挂载 WebView；
enterApp 防重复、mountWebUi 销毁旧 WebView、返回回调只注册一次。
G01 身份收敛/隔离/外部启动拒绝未动，服务端访客语义未动。

版本升至 `1.0.0-g02.6` / versionCode 41，界面标记
`LL4-20261211-g02-guestfix`。阶段仍 **PARTIAL**，
paymentsEnabled=false，NO_GO_PUBLIC 未变。

验证：新增 `tools/ll4-guest-test.mjs` 无头浏览器 11 项全过（连点
5 次只发 1 次 guestEnter、进入中按钮禁用、成功无失败 toast、失败
恢复按钮可重试、锁走锁页）；导航回归 43、sheet 回归 21（点击改
选择器点击修 detach 脆弱性）、album 回归、packages 三组全过。
新增 Android 单测 GuestEnterGateTest（合并/重试/空完成），本机
无 JDK 未运行，Kotlin 编译与 MuMu 实机 BLOCKED。所有者复验：
反复杀进程重进访客、连点「开始访客体验」、停服务端 3000 走
本地访客、开本地锁后进访客应停锁页。
