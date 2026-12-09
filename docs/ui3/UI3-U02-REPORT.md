# Lumivance Living Light — U02 交付报告

> 基线：`0772b6e` · 状态：**CONDITIONAL_PASS（待视觉/功能验收；实机证据 BLOCKED）**  
> 约束：`paymentsEnabled=false` · `NO_GO_PUBLIC` · **完成后停止，不进入 U03**

## 1. 范围

高保真 App Shell + 五大主页面（Today / Life / Assistant / Memory / Me），复用 Preview 视觉真源与 Identity 3.1 基础设施。

## 2. 架构决策

- **继续 Hybrid**：`assets/living/` = Preview HTML + Android embed + `living-shell.js` 真实数据绑定。  
- **不**本轮上 React 重写（迁移成本/回归/安全风险见下）。  
- Identity 3.1 **封存复用**；BLOCKED / NOT_IMPLEMENTED / 发布阻塞原样保留。

### React 迁移评估（摘要）

| 项 | 结论 |
|----|------|
| 收益 | 组件化、TS 类型、与 React Bits 源码对齐 |
| 成本 | 需完整视觉回归；Canvas Orb/导航指示器重接 |
| 风险 | 引入构建链/可能 CDN；Bridge 边界误放宽 |
| U02 决策 | **暂缓**；先稳定 Preview 资产本地打包 |

## 3. 交付物

| 项 | 路径 |
|----|------|
| App Shell 说明 | `docs/ui3/UI3-APP-SHELL.md` |
| 组件注册表 | `docs/ui3/UI3-COMPONENT-REGISTRY.md` |
| 视觉对照 | `docs/ui3/UI3-U02-VISUAL-PARITY.md` |
| 性能 | `docs/ui3/UI3-U02-PERFORMANCE.md` |
| 回归 | `docs/ui3/UI3-U02-REGRESSION.md` |
| Living 资产 | `android/app/src/main/assets/living/` |
| 投影/Bridge | `ShellProjections.kt` · `HostBridge.kt` |
| APK | `docs/ui3/evidence/u02/Lumivance-u02-debug.apk` |
| SHA-256 | `B0973BDB900FD88E249C6C0C385851B34612164FE7306034AD94455E8E419393` |
| HTML 截图 | `docs/ui3/evidence/u02/html-shots/preview-full.png` |

## 4. 页面接线摘要

| 页 | 真实能力 | 诚实空/未实现 |
|----|----------|----------------|
| Today | 日期问候、LocalLifeStore 待办/日程、LocalSuggest | 无示例待办；语音仅预留 |
| Life | Module Registry 投影（availability） | 家庭共享/Studio 完整生成标 unavailable |
| Assistant | `assistantSend` → ChatApi（需服务端会话） | 无会话/失败不伪造 |
| Memory | 日记/相册元数据/长期记忆分区 | 插画不冒充照片 |
| Me | Identity Center 入口 + auth 投影 | 无第二套身份 |

## 5. 个性化契约（非 U06 编辑器）

复用 `LocalExperienceStore`：主题、高对比、reduceMotion、lowPower、navOrder/hidden（Me 保护）。  
禁止用户配置破坏身份/审批；禁止执行任意 JS。

## 6. U03 / U04 / U05 集成契约（预留，不实现）

### U03 — 高级视觉深化

- Orb Strands / 真玻璃模糊 / Specular 物理级：在 **不改 Bridge 边界** 下增强 `living` Canvas/CSS。  
- 输入：MotionPolicy + experience energy* prefs。

### U04 — 语音与多模态助手

- `voiceSession` 已存在；ASR/TTS 真接通。  
- 流式文本、附件、工具调用事件：扩展 HostBridge **白名单** + Schema，禁止通用 JS 接口。  
- Electric Border / energy class：**仅**真实 pending/执行态。

### U05 — Studio / 模块生成

- Module Registry 字段已定义（moduleId/title/availability/…）。  
- 生成结果进隔离 Sandbox 或声明式 UI Schema；**不得**获 Identity Bridge。

## 7. 回滚

1. `git revert` U02 提交或回退 `0772b6e`  
2. 将 `HostBridge.ENTRY_URL` 指回 `visualparity/index.html`  
3. 保留 Identity 与 Local*Store 数据

## 8. 已知缺陷 / 阻塞

| 项 | 状态 |
|----|------|
| 实机五页截图/录屏/冷启动对比 | **BLOCKED**（模拟器离线） |
| I04 自动化本会话未强制复跑 | 脚本仍在；验收前需复跑 |
| 公网邮件 | **NO_GO_PUBLIC** |
| I04 BLOCKED 项 | 原样保留 |
| Chat 响应字段因服务端形态可能需微调 | 已兜底 toString；真机联调 |

## 9. 停止点

**U02 完成，停止。** 未经验收不得进入 U03—U09。不公开发布、不采购服务。
