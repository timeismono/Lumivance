# Lumivance · Identity Experience 3.1 — I00 基线

> 审计时间：2026-12-09（Asia/Shanghai）  
> 分支：`feature/hybrid-ui` @ `964a9e4`（本轮**仅文档**，不改业务代码）  
> 依据：Identity 3.1 开发包 + `AGENTS.md` + `UI3-BASELINE.md` + Android/Server 实码  
> 结论：**I00 PASS（审计完成）** — 停下等待确认后再开 I01

---

## 1. 门禁与范围

| 项 | 状态 |
|---|---|
| U00 | PASS |
| U01 设计系统 | **已交付**（`docs/ui3/UI3-U01-REPORT.md`）；本轮按用户投喂 Identity 规范启动 **I00** |
| Hybrid P0–P3 | 已完成（视觉层混合）；Identity **正式体验仍走 Compose 原生**，禁止 Preview WebView 套壳 |
| I00 | **本轮完成（审计 only）** |
| I01–I04 | 未开始 |

**不变量（全程）：** 访客可直接体验 · 禁止强制注册 · `paymentsEnabled=false` · `NO_GO_PUBLIC` · 原型码 `123456` 禁止进入生产路径 · 启动页生命球不开麦。

---

## 2. 原型真源（已读）

| 资产 | 路径 |
|---|---|
| 规范 | `docs/ui3/identity-3.1/Identity-Development-Prompts.md` |
| 交互原型 | `docs/ui3/identity-3.1/Identity-Preview.html` |
| 浏览器测试 | `.../pack/Lumivance-Identity-3.1/BROWSER-TEST.md` |
| 实截图 | `Preview-welcome/intro/methods/code/identity/upgrade` + Board/Desktop/Mobile |

原型 10 路由：`welcome` · `intro` · `methods` · `email` · `code` · `recovery` · `guest` · `upgrade` · `identity` · `devices`  
浏览器验证：10 页切换、协议拦截、演示码正误、主题/减动效/大字号通过；**未测**真实认证/邮件/SMS/Passkey/迁移/TalkBack。

---

## 3. 现网身份能力清单（Wired / Stub / Missing）

### 3.1 Server（`server/src/identity/`）

| API | 状态 | 说明 |
|---|---|---|
| `POST /v1/identity/guest` | **Wired（内存）** | `createGuestIdentity()`：UUID user/space；`randomBytes(24)` token；SHA-256 存 hash；7 天过期；`kind:'guest'` |
| `GET /v1/identity/me` | **Wired** | Bearer → session |
| `POST /v1/identity/logout` | **Wired** | 标 `revokedAt` |
| `GET /v1/identity/spaces/:spaceId/probe` | **Wired（测试）** | 跨 space `FORBIDDEN` |
| Email OTP / register / refresh / devices / upgrade | **Missing** | 无路由 |
| DB 持久化 | **Stub** | `drizzle/0001_identity.sql` 有草案；运行时仍为进程内 `Map`，重启丢失 |
| `kind:'registered'` | **Stub 类型** | Map 预留，无创建路径 |

### 3.2 Android

| 能力 | 路径 | 状态 |
|---|---|---|
| `LocalGuestStore` | `data/LocalGuestStore.kt` · prefs `lumivance.guest` | **Stub 未接线**（明文 token 设计；全工程无调用） |
| Keystore / EncryptedSharedPreferences / DataStore | — | **Missing** |
| OTP / Passkey / BiometricPrompt | — | **Missing** |
| ChatApi / UiSchemaApi Bearer | `data/*.kt` | **类存在，主 UI 未实例化** |
| Design System | `LumivanceTheme` / Tokens / `MotionPolicy` / `LumiPersonalization` / `LumiComponents` | **Wired（I01 复用）** |
| Hybrid `IdentityGateActivity` | `hybrid/IdentityGateActivity.kt` | **Stub 门**：文案隔离演示码；不建会话；**未**用 Compose Theme |
| `123456` in `android/` | — | **未检出** |

### 3.3 发布与计费

| 检查 | 结果 |
|---|---|
| `GET /v1/billing/policy` | `paymentsEnabled=false` |
| `POST /v1/billing/checkout` | 硬拒绝 |
| `GET /v1/release/status` | `publicLaunch=NO_GO_PUBLIC` |
| Manifest `allowBackup` | `false` |
| `usesCleartextTraffic` | `false`（调试 URL 仅常量） |

