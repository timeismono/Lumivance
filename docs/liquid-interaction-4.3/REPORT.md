# Liquid Interaction 4.3 · 首轮工程候选

日期2026-12-11。**整体PARTIAL，不是LI01–LI07全部验收通过。** 本轮从G03.11 `9a50281` 建独立分支 `feature/li43-liquid-interaction`，保留原分支和RC标签。候选源码 `16ce34ad2d9da9527d79e5408570ce1e296b645f`。后续证据/报告提交不改变APK源码。

## 交付

Android `1.0.0-li43.1 / 54`，Debug签名，API `/v1`、Bridge `u09-rc1`；服务端npm元数据仍`1.0.0-rc.1`，本轮包含Release Guard修复，需要配套更新服务端构建。根VERSION已更新当前配套，不改历史RC发布清单。

APK：`release/lumivance-1.0.0-li43.1/Lumivance-1.0.0-li43.1-debug.apk`

SHA-256：`99744899C62DA95D400C0DB603177B8B000E4F7244549269547C92D6FA59C2E5`

默认地址`http://127.0.0.1:3000`，Android设备须使用受控ADB reverse，或按工程允许的可信HTTPS/开发端点重建。不能指望手机localhost直接访问电脑。Release仍`https://invalid.local`，未生成公开正式包。

## 已落地的纵向切片

统一Motion token、可中断WAAPI/FLIP、卡片来源定位与反向收回、滚动/输入/焦点恢复、预测返回JS接口及原生回调、后台快照清理；触点聚光、精致轻材质、稳定导航DOM/活动胶囊；真实投影异步状态/骨架/缓存/错误恢复；草稿关闭确认与Sheet退出完成后卸载；流式正文定点更新和错误保留；渲染实例复用、监听/Observer释放与挂载合并。

逐帧发现的首帧完整详情闪现和末帧来源卡片突现，已在`16ce34a`增加源卡片过渡平面、进入前遮盖、末段目标交接；重新构建、安装、录制`android/fixed-transitions.mp4`。整体动效品质仍需高帧率设备实测，不因补丁存在即宣布完全连续。

附加安全修复`e580335`：文件密码库不能靠`STORE_MODE=db`标签绕过生产门禁，实际DB实现缺失前保持fail closed。

## 实际验证

- Android构建成功，JVM 60项（11 suites）0失败；最终视觉补丁重打包成功。
- 服务端Release Guard 5项通过，server build成功；未运行整个server Jest套件。
- 导航43项、Sheet22项通过；新增浏览器18组（含69页宽度组合）通过，使用明确mock host/合成数据，不能替代真实业务联调。
- 浏览器12次重建，visibility监听7→7；同连接GL Canvas重挂复用。RAF采样不是输出FPS。
- 合并Manifest入口静态检查通过；MuMu shell直接启动内部HybridActivity实际Permission Denial。
- MuMu实际安装code54，隔离Android user10，系统WebView110；5主页面、卡片展开/返回、外观返回与滚动回访取得截图；45秒连续交互视频可由完整FFmpeg解码。该视频及第一组设备截图在最终首/末帧补丁之前，最终源码另录12秒fixed-transitions.mp4，不把前一组视频当最终动效通过证据。Playwright精简FFmpeg不支持该MP4，不能据其报错判文件损坏。
- 显示器报告60Hz；最终首/末帧补丁前控制烟测Android gfxinfo共722帧，p50=12ms、p90=29ms、p95=48ms、p99=105ms。新版jank=0与legacy=42.80%不一致，GPU计时无有效样本。**不满足据此宣称稳定60FPS，也不能充当最终补丁后的性能复测。**
- 独立临时服务`127.0.0.1:3001`，数据`C:\Temp\lumivance-li43-X97w8I`，真实MiniMax烟测返回`AI_UPSTREAM_FAILED`，没有宣称真实SSE成功。最初设备为本地访客时也观察到真实身份不可用提示；显式连接独立服务访客后才作上游测试。临时访客内存存储不是重启持久化证据。

## 仍需完成

LI01资产深度逐项审计、完整5级光学折射材质、相册共享图像缩放、Life拖拽/尺寸/搜索收藏、所有新个性化参数、所有异步业务域、原生敏感弹窗视觉、完整25项真实旅程、真实模型/Agent/Studio闭环、TalkBack/字体/刘海/键盘、真机预测手势取消及末帧性能尚未全验收。实体级草稿键和原页面DOM重建成本仍是工程待项。详情见各阶段报告与验收矩阵。

历史真机麦克风、完整ASR→AI→TTS、公网邮件、硬件Keystore、图像理解/生成、云同步等限制未解除。paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC；不升级历史CONDITIONAL_PASS/PARTIAL/BLOCKED。

## 回滚与环境

优先切回保留的G03分支`feature/g03-orbit-cinematic-4.2`，源码基线`9a50281`；不要reset清除他人修改。code54安装code53涉及降级与签名，先在独立测试用户评估，不清空机主数据。完整系统回滚仍按release/ROLLBACK-GUIDE，备份数据库和server/data；本轮不做业务数据库迁移。

MuMu user0未清空；测试使用user10。测试调整旋转/ADB映射并在收尾恢复原设置与原用户，临时测试服务停止；合成测试数据保留而不删除。已有本机3000服务未停止或改配置，server/.env未改写。临时服务停止后user10的内存访客需重新连接，不能当作可持续服务交付。

## 验收返工（2026-12-11 晚，li43.2 / 55）

所有者 OPPO A55 真机验收：卡片展开/返回、触点聚光、草稿保护通过；语音转写与 AI 文本回复已到，但本机 TTS 不可用、状态卡 THINKING、光球仍闪。整体仍 **PARTIAL**。

- 合并 G03 四提交（PyAV 锁定、光球闪烁修复、update-app 一键脚本及加固）进本分支；冲突 4 处按 LI43 交互语义优先手工融合，光球修复完整保留，`scripts/update-app.ps1` 成为正式跟踪文件。版本 `1.0.0-li43.2 / 55`，标记 `LI43-20261211-li43-tts-orb`。
- 服务端合成 TTS：`POST /v1/ai/voice/synthesize`（会话鉴权、文本上限 800 字、内存转发不落盘、审计只记长度/成败），PC 本机 edge-tts 常驻进程，默认音色 `zh-CN-XiaoxiaoNeural`（env `LUMIVANCE_TTS_VOICE` 可换）。edge-tts 经微软免费语音服务合成，回复文本会发往该服务；无密钥无额度。安装：`powershell -File scripts\install-tts.ps1`（纯 ASCII）。系统 TTS 可用时仍优先；未装引擎时明确文案，不假装朗读。
- Android：无系统 TTS 时请求服务端合成并 MediaPlayer 播放（缓存文件播后删除），停止/暂停/新一轮打断正确；朗读文本先去 markdown。
- 状态机：统一 `finishTurn` 收尾，回复到达/播放结束/合成失败/TTS 不可用/模型超时/取消均离开 THINKING；轮次与朗读代际守卫防旧定时器/回调串扰；模型空回复必回调；转写失败（非安装类）恢复聆听重试。
- 验证（本机）：voice Web 测试全过（含新增 speaking→listening 恢复、合成失败恢复断言）、nav 43、phone、control 全过，packages 三组全过；服务端合成 mock 引擎断言全过（jest 规格已写，本机无 server node_modules 未跑 jest）；sheet 测试 1 项失败（diary sheet closed after submit）在合并前基线 897600d 同样复现，非本次回归。Android 编译本机无 JDK 未运行，真机朗读/闪烁待所有者验收。paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC 不变。
