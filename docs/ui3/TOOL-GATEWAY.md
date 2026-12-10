# Tool Gateway（U04-D）

复用既有 `server/src/ai/capability-gateway.ts`。

## 能力（节选）

| toolId | 风险 | 需确认 |
|---|---|---|
| safe.query.status | low | no |
| todo.suggest | low | no |
| todo.create | medium | yes |
| finance.* | high | yes |
| health.* | high | yes |
| memory.write | medium | yes |
| module.publish | high | yes |

每项含：paramsSchema、dataDomains、risk、requiresApproval、超时与一次性审批令牌、审计。

## 规则

- AI 不直连数据库  
- 写入经业务服务 + 服务端权限  
- 用户拒绝则不执行  
- U04 不做完整 U05 Agent/Studio 自动化  
- 支付 / 不可逆删除 / 账户安全 **不开放** 自动执行