### 3.4 同步 / 迁移 / 清除

| 项 | 状态 |
|---|---|
| 策略 `syncDefault: false` | Wired 声明 |
| 实际上传管道 | Missing |
| guest→account 迁移 API | Missing |
| Privacy wipe | **缺口**：清除列表不含 `lumivance.guest` |

---

## 4. 路由图（目标 · Compose 原生）

```
冷启动 Splash（系统 / 无多余等待）
        │
        ▼
   Welcome（极光 + 生命球）
   CTA: 开启我的生活
   次: 已有账户 · 暂不注册，直接体验
        │
        ├─ 直接体验 ──► ensureLocalGuest() ──► 主壳（Hybrid/Compose）
        │
        ├─ 开启我的生活 ──► Intro（3 步可跳过）──► Methods
        │                                              │
        │                         ┌── 邮箱（I02 真实）── email → code → …
        │                         ├── Passkey（能力未验证则隐藏/待接入）
        │                         ├── 手机号（同上）
        │                         └── 暂不注册，直接体验 → guest
        │
        └─ 已有账户 ──► email / recovery（I02）

已登录 / 访客设置：
  identity（Bento + 列表）· devices（真实会话）· upgrade（guest→account，I03）
```

**与 Hybrid：** `openIdentity` 钩子在 I01 起改为启动 **Compose Identity 导航图**；废弃/替换手写 View 门为 Theme 化入口。Preview HTML **永不**作为生产 WebView。

---

## 5. API / 状态映射

### 5.1 已存在（可继续用）

| 客户端意图 | API | 成功态 | 失败态 |
|---|---|---|---|
| 创建访客会话 | `POST /v1/identity/guest` | `kind=guest` + token + spaceId | 5xx / 离线 → 纯本地 guest（无云） |
| 读我 | `GET /v1/identity/me` | user/space | 401 |
| 退出会话 | `POST /v1/identity/logout` | ok | 401 |

### 5.2 规划中（I02/I03 **待评审后新增**，本轮不实现）

| 意图 | 建议契约（草案，非已部署） | 轮次 |
|---|---|---|
| 请求邮箱 OTP | `POST /v1/identity/otp/request`（不泄露账号是否存在） | I02 |
| 校验 OTP | `POST /v1/identity/otp/verify` | I02 |
| 刷新 / 吊销 | refresh 轮换 + logout | I02 |
| 设备列表 / 吊销 | `GET/DELETE /v1/identity/devices…` | I03 |
| 访客升级 | `POST /v1/identity/upgrade`（幂等、确认范围、冲突） | I03 |

> **规则：** 未部署的 endpoint 不得在客户端假装可用；邮件/SMS/Passkey 未配置则 UI 隐藏或标「待接入」。

---

## 6. Guest 功能边界（建议策略）

| 范围 | 访客（无账户） | 注册账户 |
|---|---|---|
| 本地待办 / 日程 / 记忆（本机） | ✅ | ✅ |
| Hybrid 投影与审批写入 | ✅（本机） | ✅ |
| 云同步 / 跨设备 | ❌ 默认关；需显式授权 | 可选授权 |
| Agent / Studio / Chat 需 Bearer 的云能力 | 仅在已持有效 guest token 且服务可达时 | 同左 + 账户能力 |
| 生物解锁 | 仅本地保护可选；非门槛 | 同左 |
| 数据迁移上云 | N/A | upgrade 确认后 |

额度：I01 不引入虚假配额 UI；云额度以服务端策略为准（当前无计费）。

---

## 7. Guest → Account 事务设计（I03 前置）

1. **确认**：列出将迁移的本地数据集；默认可不选私密记忆。  
2. **归属校验**：目标账户必须通过 OTP/会话证明。  
3. **幂等键**：`upgradeId`（客户端生成 UUID）服务端去重。  
4. **冲突**：目标已有同名实体 → 用户选择合并/保留两边/取消；**禁止静默覆盖**。  
5. **失败**：不删除本地原数据；可重试；部分失败可恢复。  
6. **跨用户**：服务端拒绝 space 越权写入（沿用 probe 隔离模型）。

