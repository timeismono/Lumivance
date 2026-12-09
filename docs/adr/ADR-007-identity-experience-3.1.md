# ADR-007 · Identity Experience 3.1 架构分期

- 状态：Proposed（I00；待确认后 Accepted）  
- 日期：2026-12-09（Asia/Shanghai）  
- 相关：ADR-001（Compose）· ADR-006（本地访客）· `docs/ui3/IDENTITY-BASELINE.md`

## 决策

1. **Identity 为 Living Light 增量子路线（I00–I04）**，不替换 U00–U09；导航与 U02 协调，隐私与 U06 合并验收。  
2. **实现形态：Kotlin + Jetpack Compose 原生**。禁止 Identity Preview / 任意 HTML 整页 WebView 套壳。Hybrid `openIdentity` 仅作入口钩子，I01 起进入 Compose 导航图。  
3. **复用 U01**：`LumivanceTheme` / Tokens / `MotionPolicy` / `LumiPersonalization` / 既有 `Lumi*` 组件；欢迎页可用品牌深海绿调，进入表单与身份中心后回归 UI3 tokens。禁止第二套冲突设计系统。  
4. **访客优先**：保留「暂不注册，直接体验」；云同步、生物解锁、迁移非访客门槛。  
5. **认证分期**：优先 **邮箱 OTP**（I02，依赖真实邮件基础设施就绪）；账号密码 / 手机号 / Passkey **仅在能力验证后**显示；未就绪则隐藏或「待接入」。  
6. **Token**：I02 起使用 **Android Keystore 支持的加密存储**；禁止把 sessionToken 长期明文写入普通 SharedPreferences；刷新轮换与吊销按威胁模型。  
7. **OTP 安全**：服务端随机、短时、单次、限速；响应不枚举账号；禁止明文日志；**禁止**原型固定码 `123456` 进入生产。  
8. **迁移**：guest→account 须显式确认范围、幂等、失败保留本地；不默认上传私密记忆。  
9. **发布**：保持 `paymentsEnabled=false` / `NO_GO_PUBLIC` 直至独立审批。

## 备选（未采纳）

| 方案 | 原因 |
|---|---|
| Preview HTML WebView 套壳 | 违背原生与安全边界；不可信脚本风险 |
| 强制注册 | 违背 ADR-006 与产品不变量 |
| I02 同时上手机号+Passkey+密码 | 基础设施未验证；扩大攻击面 |
| 继续用明文 `LocalGuestStore` 存 token | T1 不可接受 |

## 代价

- Compose 身份流 + Hybrid 主壳双入口需统一产品导航。  
- OTP/设备/迁移需新增服务端契约与持久化（当前身份为内存 Map）。  
- 视觉（极光/Orb/玻璃）需在 `MotionPolicy` 下降级，增加实现与测试面。

## 可逆

- I01 UI 可用 flag 关闭并回退 Hybrid Stub 门。  
- I02 可关闭 OTP 路由，客户端隐藏邮箱入口。  
- 不宜取消访客本地路径（ADR-006）。
