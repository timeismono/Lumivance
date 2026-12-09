# Lumivance · Identity Experience 3.1 — 后续开发计划

> 入库时间：2026-12-09 Asia/Shanghai  
> 状态：**QUEUED — 等待 U01 验收后从 I00 启动**  
> 依据：`D:\CloudMusic\桌面\Lumivance-Identity-3.1.zip` + `Identity-Preview.html` + `Identity-Development-Prompts.md`

---

## 1. 门禁（当前）

| 项 | 状态 |
|---|---|
| Living Light U00 | 已通过 |
| Living Light U01 设计系统 | **已交付，待你验收**（`7f8ed64` / 报告 `docs/ui3/UI3-U01-REPORT.md`） |
| Identity I00 | **未开始**（按你的指令：U01 未验收前不打断、不执行） |
| Identity I01–I04 | 排队中 |

**验收 U01 后回复「U01 通过，开始 I00」即可启动身份审计轮。**

---

## 2. 开发包已入库

| 资产 | 路径 |
|---|---|
| 完整包 | `docs/ui3/identity-3.1/pack/Lumivance-Identity-3.1/` |
| 预览 HTML | `docs/ui3/identity-3.1/Identity-Preview.html` |
| 开发规范 | `docs/ui3/identity-3.1/Identity-Development-Prompts.md` |
| 浏览器测试说明 | `.../BROWSER-TEST.md` |
| 实际截图 | `Preview-Board/Desktop/Mobile/welcome/intro/methods/code/identity/upgrade.png` 等 |

原型约束（已读）：离线演示；固定码 `123456` **禁止进入生产**；手机号/Passkey 演示为「待接入」；不发网络、不存输入。

---

## 3. 与 Living Light 主线关系

```
U00 ✓ → U01（待验收）→ U02 页面重构 …
                 ↘
                  I00 审计 → I01 欢迎/引导 → I02 真实认证
                           → I03 身份中心/迁移 → I04 精修门槛
```

- **不替换** U00–U09；Identity 为增量子路线。
- **复用** U01：`LumivanceTheme` / Tokens / `MotionPolicy` / 个性化；禁止第二套冲突设计系统。
- 导航与 U02 协调；隐私与 U06 合并验收；最终随 U08/U09 回归。
- 视觉真源仍含：`docs/ui3/Lumivance-Preview.html`（主产品 11 页）+ Identity 预览（身份 10 页）。

---

## 4. 原型 10 页 → 原生目标

| 预览 route | 名称 | 计划轮次 |
|---|---|---|
| welcome | 品牌欢迎（极光 + 生命球） | I01 |
| intro | 三步首次引导 | I01 |
| methods | 身份选择（邮箱优先；手机/Passkey 按能力） | I01 |
| email / code / recovery | 邮箱 OTP / 恢复 | I02（真实 API） |
| guest | 访客体验入口 | I01/I03 |
| upgrade | guest→account 迁移确认 | I03 |
| identity | 身份中心（Bento + 列表） | I03 |
| devices | 设备与会话（真实后端，无虚构设备） | I03 |

主 CTA：「开启我的生活」；同等可发现：「已有账户」「暂不注册，直接体验」。**禁止强制注册。**

---

## 5. I00–I04 执行摘要

| 轮次 | 内容 | 产出 | 停点 |
|---|---|---|---|
| **I00** | 仅审计：guest/token/Keystore/API/威胁模型；不改业务 | `IDENTITY-BASELINE.md` + ADR + 验收清单 | 等确认 |
| **I01** | Splash / Welcome / Onboarding / 方法选择；复用 Orb 契约；不开麦 | 截图 + 提交 | 等验收 |
| **I02** | 真实邮箱 OTP 等已验证能力；无演示码；限速/幂等/安全存储 | 安全测试 + 截图 | 等验收 |
| **I03** | 身份中心、设备、迁移；开关仅成功后更新 | 回归 + 提交 | 等验收 |
| **I04** | 视觉精修 + 安全门槛；保持 `paymentsEnabled=false` / `NO_GO_PUBLIC` | `IDENTITY-RELEASE-REPORT.md` | 停止 |

---

## 6. React Bits → 原生取舍（计划）

| 参考 | 场景 | 优先级 | 备注 |
|---|---|---|---|
| Soft Aurora | 欢迎页背景 | P0 | AGSL 13+ / 低端渐变降级 |
| Strands / Orb | 启动生命球 | P0 | 与 U03 Lumi Orb 共享引擎；启动页不 Listening |
| Glass Surface | 面板/次按钮 | P0 | Compose，非 WebView |
| Specular Button | 主 CTA | P0 | spring + 按下高光 |
| Fade / Split Text | 引导文案 | P0 | MotionPolicy |
| Code Slots | OTP | P0 | 单逻辑输入 + 六槽；I02 |
| Squish Switch / Jelly Radio | 生物解锁/同步/同意 | P0 | 受控，授权后更新 |
| Electric Border | 仅真实请求进行中 | P1 | 共享 Energy |
| Magic Bento | 身份中心 | P1 | |
| Silk / Gradual Blur 等 | 可选 | P2 | 许可与性能不过则砍 |

禁止：整页 WebView；把网页 JS 当 Android 核心依赖；未核 LICENSE 的 Pro 组件默认采购。

---

## 7. 安全与产品不变量

- 访客可直接体验；云同步 / 生物解锁 / 迁移需真实权限与显式确认。
- OTP：服务端随机、短时、单次、限速；禁止明文日志与账号枚举。
- 迁移失败不删原数据；不默认上传私密记忆。
- 启动页生命球 ≠ 语音会话；不开 `RECORD_AUDIO`。
- 保持计费关闭与公开 **NO_GO_PUBLIC**，直至独立发布审批。

---

## 8. 下一步（人工）

1. 验收 U01（Design Gallery / 主题 / APK）。  
2. 明确回复开始 Identity。  
3. 本代理仅执行 **I00 审计**，产出 `docs/ui3/IDENTITY-BASELINE.md` 后停止。
