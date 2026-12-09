# Identity Experience 3.1 — I04 交付报告

> 基线：`581b4f6` · 状态：**待你验收（CONDITIONAL_PASS）**  
> 约束：`paymentsEnabled=false` · `NO_GO_PUBLIC` · **完成后停止，不启动 U02**

## 1. 范围

最终视觉精修、统一身份状态机、安全/Hybrid/迁移/生物识别审计与加固、回归、性能实记、基础设施封存。  
**不扩大**认证 Provider 范围；不采购公网邮件。

## 2. 审计结论（报告 ≠ 自动验收）

对照 I01–I03 报告与源码后：

| 项 | 结论 |
|----|------|
| I02 OTP/会话主路径 | 与源码一致；本轮回归复验 PASS |
| I03 迁移 | 发现跨账户 preview 过宽 → **I04 已修**（`sourceGuestAccessToken`） |
| FileCapture | 开发可用；生产 fail-closed |
| 公网邮件 | 仍为发布阻塞 |
| 报告中历史 PASS | 仅作线索；以本轮 `IDENTITY-REGRESSION.md` 为准 |

## 3. 本轮代码要点

### 服务端

- `release-guard.ts` + `main.ts` 启动校验  
- `email.factory.ts` 生产禁止 FileCapture  
- 迁移 preview：**必须** guest access 证明源空间所有权  
- scan 禁止 registered 任意扫描他人空间  

### Android

- `IdentitySessionState` / `LocalLockStore`  
- Identity + Hybrid 前景锁定门闩（非仅藏 UI）  
- Bridge：`setLocalLock` / `identityState`；迁移附带 proof  
- 正式构建拒绝明文 HTTP API；WebView debug 仅 DEBUG  
- 可信资产：lock 路由 + 本机锁定开关真实绑定  

### 工具

- `tools/i04_regression_identity.mjs`  
- `tools/_patch_identity_i04_html.py`  
- `.env.example` 邮件/发布模板  

## 4. 交付文档

| 文档 | 路径 |
|------|------|
| 本报告 | `docs/ui3/IDENTITY-I04-REPORT.md` |
| 回归 | `docs/ui3/IDENTITY-REGRESSION.md` |
| 安全终稿 | `docs/ui3/IDENTITY-SECURITY-FINAL.md` |
| 性能 | `docs/ui3/IDENTITY-PERFORMANCE.md` |
| 视觉 | `docs/ui3/IDENTITY-VISUAL-PARITY.md` |
| 集成契约 | `docs/ui3/IDENTITY-INTEGRATION-CONTRACT.md` |
| 发布门槛 | `docs/ui3/IDENTITY-RELEASE-GATE.md` |

## 5. 证据与产物

| 产物 | 路径 |
|------|------|
| 截图 | `docs/ui3/evidence/i04/*.png` |
| 录屏 | `docs/ui3/evidence/i04/i04-identity-flow.mp4` |
| 回归日志 | `docs/ui3/evidence/i04/regression-*.log` |
| 性能 | `docs/ui3/evidence/i04/perf-cold-start.*` |
| APK | `docs/ui3/evidence/i04/Lumivance-identity-i04-debug.apk` |
| SHA-256 | `E5E3F66E9CADB51ACB80CECCAEFCCE225E8E0EEE3B7E69D7F51142C15BE2AEF1` |

## 6. 验收分层

| 层级 | 状态 |
|------|------|
| 开发阶段验收 | **CONDITIONAL_PASS（待你确认）** |
| 内部测试准入 | **CONDITIONAL**（生物识别/Keystore 人工项 BLOCKED） |
| 正式公开发布 | **NO_GO_PUBLIC** |

回归：`I04_REGRESSION_PASS_WITH_GATES`（FAIL=0；BLOCKED=3；NOT_IMPLEMENTED=1）。

## 7. 未完成与风险

- 公网邮件投递未验证（阻塞）。  
- Bridge 恶意消息仪器测试、Keystore 故障注入未自动化。  
- 模拟器冷启动偏慢；物理机 GFX 基线未测（不伪造 FPS）。  
- 访客 proof token 在升级后仍有效直至过期 → 后续可改一次性 grant。  

## 8. DB 兼容与回滚

- 沿用 `0002` / `0003`；I04 以 API 行为加固为主。  
- 回滚：`git revert` I04 提交或回退 `581b4f6`；旧客户端无 proof 将收到 403（有意）。  

## 9. 停止点

**I04 完成，停止。** 未经验收不得启动 U02 或其他开发阶段。  
保持 `paymentsEnabled=false` · `NO_GO_PUBLIC`。
