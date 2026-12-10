# UI3-U05 · 开发前审计（更新）

基线：`3024bae` · 分支：`feature/u05-agent-studio-engine`

| 领域 | 状态 | 说明 |
|---|---|---|
| Capability Gateway | **IMPLEMENTED** | version/riskLevel/approvalPolicy/idempotency；真实 todo/schedule/memory/life/module |
| Approval Center API | **IMPLEMENTED** | list/get/deny/revoke/expire |
| GenUI → write loop | **IMPLEMENTED** | artifact ≠ execute；approve+execute → life.store；idempotency |
| Agent Engine | **IMPLEMENTED** | U05 状态机 + limits + events |
| Workflow/Automation | **IMPLEMENTED** | 声明式 + 三场景；本地运行声明 |
| Studio propose | **IMPLEMENTED** | propose-ai 模型；template 显式标注 |
| Modules runtime + migration | **IMPLEMENTED** | upgrade preview/confirm |
| Living Agent UI | **PARTIAL** | 去掉伪造 62%；真实 run 需 Host 投影 |
| DB migrations (Postgres) | **PARTIAL** | 仍文件仓；逻辑迁移已具备 |
| U04.1 语音/视觉 | **BLOCKED** | 不自动改 PASS |
