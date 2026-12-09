# UI Hybrid P3 · 语音 / Identity / 生成式沙箱

> 时间：2026-12-09（Asia/Shanghai）  
> 分支：`feature/hybrid-ui`  
> Bridge：`v3`  
> `paymentsEnabled=false` / `NO_GO_PUBLIC`：未改

## 完成

| 能力 | 实现 |
|---|---|
| `voiceSession` | 原生 `VoiceSessionController` 状态机 stub（idle/listening/thinking/speaking/paused）；推送 `voiceState`；麦克风权限由 Activity 申请；**未接真实 ASR/TTS** |
| `openIdentity` | 原生 `IdentityGateActivity`；访客门 + 明确「演示码已隔离」；**不接** Identity-Preview 固定验证码 / 真实认证 |
| `openGenerativeSandbox` | `GenerativeSandboxActivity`：独立 WebView，**无** HostBridge / WebMessageListener / JavascriptInterface；仅 `assets/sandbox/`；plan 白名单 `title\|text\|list\|note` |
| Web 叠加 | `hybrid-overlay.js`：Voice toggle / Profile 身份入口 / Studio 沙箱预览 |

## 验证（MuMu `127.0.0.1:16384`）

```text
adb shell am start -n com.lumivance.app/.hybrid.HybridActivity --es open identity
adb shell am start -n com.lumivance.app/.hybrid.HybridActivity --es open sandbox
adb shell am start -n com.lumivance.app/.hybrid.HybridActivity --es open voice
```

证据目录：`docs/ui3/evidence/hybrid-p3/`

| 文件 | 说明 |
|---|---|
| `01-identity-gate.png` | 原生身份门：访客 / 未启用真实认证 / 演示码隔离 |
| `02-sandbox.png` | 隔离沙箱渲染 demo plan；横幅声明无 HostBridge |
| `03-voice.png` | Voice 页显示原生 stub 字幕「原生会话：…（stub，未接 TTS）」 |
| `APK-SHA256.txt` | 本轮 debug APK 摘要 |

## 明确未做

- 真实 ASR / TTS / 云端语音会话  
- Identity I00–I04（仍按 `IDENTITY-ROADMAP.md`）  
- P4 React/TS 视觉工程化  

## 下一阶段（P4，未开始）

React/TS 工程化视觉包（仍本地打包进 APK）。
