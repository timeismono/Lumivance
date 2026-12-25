# H03.7 · 查找生活记录 · PARTIAL

基线 3dca0c1，源码 de41bc7cf30b6a9711b79d04ae59ddc87e084892，feature/h03-find。仅本地提交，等待验收，未推送 https://github.com/timeismono/Lumivance.git 。

首页顶部放大镜打开本地搜索。读取当前已载入的待办标题和备注、日记标题和正文、可用模块名称和副标题。支持多词交集、分类、前缀优先和每次多显示 20 条。点待办进入编辑，提交继续走原有审批。日记和工具使用原有路由。无新增权限、持久化、网络请求或运行依赖。范围不包含未加载的旧记录和工具内部数据。

浏览器测试使用外部 playwright-core 和 Edge，配置 NODE_PATH 和 CHROME_EXE 后执行 node tools/h03-find-test.cjs、h03-daily-test.cjs、h03-focus-test.cjs、h03-genui-test.cjs（均在 tools 下），退出码均为 0。模拟原生消息和虚构数据，覆盖正文检索、分类、无结果、多词、编辑、跳转、无自动写入及既有日常流程。真实模型未调用。工作树已有 server 下三项改动未纳入本轮。

ADB 无在线设备。待 MuMu 和真机复测软键盘、系统返回、长列表、切换身份、私人工具打开和审批。paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
Android 下 gradlew.bat :app:assembleDebug :app:testDebugUnitTest --offline 退出 0，元数据 1.0.0-h03.7 / 85。release/lumivance-1.0.0-h03.7/Lumivance-1.0.0-h03.7-debug.apk SHA-256 A4364DFBADD1C160921B7365F2584765373F107DC9C1CECB7C233F7DB7E9D271 。未生成隔离包。
