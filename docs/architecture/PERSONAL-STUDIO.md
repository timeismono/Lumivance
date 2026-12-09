# Personal Studio α（P23）

> 2026-12-09（Asia/Shanghai）

## 能力

| 步骤 | 状态 |
|---|---|
| 自然语言需求 → 候选 manifest | 有（规则推断 + schema 校验） |
| 候选落库 | `/v1/studio/propose` |
| 装入 Test | `/v1/studio/candidates/:id/install-test`（`testOnly`） |
| 拒绝 / 丢弃候选 | 有 |
| **生产发布 / 回滚** | **P24**（本轮 `publishAvailable=false`） |

## 安全

- 拒绝「任意代码 / shell / eval」类需求  
- 产出必须通过 module-schema 校验  
- PD-09：未达 P24 不得宣传「可发布私人功能」

## 对话

聊天匹配「做/创建…模块|日志」时附带 `studioProposal`（仍非自动发布）。
