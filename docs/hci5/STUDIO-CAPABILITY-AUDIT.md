# STUDIO-CAPABILITY-AUDIT

真实路径见 server/src/studio/studio.service.ts、studio.propose.ts、studio.publish.spec.ts 与客户端 living-shell.js。proposeAi 先准备模板，模型可用时发一次生成请求并尝试解析；回退仍可产生候选。checkinPlanFor 按关键词选择学习/习惯打卡，默认任务是固定的学习任务。普通模板 views 为空，共用记录增删改查四类动作。

因此“发布打卡并记录完成状态”有真实实现，家庭采购的多人确认、健身组间计时等需求无法只靠字段变化得到相应业务。现有测试覆盖生成、发布与切换记录，不代表真实模型设计通过。需以两类自然语言任务对照验证澄清、预览、修改、确认安装与重启恢复，分别记录模板/模型来源。
