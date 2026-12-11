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
