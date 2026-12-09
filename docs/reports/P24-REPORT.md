# P24 — Test / 审批 / 发布 / 回滚

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS** · tag **v0.8.0**

## 交付

- `module.publish` / `module.rollback` 高风险能力（须审批）
- Studio `publish` / `rollback` API
- records `env=test|prod` 隔离
- 拒绝发布 → `officialCoreUnchanged`
- `publishAvailable=true`；PD-09 差异化门槛达成

## 证据

```text
jest studio.publish → pass（test 隔离、审批发布、回滚）
冒烟：propose → install-test → test 写入 → 无 token 发布 401 → 审批后 active → prod 写入 → 回滚 test
```

## 未宣称

商店分发、多人共享发布、E4 任意代码。
