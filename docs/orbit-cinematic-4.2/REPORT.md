# Orbit Cinematic 4.2 — 实施报告

阶段：**PARTIAL**，等待所有者 MuMu 实际体验验收，不自称通过。
分支 `feature/g03-orbit-cinematic-4.2`（基线 G02 `a8eb996`），版本 1.0.0-g03 / versionCode 42，
界面标记 `LL4-20261211-g03-orbit42`。唯一 Launcher、安全架构、paymentsEnabled=false、
NO_GO_PUBLIC 均保留。设计包归档于 `design/`（所有者提供，视觉基准）。

## 架构选择（Web 资产层 + 原生门控）

身份页本就是 Trusted Local WebView + 原生桥，Strands WebGL2 生命球引擎也在 Web 资产层，
因此动画组件落在 Web 层，原生层只做并行身份检查与门控：

- `android/app/src/main/assets/identity/orbit-cinematic.js` —
  CinematicSplash / SplashTimeline / LumiCore / OrbitSatellite / OrbitTrack /
  AmbientLight / IdentityTransition
- `android/app/src/main/assets/identity/orbit-cinematic.css` — 舞台/玻璃卫星/轨道/字标样式
- `identity/index.html` — 持久舞台 DOM（同一 canvas 跨页存活）、欢迎页 hero 与
  登录/注册/验证码/访客页 mini 星轨替换旧 mini-hero、路由钩子
- `IdentityExperienceActivity.kt` — 冷启动 splash 门控：动画与身份检查并行，
  两者都完成才导航；LocalLock/进程恢复/应用内返回不播动画，安全门不被装饰延迟
- `IdentityBridge.kt` — 白名单新增 splashDone/splashRetry/splashWelcome
- 系统 Splash 背景对齐深翡翠 `#123E36`，与应用内首帧衔接

LumiCore 复用现有 Strands 引擎（`living/lumi-engine/lumi-bundle.js`，`.orbcanvas` 挂载），
玻璃壳 + 原型四角星品牌层叠加；WebGL2 不可用时 Canvas2D 流体带降级（同一玻璃壳内，
非静态图片）。

## 时间轴（统一单调可见时钟，3800ms）

复用原型 `place()` 数学与常量：0–400ms 远方核心显现；100–1550ms 核心
scale 0.055→1、blur 3→0、环境光点亮、接近终位 smoothstep 减速；1130ms 起三层轨道
间隔 100ms 渐显（850ms）；1330ms 起六卫星（日程/健康/记忆/统计/生活/创造）间隔
150ms 入轨（每颗 800ms，半径 1.38→1、缩放/透明度/深度联动）；2450ms eyebrow，
2700–3380ms Lumivance 字标 +「让智能，融入生活。」浮现；3800ms 过渡。
入轨后 0.12 rad/s 缓慢公转（约 52 秒/圈），文字始终正向；卫星在球后时 z-index
低于核心，遮挡正确。后台切出暂停时钟（只累计可见时间），热恢复不重播。

## 交互与状态

- 跳过：跳过按钮 / 点舞台 / 系统返回键均跳过动画（不退出应用）
- 减少动效：系统 prefers-reduced-motion、MotionPolicy 配置（reduceMotion）、
  `reduce=1` 参数任一命中 → 350ms 快速进入，静态完整场景
- 并行准备：已有会话冷启动时 ensureSessionFresh 与动画并行；首次使用并行预热
  服务连接（capabilities），目标欢迎页
- 等待/失败：动画结束身份未就绪 → 明确「正在确认你的身份…」等待态；
  超过约 4.5s 或检查失败 → 重新确认 / 进入欢迎页，绝不循环动画掩盖失败
- LocalLock：冷启动需解锁时不播动画、直达锁页；动画期间变为需解锁则 resolve 到锁页
- 连续过渡：欢迎页 hero 星轨、登录/注册/验证码/访客/恢复页缩小 mini 星轨，
  同一 DOM + 同一 Strands canvas，轨道相位连续，不重初始化

## 性能与降级

