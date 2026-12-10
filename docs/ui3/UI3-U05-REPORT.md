# UI3-U05 · Lumi Agent & Studio Engine — 交付报告

**基线**: `3024bae` (`feature/u04.1-intelligence-acceptance`)  
**分支**: `feature/u05-agent-studio-engine`  
**HEAD**: `e72f10c`（主实现 `92c3908`）  
**发布**: `paymentsEnabled=false` · `NO_GO_PUBLIC` · **STOP_NO_U06**

## 阶段结论

| 子阶段 | 状态 | 说明 |
|---|---|---|
| U05-A Capability + Approval + GenUI 闭环 | IMPLEMENTED | 注册真实能力；审批中心 list/deny/revoke；idempotency；schedule/todo 写入 life.store |
| U05-B Agent Engine | IMPLEMENTED | 完整状态机 + limits + events + pause/resume；无定时器假成功 |
| U05-C Workflow + Automation | IMPLEMENTED | 声明式工作流；三场景自动化 + 本地运行说明 |
| U05-D Personal Module | IMPLEMENTED/EXTENDED | 字段类型扩展；升级预览/确认；经 Gateway 写记录 |
| U05-E Studio AI | IMPLEMENTED | `propose-ai` 真实模型 JSON；template 路径显式标注 |
| U05-F Version/Migration | IMPLEMENTED | planMigration + confirm flags |
| U05-G MuMu 全量取证 | PARTIAL | 服务端单测已绿；MuMu 截图/录屏/APK SHA 待本机补齐后封存 |

## U04.1 未解除门槛（保持）

真实麦克风 / ASR / TTS / 视觉理解 / 图像生成 → **仍 BLOCKED**，不得标 PASS。

## 单测

`npx jest src/agent src/ai/capability-gateway.spec.ts src/workflow src/automation src/studio src/modules --runInBand` → passed.

## 回滚

`git checkout feature/u04.1-intelligence-acceptance` @ `3024bae`；删除 `data/{agent,workflow,automation}` 如需清运行态。

## U06

见 `docs/ui3/U06-PERSONALIZATION-CONTRACT.md`。**本轮不得启动 U06。**
