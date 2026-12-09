# Lumivance · Identity Experience 3.1 — 开发计划

> 更新：2026-12-09 Asia/Shanghai  
> 状态：**I01 已交付 · 等待视觉/功能验收**  
> 基线：`docs/ui3/IDENTITY-BASELINE.md` · 报告：`docs/ui3/IDENTITY-I01-REPORT.md`

---

## 1. 门禁

| 项 | 状态 |
|---|---|
| Living Light U00 | 已通过 |
| Living Light U01 设计系统 | 已交付（`docs/ui3/UI3-U01-REPORT.md`） |
| Identity I00 | **DONE** |
| Identity I01 | **DONE（待验收）** |
| Identity I02–I04 | 排队 |

**下一步：** 验收 I01 后回复「I01 通过，开始 I02」。

---

## 2. 开发包

| 资产 | 路径 |
|---|---|
| 完整包 | `docs/ui3/identity-3.1/pack/Lumivance-Identity-3.1/` |
| 预览 HTML | `docs/ui3/identity-3.1/Identity-Preview.html` |
| 开发规范 | `docs/ui3/identity-3.1/Identity-Development-Prompts.md` |
| 浏览器测试 | `.../BROWSER-TEST.md` |
| 截图 | `Preview-*.png` |

原型约束：离线演示；固定码 `123456` **禁止进入生产**；手机号/Passkey 演示「待接入」。

---

## 3. 与 Living Light / Hybrid 关系

```
U00 ✓ → U01 ✓（已交付）→ U02+ 主线页面 …
                 ↘
                  I00 ✓ → I01 Welcome/Intro/Methods → I02 真实 OTP
                           → I03 身份中心/迁移 → I04 精修门槛
```

- Identity = 增量子路线；**Compose 原生**，禁止 Preview WebView 套壳。  
- 复用 U01 Design System / MotionPolicy / 个性化。  
- Hybrid `openIdentity`：I01 起改为 Compose Identity 入口。  
- 视觉真源：主产品 Preview + Identity Preview（布局参考，非套壳）。

---

## 4. 原型页 → 轮次

| route | 名称 | 轮次 |
|---|---|---|
| welcome | 品牌欢迎（极光 + 生命球） | I01 |
| intro | 三步引导 | I01 |
| methods | 身份选择 | I01 |
| email / code / recovery | 邮箱 OTP / 恢复 | I02 |
| guest | 访客入口 | I01/I03 |
| upgrade | guest→account | I03 |
| identity | 身份中心 | I03 |
| devices | 设备与会话（真实后端） | I03 |

主 CTA：「开启我的生活」；同等可发现：「已有账户」「暂不注册，直接体验」。

---

## 5. 执行摘要

| 轮次 | 内容 | 产出 | 停点 |
|---|---|---|---|
| **I00** | 审计；不改业务 | `IDENTITY-BASELINE.md` + ADR-007 | **等确认** |
| **I01** | Splash / Welcome / Onboarding / Methods；不开麦 | 截图 + 提交 | 等验收 |
| **I02** | 真实邮箱 OTP；加密 TokenStore；无演示码 | 安全测试 + 截图 | 等验收 |
| **I03** | 身份中心、设备、迁移 | 回归 + 提交 | 等验收 |
| **I04** | 精修 + 安全门槛；保持 NO_GO / 支付关闭 | `IDENTITY-RELEASE-REPORT.md` | 停止 |

---

## 6. 安全与产品不变量

- 访客可直接体验；云同步 / 生物 / 迁移需真实权限与显式确认。  
- OTP：服务端随机、短时、单次、限速；禁止明文日志与账号枚举。  
- 迁移失败不删原数据；不默认上传私密记忆。  
- 启动页生命球 ≠ 语音会话；不开 `RECORD_AUDIO`。  
- `paymentsEnabled=false` / `NO_GO_PUBLIC` 直至独立审批。