- 帧时间 EMA 监测：900ms 后平均帧 >26ms 自动 Eco（去第三层轨道、去 backdrop
  blur/阴影、引擎 quality=Eco）；极低端（≤2 核或 ≤1GB）直接 Eco
- WebGL2 不可用 → Canvas2D 流体带 + Eco；三幕结构不砍
- 动画不阻塞身份流程（原生 IO 线程并行）

## 逐帧对照（无头浏览器 seek 真实时间轴，400×858）

证据 `evidence/frame-{0300,1050,1750,2500,3450}.png` 对照 `design/frames/`：

| 时刻 | 设计帧 | 实现 | 差异 |
|---|---|---|---|
| 300ms | 远处微小光点 | core scale 0.104、卫星全透明 | 一致 |
| 1050ms | 核心成形靠近、无卫星 | scale 0.74、卫星全透明 | 一致 |
| 1750ms | 日程/健康入轨、其余未现 | 卫星透明度 .46/.26/.06/0/0/0 | 一致（第三颗微显，原型同公式） |
| 2500ms | 六模块基本入轨 | 六颗均 >0.35，最后一颗仍在入轨 | 一致 |
| 3450ms | 星轨完整+字标+文案 | 字标 opacity 1、遮挡 z 序两侧都有 | 核心为真实 Strands 流体带+四角星层，原型为 CSS 球（按交接要求替换）；顶栏仅 eyebrow |

另有 `evidence/frame-sequence/seq-*.png`（475ms 步进帧序列，Web 版辅助证据，
非 Android 实机；本机无 ffmpeg 未录视频）、`welcome-hero.png`、`login-mini-orbit.png`。

## 测试

`tools/orbit-cinematic-test.mjs` 20 项全过：逐帧时间轴、入场顺序、遮挡 z 序、
字标、跳过→等待→欢迎、登录 mini 星轨、跨页同一 canvas、减少动效快进、
错误重试/欢迎、锁优先、无宿主自动欢迎。
回归：导航 43/43、sheet 21/21、album 全过、guest 11/11、packages 三组 exit 0、JS 语法通过。

## BLOCKED

本机无 JDK/MuMu：Kotlin 编译、Android 单测、APK 构建、MuMu 实机录屏与帧率
均未实测，未冒充。所有者验收见下方步骤。

## 所有者构建 / 录屏 / 验收

```powershell
cd D:\Lumivance
git fetch origin
git checkout feature/g03-orbit-cinematic-4.2
cd android
.\gradlew.bat :app:assembleDebug :app:testDebugUnitTest
adb connect 127.0.0.1:16384
adb reverse tcp:3000 tcp:3000
adb -s 127.0.0.1:16384 install -r app\build\outputs\apk\debug\app-debug.apk
# 完整冷启动录屏（先杀进程）：
adb -s 127.0.0.1:16384 shell am force-stop com.lumivance.app
adb -s 127.0.0.1:16384 shell screenrecord --time-limit 12 /sdcard/orbit42.mp4
# 录制期间手动点开 Lumivance；结束后拉回：
adb -s 127.0.0.1:16384 pull /sdcard/orbit42.mp4 .
```

验收清单：① AI 由远及近空间感（小光点→生命球、模糊→清晰、减速）② 生命球真实
Strands 材质/流体光带 ③ 六模块依次入轨（间隔感）④ 球后遮挡正确、文字正向
⑤ 入轨后缓慢公转 ⑥ 字标与「让智能，融入生活。」浮现 ⑦ 欢迎/登录页星轨连续
缩小、不断裂重播 ⑧ 跳过/返回键跳过 ⑨ 减少动效快速进入 ⑩ 已有访客/账户冷启动
动画后直达空间、首次进欢迎页 ⑪ 本地锁开启时直达锁页不播动画 ⑫ 停服务端时
等待/重试/欢迎路径明确 ⑬ 流畅度与发热（MuMu 帧率感受）⑭ 关于页标记
`LL4-20261211-g03-orbit42`。

## phone.call AI 拨打电话（1.0.0-g03.4 / versionCode 46，标记 LL4-20261211-g03-phone）

所有者要求：助手里说「给妈妈打电话」或「拨打 138xxxx」，手机自动拨出。

