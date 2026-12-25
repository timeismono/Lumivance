# Android H03.8 · PARTIAL

基于 ad59911，新源码 090c91f423d1e90fc19edc91b78def49f2d2a641。feature/h03-android-flow8 本地提交，等待验收，未推送 https://github.com/timeismono/Lumivance.git 。无新增权限及运行依赖。日记新增本机 createdAt 毫秒字段，旧记录无时间保持原状。保留原服务端未提交修改。

android 下 gradlew.bat :app:assembleDebug :app:testDebugUnitTest --offline 以及追加 -PlumivanceIsolated=true -PflowQa=true 均退出 0。包及哈希见 VERSION。tools 下用 node 运行 h03-daily-test.cjs、h03-focus-test.cjs、h03-find-test.cjs、h03-flow-test.cjs 均退出 0，Edge 模拟桥消息。新增表单只写草稿，未调用模型。

MuMu 0 独立 flowqa，使用已有 server/dist，node tools/li-local-server.cjs .nonexistent-flow-test，adb reverse tcp:3000 tcp:3001。仅临时访客。截图在本机 release/lumivance-1.0.0-h03.8/。首次测试通过原生审批建待办、行动拆解与草稿（approval、split、plan），发现工具页读取失败，补齐 HostBridge projection 类型。复测通过手动运动日志预览（sport）、需求草稿（brief、draft）。新写日记无日期，修复持久化后最终包覆盖安装复测旧待办保留和新旧日记分组（finaltoday、finalmemory）。模拟器日期依设备设置。已撤销测试端口映射。横屏首启布局在高密度下需要滑动，仍待优化。

普通包未安装。工具发布写入、真实模型、实体键盘 Ctrl+K、真机与完整横屏回归未验。保持支付关闭、PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