---

## 8. 威胁模型（摘要）

| ID | 威胁 | 等级 | 缓解（计划轮次） |
|---|---|---|---|
| T1 | Token 明文 SharedPreferences | 高（接线后） | I02：Keystore 封装加密存储；废弃明文 `LocalGuestStore` 写 token |
| T2 | 身份仅内存，重启失效、难审计设备 | 高 | I02/I03：持久化会话 + devices API |
| T3 | 无 refresh / 多端吊销 | 中 | I02–I03 |
| T4 | OTP 枚举 / 爆破 / 重放 | 高（若草率上线） | I02：统一响应、限速、短时单次、不落明文日志 |
| T5 | 原型码污染生产 | — | 门禁：CI/人工扫 `123456`；当前 Android/Server **无** |
| T6 | Wipe 漏 guest prefs | 中 | I03 与 U06 对齐 |
| T7 | Hybrid 门与 Design System 分叉 | 低–中 | I01 替换为 Compose |
| T8 | 误判「已完成认证」 | 中 | 能力矩阵驱动 UI；未接线标不可用 |

---

## 9. 视觉组件取舍（React Bits → 原生）

| 参考 | 场景 | 优先级 | 原生策略 |
|---|---|---|---|
| Soft Aurora | Welcome 背景 | P0 | AGSL 13+ / 低端多层渐变；受 `MotionPolicy` |
| Strands / Orb | 启动生命球 | P0 | 与 U03 Orb 共享引擎；**非 Listening**；不开麦 |
| Glass Surface | 面板 / 次按钮 | P0 | 复用/扩展 `LumiGlassSurface` |
| Specular Button | 主 CTA | P0 | spring + 按下高光；无 hover 依赖 |
| Fade / Split Text | 引导文案 | P0 | `MotionPolicy.revealMs` |
| Code Slots | OTP | P0 | I02：单逻辑输入 + 六槽；粘贴/Autofill |
| Squish Switch / Jelly Radio | 同意/生物/同步 | P0 | 受控；成功后才更新 |
| Electric Border | 请求进行中 | P1 | 仅真实 in-flight |
| Magic Bento | 身份中心 | P1 | I03 |
| Silk / Iridescence 等 | 可选 | P2 | 许可/性能不过则砍 |

禁止：整页 WebView；未核 LICENSE 的 Pro 默认采购；网页 JS 作 Android 核心依赖。

---

## 10. 回滚方案

| 阶段 | 回滚 |
|---|---|
| I00 | 仅文档；删除/还原本基线与 ADR 即可 |
| I01 | Feature flag / 保留现 Hybrid 入口；Compose Identity Activity `exported` 可控 |
| I02 | 关闭 OTP 路由；客户端隐藏邮箱入口；会话回退 guest 本地 |
| I03 | 禁用 upgrade API；本地数据保留 |
| 全局 | 保持 `NO_GO_PUBLIC`；不开启支付 |

---

## 11. ADR

- 既有：**[ADR-006](../adr/ADR-006-local-guest-and-auth.md)** — 本地访客 + 可选注册（Accepted）  
- 新增：**[ADR-007](../adr/ADR-007-identity-experience-3.1.md)** — Identity 3.1 分期、邮箱 OTP 优先、Compose 原生、TokenStore

---

## 12. I00 验收清单

- [x] 完整阅读 Identity 3.1 包（规范 / HTML / BROWSER-TEST / 分页面截图）  
- [x] 审计 Android guest/token/Keystore/Hybrid 门  
- [x] 审计 Server identity 真实路由（不虚构已部署 endpoint）  
- [x] 确认 `123456` 不在 `android/`、`server/src` 生产路径  
- [x] 确认 `paymentsEnabled=false` / `NO_GO_PUBLIC`  
- [x] 路由图 + API/状态映射 + 威胁模型 + 视觉取舍 + 回滚  
- [x] ADR-007  
- [x] **未改业务代码**  
- [ ] **人工确认本基线 → 授权 I01**

---

## 13. 停点

**I00 完成。请确认本基线与 ADR-007 后，回复「I00 通过，开始 I01」再实施品牌 Welcome / Intro / Methods（Compose）。**
