# Identity Experience 3.1 — 性能与无障碍（I04）

> **禁止编造 FPS/内存/耗电。** 下列数据来自实机测量或明确标注为未测。

## 环境

| 项 | 值 |
|----|----|
| 设备 | V2344A（adb `127.0.0.1:16384`，MuMu/模拟器通道） |
| 系统 | Android 12 |
| 应用 | `com.lumivance.app` `1.0.0-candidate` versionCode 32 |
| minSdk / targetSdk | 26 / 35 |
| 构建 | debug APK I04 |
| 测量日 | 2026-12-09 |

## 冷启动

方法：`am force-stop` → `am start` IdentityExperienceActivity（`route=welcome&forceShow`）→ 壁钟至 `screencap` 成功。  
原始记录：`docs/ui3/evidence/i04/perf-cold-start.txt` / `.json`

说明：壁钟含 adb IPC，**不是**精确 TTID；用于相对回归，不作营销数字。

三次壁钟采样（含 adb IPC，见 `perf-cold-start.txt`）：

| 样本 | 壁钟 ms |
|------|---------|
| 1 | 3027 |
| 2 | 4004 |
| 3 | 1761 |
| **中位** | **3027** |

早期 `am start -W` 曾出现 ~73s timeout（模拟器/首屏），不作为正式指标；以壁钟中位数作相对回归参考。

## WebView / 动画

| 检查 | 结果 |
|------|------|
| SOFTWARE layer | Identity WebView 启用（首屏可靠性优先） |
| 后台动画 | 页面不可见时 `cancelAnimationFrame`（orb） |
| 销毁释放 | `onDestroy` stopLoading + destroy WebView |
| Canvas Orb | welcome 保留；未为性能擅自删除品牌效果 |
| 帧率 | **未用系统 GFX 采样到稳定 FPS 数字 → 不报告伪 FPS** |

## 无障碍 / 适配

| 项 | 状态 |
|----|------|
| 系统返回 | Identity 内路由回退 JS |
| 键盘 | OTP inputmode=numeric |
| `reduce=1` query | 支持减弱动效入口 |
| `large=1` / theme | 支持 |
| TalkBack | Web 焦点依赖系统；**未做完整 TalkBack 脚本化断言 → 不宣称 PASS** |
| 深色 | `theme=dark` 入口保留 |
| 横竖屏 | 未强制 lock；模拟器未测旋转矩阵 → 不编造 |

## 结论

- 功能路径可在 API 26+ 调试包运行。  
- 模拟器冷启动偏慢，属环境+SOFTWARE layer 权衡，**未删除** Orb/Aurora/Glass。  
- 正式性能基线应在物理机 + `dumpsys gfxinfo` 复测后再写入发布材料。