触发路径（本机确定性意图，不经服务端/模型）：助手页文字与语音页 ASR 转写都先在
本机解析「给X打电话 / 打电话给X / 拨打X / 打给X / call X」（否定/过去式/疑问句
不触发），命中后走现有能力网关 `capabilityIntent phone.call {name?|number?|
candidateToken?}` → 原生解析联系人 → LL4 审批弹窗（显示姓名 + 打码号码
138****8000，能力名「拨打电话」）→ 批准后才拨打，绝不静默拨号。

安全设计：
- 联系人解析只在原生层（READ_CONTACTS 运行时权限，请求前 LL4 人话说明）；
  解析出的号码只存在原生内存，Web 只见打码号码与不透明候选 token（5 分钟过期）。
- phone.call 明确排除服务端双写（其他能力批准后会 dual-write 到
  /v1/gateway，电话不走）：号码不发服务端、不发模型；姓名意图本机拦截，
  连聊天文本都不上行。
- 同名多号码/多联系人不猜：助手页候选 sheet 选一个再提议；查无此人明确提示；
  权限拒绝降级为直接给号码或拨号盘预填。
- 拨打需 CALL_PHONE 运行时权限（批准后请求，附人话说明）；被拒降级
  ACTION_DIAL 预填号码用户自己按拨打。通话不录音不上传。
- 紧急号码（110/119/120/122/112/911/999）与付费声讯前缀（168/160/12590/
  12580 等）在参数校验、解析、执行三处拦截，提示用户自己拨打。
- 号码清洗：空格/横线/括号、+86/0086/86 前缀折叠；非法号码拒绝。

验证：tools/ll4-phone-test.mjs 12 项全过（本机拦截不发 assistantStream、
候选打码无裸号码、token 提议、拒绝提示、紧急拦截、普通聊天不拦截、过去式
不拦截），候选 sheet 截图 evidence/phone-candidates.png；导航 43 / sheet 21 /
album / guest / orbit / packages 三组回归全过。原生单测 PhoneCallTest 已写
（清洗/拦截/打码/意图/候选去重/参数校验），本机无 JDK 未运行，BLOCKED；
MuMu 无真实通话，拨号界面/意图与真机拨打待所有者实测。

所有者验证：通讯录加测试联系人「妈妈」→ 助手说「给妈妈打电话」→ 授权通讯录
→ 审批弹窗核对姓名与打码号码 → 批准 → 授权拨打 → 看拨号界面；再试拒绝、
同名两个号码选候选、拨打110 被拦截、语音页说同一句话。

## 手机操控（无障碍读屏 + 点击/输入，1.0.0-g03.5 / 47）

所有者目标「提出要求，它能够去做」的第一步。强确认、默认关闭、
可随时停止的安全版本，绝不静默操控。界面标记
`LL4-20261211-g03-control`。paymentsEnabled=false、NO_GO_PUBLIC 不变。

架构（全部本机，读屏不出设备）：
- `LumiAccessibilityService`：无障碍服务，按需读取当前窗口节点树
  （文本/描述/可点击/可编辑/边界，密码框内容直接置空不读），执行
  点击/长按/输入/滚动/返回/主页；审批卡与停止悬浮钮为无障碍悬浮窗，
  在其他应用上方也能确认和停止。不截屏、不读通知、不消费后台事件。
- `PhoneControlPlanner`：本机确定性任务拆解（打开X、点击Y、输入Z、
  给X发消息说Y、滚动、返回、主页，多步串联），不经服务端/模型；
  拆不准返回空，Lumi 停下来问，绝不猜。助手文字与语音转写都走
  本机拦截，普通聊天不受影响。
- `PhoneControlController`：状态机。计划先经悬浮审批卡确认，之后
  每一步重新读屏、过守卫、再经审批卡确认才执行，执行后重新读屏
  验证并回报；拒绝/停止/超时（120s）/服务中断立即终止。
- `PhoneControlGuard`：纯逻辑硬拦截——密码/验证码/支付密码框不读
  不填；确认支付/转账等按钮不点（计划期与执行期双拦）；支付宝、
  微信、主要银行等包名黑名单内只读屏摘要不点击输入；手机号/
  身份证/银行卡在任何摘要与审计里先打码。
