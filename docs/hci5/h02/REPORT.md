# H02 Human Intent Engine 报告

基线 feature/h01-iphone-pwa 5071d95 (1.0.0-h01.6/vc74) → feature/h02-human-intent-engine 1.0.0-h02.1/vc75。PARTIAL，paymentsEnabled=false，NO_GO_PUBLIC，未合并 main，未进 H03。

## 审计基线（代码证据）
- 无系统提示注入（仅记忆块）；模型不知道真实能力。
- maybeUiPlan 关键词（周末/预算/学习计划）；Studio detectStudioModuleIntent 关键词直达候选；无主动澄清、无需求状态。
- Capability Registry 已有真实能力与审批，但未喂给模型。

## 已实现
意图分析（多意图/明确-推测区分）、模糊复杂才澄清、交互卡片双端、需求持久化隔离、方案预览、Studio 交接、能力目录注入、响应契约 h02.1、主动程度 mode 参数。

## 未验证
真实模型评测待 owner 预算授权；Kotlin 未编译；jest 未运行（VM 无 node_modules），63 例以 Node 类型剥离实测；Android/iPhone 真机未测。

## 门禁
ENGINEERING=PARTIAL AI_BEHAVIOR=PARTIAL(自动化) MUMU=PARTIAL PWA=PARTIAL REAL_DEVICE=BLOCKED OWNER_EXPERIENCE=BLOCKED PUBLIC=NO_GO_PUBLIC

## H02.2（1.0.0-h02.2/vc76）
评测分类审计、陌生需求 A-J+5 随机用例设计、多轮共创脚本、卡片选中/防重复精修、
方案预览补用途/核心操作/数据/逻辑/限制、能力目录五态审查、真实评测预算方案（待授权）。
H01 回归故障用例沿用 chat-empty/truncated spec（jest 未运行）。真实模型未调用，门禁不虚升。
