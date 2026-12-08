# 敏感域（P17）

> 2026-12-08（Asia/Shanghai）

## 范围（可裁剪）

| 域 | 最小能力 | 明确不做 |
|---|---|---|
| 财务 | 支出记账 CRUD | 支付、转账、银行连接 |
| 健康 | 体重/步数/睡眠/备注 | 诊断、处方、医疗建议 |

## 强制安全

- 默认同步关闭；默认不上传
- AI 写入与敏感删除须能力网关审批
- 审计日志不落原始金额/健康数值/备注正文（可用短摘要哈希）
- 导出预览仅计数，不含原始字段

## API

- `GET /v1/sensitive/policy`
- ` /v1/sensitive/finance/expenses`
- ` /v1/sensitive/health/metrics`
- 删除：`approvalToken` 查询参数 + `finance.expense.delete` / `health.metric.delete`