- 打开应用按启动器标签本机解析（常用应用别名表 + 标签精确/唯一
  包含匹配），同名多义不猜，停下来问。
- 「我的 → 手机操控」LL4 说明页：状态、去系统设置开启、暂停/恢复、
  停止当前任务、当前计划、安全边界、本机操作记录查看与清空。
  审计日志只存本机文件，不上传。
- 数据流：任务文本只到原生规划器；节点树只在原生层；Web 只收到
  打码后的界面摘要、计划与审计。模型不参与规划与读屏理解（后续如
  引入模型规划，必须先脱敏并单独授权）。

验证：tools/ll4-control-test.mjs 18 项全过（mock 宿主/测试数据：
任务本机拦截不发 assistantStream、计划卡、步骤/完成事件、支付任务
拦截、停止短语、普通聊天不拦截、操控页状态/暂停/设置/审计/清空），
截图 evidence/phone-control.png；导航 43 / sheet 21 / album / guest /
orbit / phone / packages 三组回归全过，JS 语法与 XML 解析通过。
原生单测 PhoneControlGuardTest 已写（敏感字段/支付拦截/包名黑名单/
脱敏/目标查找/规划器），本机无 JDK 未运行，BLOCKED；Kotlin 编译、
MuMu 无障碍开启与真实点击、真机行为待所有者实测。上架风险：无障碍
用途需在应用商店做显著声明与审核说明，当前内部测试不公开。

所有者验证：构建安装后「我的 → 手机操控」→ 去开启无障碍服务 →
助手说「打开设置，然后点击 Wi-Fi」→ 计划弹窗批准 → 每步弹窗批准 →
看是否打开 Wi-Fi 页并回报；再试悬浮停止钮、说「停止操控」、暂停后
提任务、打开支付宝应只读不操作、支付页应停下、操作记录可查看清空。

## 账号+密码注册登录（1.0.0-g03.7 / versionCode 49）

所有者电脑 PostgreSQL 未运行、邮箱验证码只是本地文件捕获，注册
走不通，改为账号+密码。存储方案：本地文件持久化账号库
`server/data/identity/password-accounts.json`（与 chat/personal 文件
store 同约定，gitignore 已覆盖 server/data/，备份须包含 server/data），
不依赖 Postgres，服务端重启后账号/会话仍在。密码只存 scrypt
（N=16384,r=8,p=1，随机盐）哈希，绝不明文。账号 4-32 位字母/
数字/下划线、大小写不敏感唯一；密码 ≥8 位含字母+数字、拒绝常见
弱密码；登录失败统一文案防枚举，未知账号同样跑 scrypt；连续失败
5 次锁定 15 分钟；注册/登录按 IP 限流。注册/登录直接发与 OTP
相同结构的会话包，me/refresh/logout/空间访问与身份中心（资料/
会话/安全事件）优先解析本地账号会话，DB 挂着也能用。访客数据不
自动合并（与 OTP 相同语义）；账号空间的访客数据迁移尚未接入，
明确返回 MIGRATION_UNAVAILABLE，访客空间保留不删。邮箱 OTP 与
访客入口保留，账号密码为欢迎页主入口、邮箱降为其他方式。

安全：密码经 Web→原生桥→本机可信服务，不进日志/审计/错误信息，
不存设备，令牌只在原生 SecureSessionStore。当前传输为本机/ADB
reverse 可信连接；公网部署必须 HTTPS。Release Guard 新增生产
拦截：本地文件账号库在 production 模式 fail-closed，直到实现
DB-backed 密码库并显式选择；NO_GO_PUBLIC、paymentsEnabled=false
不变。

验证：password.store 逻辑 Node 直接运行断言全过（注册/重复/弱
密码/错密与未知账号同文案/锁定/刷新轮换/退出/文件无明文），
jest 规格 server/src/identity/password/password.store.spec.ts 已写
（本机无 server node_modules，未跑 jest）；tools/ll4-password-test.mjs
13 项全过（弱密码拦截、错密提示、注册确认/同意门、成功、密码不
进 DOM、欢迎页入口），截图 evidence/password-login.png、
password-register.png；guest/orbit/nav/phone/control/packages 回归
全过。Android Kotlin 编译本机无 JDK，BLOCKED，待所有者构建实测。

