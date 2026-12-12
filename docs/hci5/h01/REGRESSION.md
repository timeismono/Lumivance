# 回归结果

- Android Debug 构建及单测成功；最终安装包的 aapt 元数据与 VERSION 一致。
- 服务端先前 24/25，Gateway 测试复用固定幂等键命中旧测试结果。改为每个用例创建独立键，同一用例内重放仍用同一键。复测 25/25。全量 Jest 37 套、120 项通过，退出时报告异步句柄；扩大历史窗口后又通过 4 项定向测试。
- 浏览器导航 83 项通过。最终 APK 在 MuMu 交替进入“日程与待办”和“居家管理”20 次，分别覆盖顶部返回及系统返回；逐次比对模块与返回后的 Life 标题区域，误差见原始记录。初次脚本误选“生活记录”（该入口跳至记忆页），保留失败尝试，正式模块测试使用正确入口。
- 隔离服务另一访客读取受测会话得到 404；取消后收到单个 cancelled，再次请求得到非空家庭活动回答。Release Guard 与 Gateway 单测已运行。

[导航断言](evidence/nav.txt) · [MuMu 标题区域比对](evidence/device-life.jsonl) · [Jest 摘要](evidence/full-server-summary.txt)。

最终服务端代码 854ebec 的单进程会话文件原子替换及写入失败分支已加入回归。全量 Jest 37 套、122 项全部通过。[最终摘要](evidence/final-jest.txt)

最终配对在新测试用户 11 完成 20 次真实请求。APP 进程重启并重开历史后恢复了原对话正文；在居家管理返回系统桌面后重新前台化，仍停在同一模块。[前台恢复](evidence/foreground-module.png)
