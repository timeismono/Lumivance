# H01 内部体验候选

Android 1.0.0-h01.2 / 70，分支 fix/h01-ai-reliability，基线 4b110af。原访客在连接服务前被拦截，旧界面丢失错误类别，展示成没有回答。修复了身份恢复入口、请求关联、流中断处理和 Life 转场重入。隔离服务上同一 MuMu 的家庭活动问题取得了 687 字符正文。日常服务未替换。

| 门禁 | 结论 | 依据 |
|---|---|---|
| ENGINEERING_GATE | PARTIAL | 已验证已知故障；全链路追踪、工具续答、写入失败恢复等仍缺验收 |
| MUMU_GATE | PARTIAL | h01.1 有 20 条非空真实回复，已验证网络恢复和 20 次模块重入；完整升级、并发切换和后台矩阵待验 |
| REAL_DEVICE_GATE | BLOCKED | adb 仅连接 MuMu |
| OWNER_EXPERIENCE_GATE | BLOCKED | 等待所有者体验 |

paymentsEnabled=false，PUBLIC_RELEASE_GATE=NO_GO_PUBLIC。未开始 H02。

[原始故障](ROOT-CAUSE.md) · [真实请求](REAL-MODEL-EVAL.md) · [回归](REGRESSION.md) · [验收缺口和回滚](BLOCKERS.md)。构建清单位于 release/lumivance-1.0.0-h01.2/BUILD.txt。

h01.1 配对使用同台 MuMu 的新访客空间，20/20 条非空，早期与末轮暗号均正确；重启 APP 后重开历史成功。API 运行于隔离回环服务；普通手机的常驻局域网连接方案仍待真机验证。

## 2026-12-13 补充复验

h01.2 对应 63d534a。服务端等待响应头和正文分片均有超时限制。客户端保留已有正文和合法卡片，拒绝未知组件充当有效回复。Android Debug 构建及单测通过，[设备 APK 摘要](evidence/h012-installed.sha256)与交付包一致。[服务端全量结果](evidence/h012-jest.txt)为 37 套 125 项通过，使用 --forceExit，异步句柄问题仍待定位。

临时 MuMu 用户 12 的三轮真实请求均得到非空正文，家庭活动回答含卡片，第三轮正确复述暗号。[逐轮结果](evidence/h012-verification.json) · [截图](evidence/h012-family.png)。此前的 20 轮及录屏属于 h01.1 阶段。复测后已恢复用户 0，移除测试映射并停止临时服务。

[H01-FINAL 同包独立回归与最新门禁](final/REPORT.md)