所有者验证：git pull 后重启服务端（旧进程需停掉再 start-server，
health 的 database.ok 可仍为 false，不影响账号注册），手机构建
安装后欢迎页「账号密码登录 / 注册」→ 注册页设账号密码并同意协议
→ 注册并进入；退出后用同一账号登录；故意输错密码应提示「账号或
密码不正确」。

## 拨打电话免确认（1.0.0-g03.10 / versionCode 52）

所有者明确要求不想弹确认框。新增设置「拨打电话免确认」于
「我的 → 设置与安全」（手机操控下方），LL4 开关，默认关闭。
开启时先弹风险说明（说错名字/语音识别错误会直接拨出、可能产生
通话费用），确认后才生效；关闭直接生效，恢复确认框。设置持久化
在原生 SharedPreferences（lumivance.phone.call），Web 只能经白名单
桥 phoneCallSettings 读写该布尔值（schema 严格校验，号码/联系人
不跨桥）。

开启后解析到唯一号码即直接拨打，不弹 ApprovalActivity；聊天显示
「正在拨打「妈妈」138****8000…」可追溯，拨打事件写入本机审计
phone-call-audit.jsonl（仅打码号码，不上传）。语音触发同样适用。
不可绕过：紧急/付费号码仍拦截、同名多号仍弹候选选择（消歧）、
通讯录/电话权限仍走系统流程（拒绝降级拨号盘）、号码不出设备、
phone.call 不双写服务端。paymentsEnabled=false、NO_GO_PUBLIC 不变。

验证：tools/ll4-phone-test.mjs 扩展至 23 项全过（mock 宿主：默认关、
风险页先于生效、开启后聊天文案、候选仍弹、紧急仍拦截、拨打结果
打码进聊天、关闭恢复确认文案），截图
evidence/phone-dial-noconfirm.png；control/nav(43)/packages 回归
全过，JS 语法通过。HostBridgeSchemaTest 新增 phoneCallSettings
用例；本机无 JDK，Kotlin 编译与单测未运行，BLOCKED，真机拨打
待所有者实测。

所有者验证：拉代码构建安装 → 我的 → 设置与安全 → 打开「拨打电话
免确认」→ 读风险说明确认开启 → 助手说「给妈妈打电话」应直接拨打
且聊天显示打码号码 → 关闭开关后再说应恢复确认框。

## 本机语音识别（1.0.0-g03.11 / versionCode 53）

所有者真机报错「本机无可用语音识别」（国行手机无系统识别服务），
且 VSEP 网关目录只有 7 个对话模型、无 Whisper，云端转写不可行。
改方案：服务端本机转写。选型 faster-whisper（Python，small 模型
中文效果/体积平衡，CPU int8，PyAV 直接解 m4a；sherpa-onnx 中文
流式模型需额外模型包管理，whisper.cpp 需编译，Windows 安装便利性
均不如 pip 一条命令）。安装：scripts/install-asr.ps1 一条命令装
faster-whisper 并预下载 small 模型（-Mirror 走 hf-mirror，-Model
可换 base/medium）。零密钥、零额度、录音不出所有者电脑。

链路：Android 系统识别不可用时自动降级——MediaRecorder 录 m4a
（AAC 16kHz 单声道，最长 60 秒自动结束），语音页点按开始、点
「说完了」结束，上传本机服务端 POST /v1/ai/voice/transcribe
（会话鉴权、≤10MB/≤60 秒、格式白名单、内存转发不落盘、审计只记
时长/成败/模型）。服务端常驻 Python 子进程
（scripts/asr/transcribe_server.py，模型只加载一次，stdin/stdout
JSON 行协议，录音 base64 内存传递）。引擎未安装返回
ASR_ENGINE_NOT_INSTALLED + 安装命令文案，语音页直接显示。云端
网关转写保留为备选：仅当 server/.env 显式配置 LUMIVANCE_ASR_MODEL
且本机引擎不可用时才尝试（/audio/transcriptions，用户自配兼容
网关亦可作来源，密钥只在服务端）。转写文本走现有流程：本机意图
拦截（打电话/操控）→ AI 对话 → 系统 TTS 朗读；系统 TTS 不可用
明确提示，云端 TTS 列后续。语音页隐私说明：录音发往你电脑上的
Lumivance 本机转写，转写后即删除、不保存。系统识别可用时保持
原路径优先。paymentsEnabled=false、NO_GO_PUBLIC 不变。

