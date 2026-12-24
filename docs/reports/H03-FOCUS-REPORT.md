# H03.5 · 行动清单 · PARTIAL

源码 84f6c2e0780b2b48b0cf1c110a2a6c83c40e7707，基线 639d8ea。feature/h03-focus，https://github.com/timeismono/Lumivance.git ，本地提交未推送。原工作树中 intent、genui 的三处变更保持未提交。测试服务构建使用当前工作树。

首页进入行动清单，输入目标、时长及可选限制，可本地添加或生成可编辑草稿。仅发送后进入已配置的模型。配套服务对显式规划前缀跳过旧模板与待确认模块，目标判断和澄清由模型按提示完成。格式不符合时保留原文。最多提取前 10 个匹配步骤，日记正文上限 280 字，按现有原生审批另存，记忆页当前只展示最近 40 篇。编辑不会覆盖旧快照，未保存改动不会自动恢复。偏好仅本机分钟数，默认关闭，账号共用，可取消。无新增权限或依赖，无后台轮询。

- Android 目录 gradlew.bat :app:assembleDebug :app:testDebugUnitTest --offline，隔离版追加 -PlumivanceIsolated=true。串行构建成功，63 JVM 测试无失败，两个包的四份界面资源和源码一致。APK 与 SHA-256 见 VERSION。原包应用 ID 未覆盖。调试连接仍需匹配的本机服务和 ADB reverse。
- MuMu 隔离访客手工建表、审批、强停重启、恢复 15 分钟与 1/2 进度。[首页](../hci5/h03/focus/focus-saved.png) · [日记](../hci5/h03/focus/focus-journal.png) · [重开](../hci5/h03/focus/focus-restored.png)。
- server 目录 npm run build，Jest --runInBand chat-empty-reply.spec.ts chat-truncated-reply.spec.ts，10 项通过。node tools/h03-focus-test.cjs 通过，依赖外置 playwright-core 与 CHROME_EXE。模拟模型和桥接验证草稿不自动发出、步骤解析、超时长反馈、快照回读和超长阻止。[模拟效果](../hci5/h03/focus/focus-simulation.png)。
- 未调用真实模型，未验证真实澄清质量、真机、性能基准和 iOS。支付关闭，公开发布 NO_GO_PUBLIC，门禁不升级。保留 H03.4，回退使用旧包与对应数据备份，避免清除数据。
