# P30 — 发布门禁与分批上线

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS（门禁就绪）** · 公开上线 **NO_GO_PUBLIC** · tag **`v1.0.0-candidate`**

## 交付

- Go/No-Go：`docs/release/GO-NO-GO.md`
- 分批计划：`docs/release/ROLLOUT-PLAN.md`
- 脚本：`scripts/release-gate.mjs` → `GATE_READY` / `NO_GO_PUBLIC`
- API：`GET /v1/release/policy` · `/status`
- 应用：`versionName=1.0.0-candidate`

## 证据

```text
node scripts/release-gate.mjs → engineeringGate=GATE_READY, publicLaunch=NO_GO_PUBLIC
jest release.policy → pass
```

## 明确未做

- **未** 在任何商店上架  
- **未** 打 `v1.0.0` 正式上线 tag（须用户确认 + PD-10/11 关闭）  
- **未** 创建 `USER-CONFIRM-LAUNCH.md`（避免伪造确认）
