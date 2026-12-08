# P17 — 记账 / 健康敏感域

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS**（可裁剪深度：本地记账+健康指标；安全门禁齐全；无支付/诊断）

## 交付

| 项 | 状态 |
|---|---|
| `GET /v1/sensitive/policy` | 默认同步关、无诊断/支付 |
| 财务支出 CRUD | 创建直达；删除须审批 token |
| 健康指标 CRUD | 创建直达；删除须审批；免责声明 |
| 能力：`finance.expense.*` / `health.metric.*` | 高风险 + 审批 |
| 导出预览 | 仅计数，无原始金额/健康值 |
| Android「我的」敏感区 | 本地记账/步数 + 删除二次确认 |
| 文档 | `docs/architecture/SENSITIVE-DOMAINS.md` |

## 证据

```text
jest sensitive.store|capability-gateway → 6/6 pass
nest build → ok
```

冒烟：policy.syncDefault=false；创建支出/步数；无 token 删除 → 401 APPROVAL_REQUIRED；审批后删除成功；export-preview 仅计数。

## 未宣称

支付、银行连接、医疗诊断、默认同步上传。
