# P05 — Android 设计系统与应用壳

- 日期：2026-12-08（Asia/Shanghai）
- 上轮：P04 PARTIAL `5c9882c`
- 结论：**PARTIAL / 设备验证 BLOCKED**

## 产物

| 项 | 路径 |
|---|---|
| 设计系统 | `docs/design/DESIGN-SYSTEM.md` |
| Theme tokens | `android/.../ui/theme/*` |
| 五入口壳 | `android/.../ui/shell/AppShell.kt` |
| 空/错/离线/演示 | `android/.../ui/components/StateBlocks.kt` |
| 导航 ID 单测 | `android/.../NavDestinationTest.kt`（未在本机执行） |

## 实测

| 项 | 结果 |
|---|---|
| 源码落仓 | PASS |
| Compose UI 测试 / 安装 APK / 截图 | **BLOCKED**（`C:\Android\Sdk` 空，无 adb/gradlew） |
| 真机或模拟器启动 | **NOT RUN** |

## 验收门槛对照

| 门槛 | 结果 |
|---|---|
| 真机或模拟器实际启动 | BLOCKED |
| 导航可用、暂无功能有反馈 | 源码具备；运行证据缺 |
| UI 测试/截图与源码对齐 | BLOCKED |
| 可返回默认体验 | 源码有「恢复默认」 |

## 下一步

补齐 SDK 后优先：`gradlew assembleDebug` + 安装启动证据。同时继续 **P06** 服务端/数据库脚手架（Docker 缺失则 PARTIAL）。
