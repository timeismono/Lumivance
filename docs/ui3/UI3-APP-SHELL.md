# UI3 · App Shell（U02）

> 基线：`0772b6e` · 入口：`HybridActivity` → `assets/living/index.html`

## 架构

延续 Identity 3.1 验证的 **可信本地 Web 视觉 + Android 原生业务**：

| 层 | 职责 |
|----|------|
| Web (`living/`) | Living Light 页面、Gooey/玻璃底栏、Orb、主题、动画、声明式渲染 |
| HostBridge | 白名单消息、Schema、投影、审批意图、助手发送（令牌不回传） |
| Native | 身份/会话/锁、Local*Store、网络、权限、审批 UI |

**不**为 React 贸然重写已验收 Preview CSS/Canvas；React+TS 工程化列为后续迁移评估（见 U02 REPORT）。

## 五大导航

固定：`today` / `life` / `assistant` / `memory` / `profile(Me)`。

- 流体选中指示器：Preview `.nav` + `.navindicator`
- 单 WebView 内 `goTo` 切换，不重建 WebView
- 滚动位置：`living-shell.js` `scrollMap`
- 返回键：Web 历史 / Activity `OnBackPressed`
- 减少动效：`LocalExperienceStore.reduceMotion` → `body.u02-reduce` + Preview motion 开关

## 全局能力

| 能力 | 实现 |
|------|------|
| Toast | `#u02toast` |
| Bottom Sheet / Dialog | 原生审批 Activity；Web Sheet 预留 |
| 加载/错误/空状态 | 各页 emptyState + assistant 诚实失败 |
| 主题 | Preview theme + `themeChanged` / experience 投影 |
| 系统栏 | `WindowCompat` + insets padding + CSS safe-area |
| 键盘 | Prompt textarea 自适应高度 |

## Bridge 扩展（U02）

新增：`authSnapshot` / `clearUiCache` / `setExperienceFlag` / `assistantSend`  
投影：`today` `life` `memory` `me` `experience`  
能力：`diary.create`

## Identity 集成

Me → `openIdentity` 打开 Identity Experience 3.1；遵循 `IdentitySessionState` + `LocalLockStore`（Hybrid `onResume` 锁门闩）。禁止第二套登录态。
