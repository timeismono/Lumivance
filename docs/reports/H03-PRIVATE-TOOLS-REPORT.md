# H03.6 安卓私人工具进度 · PARTIAL

源码 62f501e2a19b14fb1276fb823fe7ecd6f188103e 已推送到 https://github.com/timeismono/Lumivance.git 的 feature/h03-private-tools 分支，基线 5d713bd。未合并或发布。

Life → 创造私人工具支持需求描述、澄清、字段预览和手动建表。沿用 Studio 和模块发布审批，记录支持动态表单、编辑、搜索、筛选与统计。服务端限制字段类型并校验写入。未增加系统权限或依赖。

## 本地证据与复测

- server 下 npm run build 成功。隔离服务手动建表接口测试覆盖三个场景、发布审批、写入、非法更新拒绝、修改回读及跨访客隔离。测试工作区另有既存 intent 和 genui 改动，未随本次提交，独立检出后需复测。
- android 下 gradlew.bat :app:assembleDebug :app:testDebugUnitTest --offline 成功，隔离构建追加 -PlumivanceIsolated=true -PtoolQa=true 也成功。APK 位于本地 release/lumivance-1.0.0-h03.6/，哈希见 VERSION。dailyqa 文件对应 .toolqa 应用。四个改动的 Web 资源与两个 APK 内文件逐字节一致。
- 真实模型网关 TLS 连接重置，未获得有效方案。联网恢复且授权有效时，在隔离环境运行 node tools/li-local-server.cjs，另开终端设置 LUMI_TOOL_EVAL=authorized 后运行 node tools/h03-tool-eval.cjs。随后在安卓隔离包复测澄清、创建、审批、记录修改与重开。模拟器完整流程与真机均待验。
- paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。
