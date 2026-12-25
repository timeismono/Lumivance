# MuMu 测试

2026-12-25 经 SSH 在 owner PC 实测(隔离包 com.lumivance.app.flowqa,1.0.0-h04.1/vc87):

- 构建:gradlew :app:assembleDebug :app:testDebugUnitTest --offline --no-daemon -PlumivanceIsolated=true -PflowQa=true,BUILD SUCCESSFUL 2m33s,单元测试通过。
- APK:app-debug.apk 16,253,174 bytes,SHA-256 CB8A93E360C719A23339471284605A2F154B52B0080CF11A7EECD078298DDEBE(产物在 PC D:\Lumivance-h04,未入仓)。
- MuMu 实例0 启动,adb 127.0.0.1:16384 连接,安装成功,versionName=1.0.0-h04.1,HybridActivity 前台。
- 截图证据 evidence/:h04-launch(今日,12月25日)、h04-life(生活空间)、h04-assistant、h04-memory、h04-me、h04-restart(force-stop 后重启动回前台)。
- 五 Tab 切换与重启恢复已验证(横屏 960x540)。

未完成(不冒充):场景 A 待办增删改、B 真实模型对话(未调用)、C 私人工具完整闭环、D 日记 CRUD、E 20 次导航/大字/键盘、F 30 分钟稳定性。服务端未启动,业务数据流未验。

MUMU_GATE=PARTIAL。REAL_DEVICE/OWNER=BLOCKED。PUBLIC=NO_GO_PUBLIC,paymentsEnabled=false。

## 2026-12-25 补测 A/C/D/E(h04.1/vc87,隔离包,隔离本地服务 3001+adb reverse,未调用真实模型)

- A 待办:新建 H04QA-todo→审批→列表出现;编辑为 -edit;完成(删除线/完成态);撤销完成;force-stop 重启后首页「下一步」回读。证据 h04-a-*.png。缺陷:todo.delete 有处理无 UI 入口,h04.2 已在编辑表单补删除按钮(待复测)。
- C 私人工具:生活→创造私人工具→手动建表运动日志(未调用模型)→预览字段→确认申请→审批 module.publish→私人分类出现→新增 H04Run/30min/有氧→统计 1条·平均30→筛选力量0条/有氧1条→编辑45min→统计平均45→force-stop 重启回读。证据 h04-c-*.png。未完:记录删除无 UI 入口;模块卸载未测(隔离服务 30 分钟自动停,访客空间数据随之消失,非 App 缺陷;重进私人为空)。
- D 日记:写 H04Diary→审批 diary.create→2026年12月归档(25日)→详情正文。证据 h04-d-diary.png。缺陷:日记编辑/删除无 UI 入口(仅 diary.create 能力)。全局搜索未完成验证。
- E 导航:五 Tab 循环 20 次无崩溃;根页系统返回退出到 MuMu 桌面。横屏 960x540 欢迎页入口在折叠下方且滚动困难(密度 200 后可达),记横屏缺陷。
- 环境:Docker 未运行/PostgreSQL 不可用,隔离服务访客内存模式;真实数据/3017 未触碰。

MUMU_GATE=PARTIAL(业务闭环主要路径已实测,删除类入口与卸载/搜索/稳定性未完)。REAL_DEVICE/OWNER=BLOCKED。PUBLIC=NO_GO_PUBLIC,paymentsEnabled=false。

### h04.2 复验（2026-12-25 13:13–13:22 HKT）
- PC 拉取 8208d7f（先清理 PC worktree 未跟踪 evidence 截图解决 pull 中止），flowqa 构建+JVM 单测 BUILD SUCCESSFUL 2m34s（18 executed），安装 MuMu 成功。
- 待办删除实测：新建 H04Del → 编辑页出现「删除这条待办」→ 审批 todo.delete → 批准 → 今日安排为空。证据 h04-a-delete-entry.png / h04-a-deleted.png。

### h04.3 补充维护实测（2026-12-25 晚 HKT，1.0.0-h04.3/vc89）

