# MuMu 测试

2026-12-25 经 SSH 在 owner PC 实测(隔离包 com.lumivance.app.flowqa,1.0.0-h04.1/vc87):

- 构建:gradlew :app:assembleDebug :app:testDebugUnitTest --offline --no-daemon -PlumivanceIsolated=true -PflowQa=true,BUILD SUCCESSFUL 2m33s,单元测试通过。
- APK:app-debug.apk 16,253,174 bytes,SHA-256 CB8A93E360C719A23339471284605A2F154B52B0080CF11A7EECD078298DDEBE(产物在 PC D:\Lumivance-h04,未入仓)。
- MuMu 实例0 启动,adb 127.0.0.1:16384 连接,安装成功,versionName=1.0.0-h04.1,HybridActivity 前台。
- 截图证据 evidence/:h04-launch(今日,12月25日)、h04-life(生活空间)、h04-assistant、h04-memory、h04-me、h04-restart(force-stop 后重启动回前台)。
- 五 Tab 切换与重启恢复已验证(横屏 960x540)。

未完成(不冒充):场景 A 待办增删改、B 真实模型对话(未调用)、C 私人工具完整闭环、D 日记 CRUD、E 20 次导航/大字/键盘、F 30 分钟稳定性。服务端未启动,业务数据流未验。

MUMU_GATE=PARTIAL。REAL_DEVICE/OWNER=BLOCKED。PUBLIC=NO_GO_PUBLIC,paymentsEnabled=false。
