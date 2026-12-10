# UI3-U08 Capability Matrix

状态定义：PASS / PARTIAL / FAIL / BLOCKED / NOT_IMPLEMENTED / NOT_TESTED  
**禁止**将历史 CONDITIONAL_PASS 自动升为 PASS。

| 能力域 | 状态 | 证据/说明 |
|---|---|---|
| Identity 访客/会话 | PASS | verify A/L；I00–I04 保留 |
| Identity 公网邮件 OTP | BLOCKED | 无授权公网邮件；NO_GO_PUBLIC |
| LocalLock / Keystore / Biometric | BLOCKED | 无授权真机；MuMu≠硬件证明 |
| Living Shell 核心五页 | PASS | MuMu + U07/U08 |
| AI 文本对话 / SSE | PASS | journey C；真实 MiniMax |
| 真实语音 ASR→模型→TTS | BLOCKED | 仅 MuMu；无真机麦 |
| 视觉理解 / 图像生成 | BLOCKED | 无授权视觉/生图模型 |
| Generative UI 写入闭环 | PARTIAL | 审批写入+篡改拒绝；三类全场景 UI 录屏有限 |
| Capability Gateway 审批 | PASS | 参数绑定；HTTP 拒绝未知/失败 |
| Gateway 幂等持久化 | PASS | 文件 `data/gateway/idempotency.json`；复测 duplicate=1 |
| Agent 多步执行 | PASS | journey E SUCCEEDED |
| Studio AI 自由创造 | PASS | 3/3 novel modules `generationSource=model` |
| Studio template_fallback | N/A 本轮 | 未计入成功 |
| 私人模块 CRUD | PARTIAL | install-test 成功；正式 list/rollback 证据 PARTIAL |
| 模块升级回滚 | PARTIAL | 需已发布快照；路径存在 |
| Automation | PASS | seed 3 条；明确依赖本地服务在线 |
| Personal Config / AI Designer | PASS | journey H |
| 跨账户隔离 | PASS | verify crossAccount |
| Hybrid Bridge 白名单 | PASS | 既有 Schema 测试；无 token 回传 |
| SSRF URL 安全 | PASS | url-safety 私网/IPv6/CGNAT；重定向跟随策略见安全报告 |
| 云同步 / 市场 / 支付 | NOT_IMPLEMENTED | 功能冻结 |
| TalkBack 完整 | PARTIAL | WebView 限制；真机待测 |
| 60FPS GPU | NOT_TESTED | 需真机 profiler |
