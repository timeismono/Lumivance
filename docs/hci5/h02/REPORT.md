# H02 Human Intent Engine 报告

基线 feature/h01-iphone-pwa 5071d95 (1.0.0-h01.6/vc74) → feature/h02-human-intent-engine 1.0.0-h02.1/vc75。PARTIAL，paymentsEnabled=false，NO_GO_PUBLIC，未合并 main，未进 H03。

## 审计基线（代码证据）
- 无系统提示注入（仅记忆块）；模型不知道真实能力。
- maybeUiPlan 关键词（周末/预算/学习计划）；Studio detectStudioModuleIntent 关键词直达候选；无主动澄清、无需求状态。
- Capability Registry 已有真实能力与审批，但未喂给模型。

## 已实现
意图分析（多意图/明确-推测区分）、模糊复杂才澄清、交互卡片双端、需求持久化隔离、方案预览、Studio 交接、能力目录注入、响应契约 h02.1、主动程度 mode 参数。

## 未验证
Kotlin 未编译；jest 未运行（VM 无 node_modules），63 例以 Node 类型剥离实测；Android/iPhone 真机未测；真实模型回复人工评分样本未入仓复核。

## 门禁（H02.2 收尾，2026-12-13）
ENGINEERING=PARTIAL AI_BEHAVIOR=CONDITIONAL_PASS(真实模型两轮，见下) MUMU=PARTIAL PWA=PARTIAL REAL_DEVICE=BLOCKED OWNER_EXPERIENCE=BLOCKED PUBLIC=NO_GO_PUBLIC，paymentsEnabled=false

## H02.2（1.0.0-h02.2/vc76）
评测分类审计、陌生需求 A-J+5 随机用例设计、多轮共创脚本、卡片选中/防重复精修、
方案预览补用途/核心操作/数据/逻辑/限制、能力目录五态审查、真实评测预算方案（待授权）。
H01 回归故障用例沿用 chat-empty/truncated spec（jest 未运行）。真实模型未调用，门禁不虚升。

## H02.2 收尾（1.0.0-h02.4/vc78，ff73f83）
owner 授权真实模型评测不设限制，隔离实例 3018（不碰 3017 iPhone 服务端）两轮：
首轮 56/64（empty=0，falsePromise=0，tokens=98110，avgMs=5742，8 例 CHECK：
问候误澄清、模糊意愿/规划/抱怨/收藏整理未澄清）→ 通用结构规则修复（非验收词写死，
规则用例扩至 74 例）→ 复测 64/64（empty=0，falsePromise=0，tokens=49093，
avgMs=2568，报告 eval-2026-12-13T11-35-36-652Z.md 在 owner 电脑未提交）。
AI_BEHAVIOR_GATE=CONDITIONAL_PASS：真实模型已执行且指标达标，但人工评分样本
未入仓复核、模型长对话质量样本有限，故不标完整 PASS（详见 AI-EVAL.md）。
真机/MuMu/PWA 仍 PARTIAL/BLOCKED，未合并 main，支付关，PUBLIC=NO_GO_PUBLIC。

## H03 准入建议（不实施，等 owner 批准）
建议准入条件：1) owner 真机/iPhone 体验 H02 卡片与方案预览并确认；
2) 评测报告人工评分样本入仓复核；3) Kotlin 编译与 jest 在 owner 电脑跑绿。
满足后 H03 方向建议（待 owner 定范围）：在意图引擎之上做可运行私人模块的
最小纵向切片，复用现有能力目录与审批，不引入任意代码执行；具体范围由 owner 批准后另行立项。

## H02 封存（2026-12-13）
最终封存报告见 FINAL-REPORT.md（64 项明细、证据区分、逐项能力、最终门禁、
回滚标签 h02.2-final、H03 Generative UI 2.0 准入申请）。AI_BEHAVIOR_GATE
申请 PASS 待 owner 最终验收；ENGINEERING/MUMU/PWA=PARTIAL，
REAL_DEVICE/OWNER_EXPERIENCE=BLOCKED，PUBLIC=NO_GO_PUBLIC，支付关。
H02 范围冻结，不再扩大；H03 未实施。
