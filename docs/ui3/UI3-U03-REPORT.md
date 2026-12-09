# Lumivance — U03 Lumi Visual Engine 1.0

> 基线：`6cace2b` · 状态：**CONDITIONAL_PASS（MuMu WebGL2 实测；真机/U04 语音未进）**  
> 约束：`paymentsEnabled=false` · `NO_GO_PUBLIC` · **停止，不进入 U04**

## 1. 交付摘要

本地化 **Strands（生命球）** 与 **Electric Border（能量边框）** WebGL2 引擎，建立 `LumiState`、质量分级、六预设、Visual Lab，并接入 Today / Assistant / Me，不重写 App Shell。

## 2. 架构

| 模块 | 路径 |
|------|------|
| Strands / Electric 核心 | `assets/living/lumi-engine/*-core.js`（源自用户提供 React Bits 源码） |
| Orb / Energy 宿主 | `lumi-orb.js` · `lumi-energy.js` |
| 状态总线 | `lumi-state.js`（非权威；可 SIMULATION） |
| 预设 / 引擎 | `lumi-presets.js` · `lumi-engine.js` · `lumi-bundle.js` |
| 表面 | `lumi-surface.css`（Aurora + Glass） |
| 注入 | `HybridActivity.injectOverlay`（CSS + bundle + living-shell） |
| Lab | `living-shell` 页面 `visualLab`（Me 入口） |

### 质量分级

Ultra / High / Balanced → WebGL2；Eco / Static → 既有 Canvas / 静态。上下文丢失与 `WEBGL_lose_context` 释放已处理。

### LumiState

`IDLE…OFFLINE` + `audioLevel 0..1` + 会话/任务字段；业务边框仅在非 preview 的真实任务态点亮；Lab 强制 `PREVIEW / SIMULATION`。

## 3. 页面集成

- **Today / Assistant**：升级 orb 挂载 + Aurora/Glass 密度控制  
- **Life**：仅 `data-lumi-energy` / 真实任务时能量边框  
- **Memory**：不加持续光效  
- **Me**：Visual Lab 入口  
- **Identity**：未改认证流；仅共享资产包，不放宽 Bridge  

## 4. MuMu 证据

设备：`127.0.0.1:16384` · WebView 110 · Lab 显示 `WebGL2=yes · quality=Balanced`

| 证据 | 路径 |
|------|------|
| Today / Assistant / Lab / 主题 | `docs/ui3/evidence/u03/android/` |
| 连续操作录屏 | `docs/ui3/evidence/u03/u03-lab.mp4` |
| 冷启动 | `perf-cold-summary.txt`（中位数 **1178ms**；U02.1 参考 1720ms；**模拟器≠真机**） |
| APK | `Lumivance-u03-debug.apk` |
| SHA-256 | 见 `APK-SHA256.txt` |
| 审计 | `UI3-U03-AUDIT.md` |

## 5. 安全

- 视觉资源本地打包；无远程脚本  
- 不放宽 HostBridge 白名单；无新权限；Lab 不开麦、不发真实 AI  
- 视觉层不持有令牌；禁止用户任意 Shader 注入  

## 6. 已知限制

- Soft Aurora / Glass 为高保真 CSS 对齐，非完整 React Bits SoftAurora/GlassSurface 着色器移植  
- 部分 React Bits 组件（Silk 等）本轮不整页引入  
- 音频响应用接口已接 `audioLevel`；真实麦克风留 U04  
- 模拟器性能不可外推真机  

## 7. 停止点

**U03 有条件通过后停止，不启动 U04。**
