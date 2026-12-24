# H03.4 安卓今日安排 · PARTIAL

基线 3f4fa9003f12abdc7b784bd75d2ce8d750c92225。应用源码 4e6e9a975ff60c45c1d49ed7b5041ae4d36258d3。分支 feature/h03-android-daily-flow，https://github.com/timeismono/Lumivance.git 。本地提交，尚未推送。保留之前工作树的安卓日期处理、对话草稿与测试并纳入构建。服务端未提交的变更独立保留。

## 体验

首页查看前三项，进入全部可筛选已完成。点标题改名或点圆圈切换状态，需原生批准。勾选未完成事项或日程后生成文字草稿，可加入时间条件，检查后手动发送。回答按行供选择，可修改后转入待办或日记，仍走原生审批。仅展示前 30 个可选行，可手动编辑。任务数据沿用原来的本机投影，每类最多 40 项，完成数按当前投影计算。切页草稿仅驻留当前 WebView，未跨进程保存。未新增权限、依赖、模型或云服务。

## 证据

- Windows JDK 17，Gradle 8.11.1。android 下执行 .\gradlew.bat :app:assembleDebug :app:testDebugUnitTest --offline，独立调试包附加 -PlumivanceIsolated=true。初次并行构建缓存冲突，停止并发后强制重新生成清单与资源，串行构建成功，退出码 0。63 个单测通过，后续复用 Gradle 缓存。检查两个 APK 的包名与五份变动资源逐字节一致。后续请串行构建。
- MuMu 隔离包首次构建实际操作 [主页](../hci5/h03/daily/home.png)、[审批](../hci5/h03/daily/approval.png)、[新建](../hci5/h03/daily/created.png)、[完成](../hci5/h03/daily/done.png)、[撤销](../hci5/h03/daily/undone.png)。增加可选时间条件后更新隔离包，[本机记录保留](../hci5/h03/daily/restored.png)、[选择事项](../hci5/h03/daily/selected.png)、[草稿](../hci5/h03/daily/planned.png)、[重复点击和切页后](../hci5/h03/daily/retained.png)。日期来自设备时钟。原包未覆盖。
- Edge 配合 playwright-core，NODE_PATH 指向依赖，CHROME_EXE 指向浏览器。node tools/h03-daily-test.cjs 退出 0，模拟 Host 与模型，覆盖筛选、修改、选择、手动发送、提取、日记和小屏暗色。相同样例 [改前](../hci5/h03/daily/before.png) 与 [改后](../hci5/h03/daily/today.png)，[模拟回答](../hci5/h03/daily/answer.png)。node tools/ll4-nav-test.mjs 更新为 H03 实际弹窗和单独的 Studio 路由检查，86 项通过。h01-chat-test.cjs、ll4-chat-draft-test.mjs、h03-genui-test.cjs 输出通过。导航及历史专项在最后的条件按钮调整前运行。
- 未调用收费服务。无真机、真实模型、本轮端到端联网写入或 iOS 证据。系统仍需配套本机服务与授权模型。工程和 MuMu 保留 PARTIAL，真机、所有者验收待验证。支付关闭，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。

## 安装

release/lumivance-1.0.0-h03.4 下 dailyqa 包 com.lumivance.app.dailyqa 可与原版并存，debug 包 com.lumivance.app 使用原应用 ID。哈希见根目录 VERSION。访客可离线试用今日待办。两包默认 127.0.0.1:3000，仅适合本机或 USB 调试转发。若已确认电脑配套服务监听 3017，可执行 adb -s 设备序列号 reverse tcp:3000 tcp:3017，断开后需重新检查。不要直接把回环地址用于无线连接。退出测试可回到原包，勿清理原应用数据。
