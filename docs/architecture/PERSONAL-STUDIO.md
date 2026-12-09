# Personal Studio（P23–P24）

> 2026-12-09（Asia/Shanghai）

## 闭环

| 步骤 | API |
|---|---|
| 需求 → 候选 | `POST /v1/studio/propose` |
| 装入 Test | `POST .../install-test` |
| Test 录入 | `POST /v1/modules/:id/records`（`env=test`） |
| 审批发布 | `POST /v1/gateway/approvals`（`module.publish`）+ `POST .../publish` |
| 正式录入 | records 自动 `env=prod` |
| 回滚 | `module.rollback` 审批 + `POST /v1/studio/modules/:id/rollback` |
| 拒绝发布 | `.../reject`（官方核心不变） |

## 隔离

- Test 记录永不默认混入 prod 列表  
- 发布不拷贝 test 数据到正式  
- 回滚保留正式记录，模块回到 previousManifest（通常为 test）

## 产品声明

P24 完成后可宣传「对话创造并发布私人功能」（需经用户审批）。
