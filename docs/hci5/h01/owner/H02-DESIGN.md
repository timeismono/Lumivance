# H02 Human Intent Engine 设计草案

状态为待确认。以下接口只用于讨论，运行时代码没有接入新引擎。

## 输入与输出

输入由服务端根据已认证身份组装。客户端只提交 conversationId、requestId、turnId、expectedRevision 和消息或 optionId。服务端按当前空间检索允许使用的偏好、可用能力、模型约束和未完成草案。排除已撤回记忆、凭证及其他账户数据。

模型使用结构化推理提出目标与约束，服务端基于能力声明校验必填参数和权限。目标可以同时包含多个需求。对每个字段保留来源 turnId、来源类型 user / preference / inferred、是否确认及可能冲突。推测值不能充当用户已确认的写入参数。

~~~json
{
  "intentId": "example-weekend",
  "revision": 2,
  "goal": "安排周末亲子活动",
  "constraints": [{"field":"venue","value":"室内","source":"user","turnId":"t2"}],
  "missing": ["availableTime"],
  "conflicts": [],
  "capabilities": [{"id":"schedule.create","status":"approval_required"}],
  "response": {
    "kind":"OPTION_SELECTION",
    "question":"周末哪段时间方便？",
    "options":["周六上午","周日下午","我来填写"]
  }
}
~~~

## 对话决策

1. 先判断目标、信息缺口、风险和能力。直接可答时使用 DIRECT_ANSWER。用户只要建议时，时间缺失可以给灵活草案。用户明确要求创建日程时，时间成为必填项。
2. 对实质影响结果的缺口优先问一个问题，采用 CLARIFICATION 或 OPTION_SELECTION。选项映射到服务端当前版本的选项表，接受自由输入、跳过和撤回。不能由关键词直接判定意图。
3. 多轮修改以 revision 做乐观并发控制。保留其他已确认约束，仅覆盖用户更正的字段。新输入与偏好冲突时优先使用当前明确指令，长期保存另行征得同意。
4. 对照当前能力清单、授权、设备和在线状态，区分可用、需审批、不可用。使用 PLAN_PROPOSAL 或 MODULE_PROPOSAL 供用户检查。更改方案后旧确认失效。
5. 用户确认方案后，需要写入的操作仍通过现有 Gateway。审批绑定空间、用户、动作和参数摘要。相同操作复用幂等键，响应丢失先查执行结果，只有可信结果能生成 TOOL_RESULT。失败返回 ERROR 和可执行的恢复动作。

## 准入样例

验证“周末带孩子出去”→“下雨改室内”→“只留周日下午”→“确认”这一连续过程，覆盖偏好撤回、无日程权限、并发改稿、取消、重启、过期选择、重复确认和拒绝审批。评估意图识别质量、无效追问次数、修改后约束保留率和实际写入次数。所有非文本响应先通过 H01 Schema 及宿主校验。未经确认不得写入业务记录。