# Identity Experience 3.1 · I01 报告

> 时间：2026-12-09（Asia/Shanghai）  
> 基线：`3f5fa75`（I00）  
> 技术路线：**可信本地 Web 视觉资产**（自 Preview HTML 剥离演示认证）+ **白名单 Bridge** + **Keystore 加密访客会话**；安全认证体系仍原生，**无** Preview WebView 套壳演示 OTP  
> `paymentsEnabled=false` / `NO_GO_PUBLIC`：**未改**

---

## 1. 完成范围

| 页面 | 实现 |
|---|---|
| Splash | `Theme.Lumivance.Splash` + `installSplashScreen`；深海绿底 + 品牌 mark；不故意拉长等待 |
| Welcome | 极光 + Strands 生命球 Canvas + 主/次 CTA + 访客链接 + 协议入口 |
| Intro | 三步引导、进度条、跳过/返回/继续（完成态见 OnboardingStore） |
| Methods | 邮箱/Passkey/手机均标「待接入」；访客 CTA；**无**演示 OTP |
| Guest | 真实文案说明内存会话限制；`guestEnter` → 原生 API |

**未做（按约束）：** I02 邮箱 OTP、伪造登录成功、`123456`、强制注册、无关权限、收费服务。

---

## 2. 架构与安全

| 项 | 说明 |
|---|---|
| 入口 | `IdentityExperienceActivity`（LAUNCHER）→ 完成后 `HybridActivity` |
| 视觉 | `assets/identity/index.html`（由 Preview 构建脚本生成，去演示码） |
| Bridge | `LumivanceIdentityHost`：仅 `ping/ready/pageChanged/guestEnter/openLegal` |
| 令牌 | **不**回传 Web；`SecureGuestSessionStore` = EncryptedSharedPreferences + MasterKey |
| API | `POST /v1/identity/guest` · `GET /me` · `POST /logout`；不可达时 `local_offline` 访客（明文声明无云恢复） |
| 明文 prefs | `LocalGuestStore` 标 `@Deprecated`，禁止存 token |
| 清理 | `onboardingCompleted` 持久化；debug `--ez resetOnboarding true` |

---

## 3. 证据（`docs/ui3/evidence/identity-i01/`）

| 文件 | 内容 |
|---|---|
| `ref-welcome/intro/methods.png` | HTML 原型截图（开发包） |
| `android-welcome/intro/methods/guest.png` | MuMu 实机 Android 截图 |
| `compare-*.png` | 同主题并排对比（左 HTML / 右 Android） |
| `motion-welcome.mp4` | Welcome 动效录屏（约 8s） |
| `android-after-guest.png` | `guestEnter` 成功后进入 Hybrid 主壳 |
| `assemble2.log` | Gradle 构建日志 |
| `Lumivance-identity-i01-debug.apk` + `APK-SHA256.txt` | 安装包与完整 SHA-256 |

访客接线实锤（MuMu log）：`guestEnter` → `source=server` → `HybridActivity` resumed。

验证命令：

```text
adb shell am start -n com.lumivance.app/.identity.IdentityExperienceActivity --ez forceShow true --ez resetOnboarding true --es route welcome --es apiBase http://10.0.2.2:3000
```

---

## 4. 视觉差异说明（相对 Preview）

| 项 | 状态 | 说明 |
|---|---|---|
| 极光 / 生命球 / 玻璃按钮 / 版式 | **高度接近** | 同源 CSS/Canvas；全屏 bleed 覆盖 desk 侧栏 |
| Welcome 顶栏字标 | **部分** | WebView 上部分 `background-clip:text` 渐变字偶发弱化；正文与 CTA 清晰 |
| 桌面侧栏 / DESIGN CONTROLS | **有意移除** | Android 产品全屏；主题/减动效走系统与后续 U01 个性化 |
| 邮箱 OTP / identity 中心页 | **未进本轮** | Methods 标「待接入」；无演示码路径 |
| 冷启动首帧 | **已知** | MuMu 上 WebView 首绘偶发需 ≥8s；证据截图均在稳定后采集 |

---

## 5. 访客会话安全说明

1. 服务端 guest **进程内存**，重启后既有 token 可能 401 — **不是**永久账户/跨设备。  
2. Android 使用加密存储；Web 层拿不到 token。  
3. API 失败时写入 `source=local_offline` 本地访客，仅本机，无云声明。  
4. Cleartext 仅允许 debug 域 `10.0.2.2` / localhost（`network_security_config.xml`）。

---

## 6. Git / 回滚

- 本轮提交见仓库 `feature/hybrid-ui`（I01 commit message）。  
- **回滚：** 还原 `IdentityExperienceActivity` LAUNCHER、恢复 Hybrid 为入口；删除 `assets/identity/`；保留 I00 文档不受影响。

---

## 7. 已知缺陷与 I02 前置

| 缺陷 / 依赖 | 轮次 |
|---|---|
| 渐变字标在部分 WebView 弱化 | I01 后续微调 / I04 |
| 服务端身份需持久化 DB | I02 |
| 邮箱 OTP 全栈 + 限速 + 不枚举 | I02 |
| 设备会话 API | I03 |
| 单元测试环境 GradleWorker 偶发 CNF | 工程环境 |

---

## 8. 停点

**I01 完成，等待视觉与功能验收。不得自行进入 I02 / U02。**  
请回复「I01 通过」或列出需返工的视觉项。
