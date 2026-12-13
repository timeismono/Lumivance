# H03 Generative UI 2.0 报告（PARTIAL，待 owner 验收）
分支 feature/h03-generative-ui-2，基线 185f764（h02.2-final），版本 1.0.0-h03.1/vc79。
差异记录：owner 规格写 1.0.0-h02.1/vc75，实际封存 1.0.0-h02.4/vc78，以实际为准，未覆盖历史。
paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC，未合并 main，不进 H04。

## 实施（A-H）
- A 审计：复用 Living Shell、ui-schema v0.1、Capability Gateway、H02 意图/方案/能力目录、Platform Adapter；不建空模块。
- B Schema v2.0.0 + Component Registry（12 组件全字段注册，未知降级，禁任意 JS/HTML/SQL/Shell）。
- C Renderer（genui-renderer.js 双端共用）+ Layout（single/two-column/grid/timeline/h-scroll/collapsible/full-width，移动优先）。
- D 交互/绑定：只读绑定源白名单（todo/schedule/stats/module/life/memory），副作用走 Capability Gateway 审批+幂等键。
- E 状态：loading/empty/error/offline/disabled/permission-required/unsupported/partial，单组件失败不白屏。
- F H02 集成：MODULE_PROPOSAL 块附带 genui 预览文档；确认方案不等于写入授权。
- G 场景：旅游/家庭/健身/财务/学习由功能语义组合（非场景模板），陌生需求同路组合；图表随数据、任务板状态、日历日程、媒体授权空状态如实。
- H 双端共用 Schema/组件/API/Token；PWA 经同一 living 资产渲染；真机未测不标 PASS。

## API
GET /v1/genui/registry；POST /v1/genui/validate|compose|bind|action（bind/action 需登录，空间隔离）。

## 证据
- node tools/h03-genui-test.cjs PASS（转义/图表缩放/任务状态/画廊诚实空状态/不支持状态/表单）。
- JS 语法检查通过；registry 12 组件 node 实测。
- jest spec server/src/genui/genui.spec.ts 已写，VM 无 node_modules 未运行；Kotlin 未改未编译。
- 真实模型生成、MuMu、iPhone 真机、录屏、APK SHA-256 待 owner 环境。

## 门禁
ENGINEERING=PARTIAL，COMPONENT=PARTIAL，AI_GENERATION=PARTIAL（组合器确定性，真实模型未测），
INTERACTION=PARTIAL，DATA_BINDING=PARTIAL（绑定 API 已接，真实数据端到端未测），
MUMU=PARTIAL，PWA=PARTIAL，REAL_DEVICE=BLOCKED，OWNER_EXPERIENCE=BLOCKED，PUBLIC=NO_GO_PUBLIC。
回滚：h02.2-final / 185f764。
