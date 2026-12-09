# Lumivance Hybrid UI 架构（已确认）

> 决策时间：2026-12-09（Asia/Shanghai）  
> 决策：**混合架构**（本地 Web 视觉层 + Kotlin 原生能力层）  
> 分支：`feature/hybrid-ui`（自 `experiment/ui32-visual-parity` 晋升）  
> Visual Parity 实验证明：Demo HTML 的 Orb / Electric Border / SVG / 玻璃导航可在 Android WebView 同源渲染。

## 1. 分层

| 层 | 职责 | 技术 |
|---|---|---|
| **Web UI** | 页面布局、品牌视觉、Lumi Orb、Electric Border、流体玻璃、页切换、生成式 UI、用户自定义界面（声明式） | 本地打包 HTML/CSS/JS/Canvas/SVG（后续可演进 React/TS）；`WebViewAssetLoader` |
| **Host Bridge** | 来源限制、消息白名单、Schema 校验、审计 | `WebMessageListener` only；**禁止**通用 `addJavascriptInterface` |
| **Native Core** | 身份/安全存储、麦克风 ASR/TTS、本地 DB、通知、网络、文件选择、权限、生物识别、高风险审批 | 现有 Kotlin 工程与 Compose 业务面板保留 |

## 2. 安全不变量

1. 主界面只加载 APK 内 assets（`https://appassets.androidplatform.net/assets/…`）。  
2. 外部网页 / AI 生成任意 JS **不得**进入具有原生权限的可信 WebView。  
3. Web **不得**直接读 token、API Key、任意文件、DB、Shell。  
4. 能力调用一律：`capabilityIntent` → Schema 校验 →（高风险）原生审批 UI → 原生执行。  
5. `paymentsEnabled=false` / `NO_GO_PUBLIC` 不变。

## 3. 消息白名单（v1）

| type | 方向 | 说明 |
|---|---|---|
| `ping` / `pong` | ↔ | 探活 |
| `ready` / `ack` | → / ← | Web 就绪 |
| `pageChanged` | → | 可观测导航（无密钥） |
| `themeChanged` | → | 主题同步请求（无密钥） |
| `requestHaptic` | → | 触觉（可拒绝） |
| `openComposeLegacy` | → | 打开保留的 Compose 壳（调试/过渡） |
| `queryProjection` | → | 只读投影（`resource=today` → 待办/日程摘要） |
| `capabilityIntent` | → | 声明式意图；**一律**进原生审批，批准后由 [CapabilityExecutor] 写入 |
| `voiceSession` | → | 语音会话 `action=start\|stop\|pause\|resume\|toggle\|query`；宿主推送 `voiceState` |
| `openIdentity` | → | 打开原生 `IdentityGateActivity`（不接演示码 / 真实认证） |
| `openGenerativeSandbox` | → | 打开**无 HostBridge** 的隔离 WebView 渲染声明式 plan |

拒绝一切未列出的 `type`（`type_not_allowed`）。宿主 → Web 事件：`projection` / `projectionDirty` / `capabilityResult` / `voiceState`。

### P2 允许的 capabilityId

`todo.create` / `todo.update` / `todo.delete` / `schedule.create` / `schedule.delete`

### P3 隔离不变量（生成式 UI）

1. `GenerativeSandboxActivity` **不**注册 `WebMessageListener` / `JavascriptInterface`。  
2. 仅加载 `assets/sandbox/`；外链导航拒绝。  
3. plan 组件白名单：`title` / `text` / `list` / `note`；禁止嵌套 `action` / `capabilityId`。  
4. Identity 门：**禁止**把原型固定验证码接入生产路径。

## 4. 阶段

| 阶段 | 内容 | 状态 |
|---|---|---|
| P0 | Visual Parity 实验 APK | DONE |
| P1 | 产品主入口切 Hybrid；HostBridge 契约+审计；Compose 保留为 Legacy | DONE |
| P2 | Web ↔ 待办/日程只读投影与受控写入（审批后） | DONE |
| **P3** | 语音 / Identity 原生接线；不可信生成式 UI 隔离 WebView | **本轮** |
| P4 | React/TS 工程化视觉包（仍本地打包） | 未开始 |

## 5. 明确不做（本轮）

- 不删除 U01 Compose 设计系统与业务 Activity  
- 不改服务端 / 数据库  
- 不引入可任意调用原生的通用 JS 桥  
- 不把演示登录/模拟数据当生产身份