验证：服务端转写逻辑 Node 直接运行断言全过（multipart 解析、
mock 网关成功/模型不支持/未配置/超限）；本机引擎管理器 mock
Python 子进程断言全过（常驻转写、未安装错误码+安装指引）；
jest 规格已写（voice-transcribe.spec.ts、local-asr.spec.ts，本机
无 server node_modules，未跑 jest）；tools/ll4-voice-test.mjs
7 项全过（mock 宿主：云端录音态说完了按钮、隐私说明、转写中、
安装指引显示），截图 evidence/voice-local-asr.png；phone/control/
nav(43)/packages 三组回归全过。语音状态如实：本机转写已实现，
待真机验证，不冒充 PASS；Android Kotlin 编译本机无 JDK，BLOCKED。

所有者验证：git pull → powershell -File scripts\install-asr.ps1
（装引擎+下模型）→ 重启服务端 → 构建安装 APK（versionCode 53）
→ 手机语音页点麦克风说话 → 点「说完了」→ 应转写并回复朗读；
再试语音「给妈妈打电话」走本机意图。未装引擎时语音页应显示
安装命令而不是假装成功。

## 语音页光球闪烁修复（OPPO A55 真机反馈，1.0.0-g03.12 / versionCode 54，标记 LL4-20261211-g03-orbsteady）

根源：本机 ASR 录音电平事件 reason=cloud_level 每 120ms 到达 Web，
living-shell 的 voiceState 处理只对 rms/pump 跳过整页渲染，cloud_level
落入 safeRender → screen.innerHTML 重建 → 新 orbcanvas → 引擎 mountAll
dispose 旧 WebGL 上下文（loseContext）并重建 program/intro，说话时
以 120ms 节奏闪烁；回复流式结束同样整页渲染连带光球重挂。叠加：
boot 的 Canvas2D 兜底在 WebGL 光球底下以 60fps、DPR≤2 同步重绘
（双份光球成本），电平抖动直达 shader，FPS 采样无降级动作。

修复：voiceState 同状态事件一律原地更新（电平百分比 span、波形
transform scaleY、caption 文本），仅状态迁移整页渲染；电平 JS 低通
（α=0.35）+ shader activity 时间常数放宽（0.18/0.5s）；流式 delta
只首帧发布 THINKING，流式结束仅助手页渲染；引擎 mountAll 幂等
（同画布同质量保留 GL 挂载，只同步 props）；GL 画布打 dataset 标记，
2D 兜底跳过、30fps、DPR≤1.25（Eco 1.0/12 条纹）；低端设备
（cores≤4 或 deviceMemory≤3）光球 DPR 上限 1、折射 0.6；FPS 单向
降级滞回：预热 4s 后连续 3 个 1s 窗口 <24fps 锁定 Eco（会话内，
不持久化，用户手动改质量可解除），禁止来回切换。lumi-bundle 由
源文件重新拼接生成。

验证：ll4-voice-test 扩至 11 项全过（新增 30 次 cloud_level 高频
模拟：orb canvas 与 screen DOM 身份不变、电平/波形原地更新）；
phone/control/nav(43)/orbit 回归全过；JS 语法通过。真机闪烁效果
待所有者 OPPO A55 实测，不冒充 PASS。paymentsEnabled=false、
NO_GO_PUBLIC 不变。

所有者验证：git pull → 构建安装（versionCode 54）→ 语音页说话
观察光球（应平滑呼吸无闪烁）→ AI 回复朗读时观察 → 关于页标记
LL4-20261211-g03-orbsteady。
