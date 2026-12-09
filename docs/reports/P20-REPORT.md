# P20 — 跨模块关联与主动建议

- 日期：2026-12-09（Asia/Shanghai）
- 结论：**PASS**

## 交付

- `GET /v1/suggest/policy` · `GET /v1/suggest/today`
- 规则：空待办 / 采购积压 / 今日消费 / 记忆开关 / 兴趣→日记
- **autoExecute=false**（永不自动写入）
- Android「今天」展示本地同源建议

## 证据

```text
jest suggest.service → pass
冒烟：/v1/suggest/today 返回建议列表
```

## 未宣称

自动执行建议、完整 Agent 编排（P25）。
