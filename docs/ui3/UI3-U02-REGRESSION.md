# UI3 · U02 回归矩阵

> 状态：PASS / FAIL / BLOCKED / NOT_IMPLEMENTED  
> Identity BLOCKED 项 **不得** 自动改 PASS。

## App Shell / 五页

| ID | 用例 | 状态 |
|----|------|------|
| S1 | 五大导航存在且单 WebView | PASS（源码） |
| S2 | 真实投影替换示例待办 | PASS（源码 living-shell） |
| S3 | Life 模块 availability 诚实标注 | PASS（ShellProjections） |
| S4 | Assistant 不伪造回答 | PASS（assistantSend 失败诚实） |
| S5 | Memory 分区不混数据 | PASS（投影 policy） |
| S6 | Me 打开 Identity 3.1 | PASS（openIdentity） |
| S7 | 实机五页导航截图 | **BLOCKED**（设备离线） |
| S8 | 深色/大字/减少动效实机 | **BLOCKED** |
| S9 | 返回键 / 滚动恢复实机 | **BLOCKED** |

## Identity（I04 复跑）

| ID | 状态 |
|----|------|
| I04 自动化回归脚本 | **BLOCKED/待跑**（本会话优先交付壳；设备与邮件服务环境未保证） |
| C2 冷启动本机锁 | 保持 **BLOCKED** |
| C3 Keystore | 保持 **BLOCKED** |
| D5 Bridge 仪器 | 保持 **BLOCKED** |
| B4 云同步 | 保持 **NOT_IMPLEMENTED** |
| 公网邮件 | 保持发布阻塞 |

运行：`node tools/i04_regression_identity.mjs http://127.0.0.1:3000`

## 安全

| ID | 用例 | 状态 |
|----|------|------|
| X1 | Web 无 token | PASS（投影/authSnapshot） |
| X2 | Bridge 白名单扩展已 Schema | PASS |
| X3 | 不可信页面无身份 Bridge | PASS（隔离不变） |
| X4 | 本地锁仍约束 Hybrid | PASS（onResume） |