环境：owner PC MuMu 实例 0（adb 127.0.0.1:16384），隔离包 com.lumivance.app.flowqa；隔离服务端在 PC 独立目录以计划任务常驻 PORT=3001，LUMIVANCE_INTERNAL_MODEL_ENABLED=false（未调用真实模型），无 DATABASE_URL，访客内存/文件模式；adb reverse tcp:3000→3001。3017 未触碰。PC 主区 D:\\Lumivance 三份未提交服务端修改未触碰。

构建与自动测试：
- flowqa：gradlew --no-daemon --offline :app:assembleDebug :app:testDebugUnitTest -PlumivanceIsolated=true -PflowQa=true，BUILD SUCCESSFUL，JVM 单测通过；最终 APK 16,254,310 bytes，SHA-256 B5F162B81581723F66A21B97F798CE270FA1BDD8D8910A056616ADCA72C9121C。
- debug：BUILD SUCCESSFUL；16,254,302 bytes，SHA-256 6CC32BDF6043811801C1DC1B95AD07FBE9944C76E0709DB1D3DB8EB68D25AAF8。产物在 PC D:\\h04-evidence，未入仓，哈希同步 VERSION。
- 服务端 npm run build 通过；jest src/personal/personal.store.spec.ts + src/studio/private-tool.spec.ts 共 3/3（含跨 space 日记 update/delete 隔离、manualTool manifest 含 record.delete）。
- VM 静态：node --check（living-shell/private-tools/maintenance-test）通过，tools/h04-home-test.cjs 4/4。tools/h04-maintenance-test.cjs 因 PC/VM 均无 playwright-core 未运行，不冒充通过。

实测通过（截图 evidence/h04-3-*.png）：
1. 记录删除：运动日志 2 条（H04Run3/30、H04Lift3/60，统计 2 条·平均 45）→ 编辑记录「删除这条记录」→ 二次确认（无法恢复、统计同步）→ 删除后 1 条·平均 30，列表与统计同步。
2. 模块卸载：工具页「删除这个模块」→ 确认 → Life 私人区「尚未安装私人模块」；全局搜索 H04Run3 无匹配，数据清理无残留。
3. 日记编辑/删除：新建 H04Diary3/beta → 详情「编辑日记/删除日记」→ 编辑改名 H04Diary3Edit，审批卡「编辑日记 · diary.update」批准后列表更新；另建 H04DiaryFinal →「删除日记」审批卡 diary.delete 批准后回记忆 0 篇。App 日记走本地 LocalPersonalStore + 原生审批；服务端 personal diary PATCH 为隔离对齐，App 不直接调用。
4. 全局搜索：待办多关键词（标题+正文）命中并跳转编辑表单；日记多关键词（标题+正文）命中、日期 hint 显示 2026-12-25、跳转详情；工具记录字段值多关键词（H04Run3 30）命中运动日志并跳转工具页。
5. 横屏欢迎页：清数据后横屏 960x540 滚动可达「无需注册，开始体验」并可点进访客流程。

实测发现并修复的缺陷：
- 私人工具记录删除确认无响应：根因手动/AI 建表 manifest actions 缺 record.delete，服务端返回 ACTION_NOT_ALLOWED；已在 private-tool buildTool 补齐（同类排查：studio.propose/propose-ai 原本已有），并加单测；删除失败时关闭确认 sheet 使 toast 可见。修复后重建服务端+APK 复测通过。注意修复前创建的旧模块 manifest 仍缺该 action，需重建模块。
- finder 日记命中 hint 显示 epoch 毫秒截断值；已格式化为 YYYY-MM-DD 并复测。

遗留（不冒充）：真机/owner 体验验收 BLOCKED；真实模型未调用（手动方案已标注）；30 分钟稳定性、大字、键盘、导航全覆盖未验；Playwright 维护测试未运行；隔离服务重启后访客空间失效需重新进入（访客内存模式特性）。

MUMU_GATE=PARTIAL。REAL_DEVICE/OWNER=BLOCKED。PUBLIC=NO_GO_PUBLIC，paymentsEnabled=false。
