# UI3-U04 Security Notes

## 遵守

- API Key：环境变量或 AES-GCM 凭证仓；**不**进 Web localStorage / HostBridge 回传  
- 自定义 Base URL：`url-safety.ts` SSRF（禁私网、userinfo、远程 http）  
- Ollama：仅 loopback + trustedLocal  
- 备用模型：不静默跨服务商转发私人数据  
- 附件：发送前提示处理方；视觉 BLOCKED 时不假装看图  
- 工具：审批令牌；AI 不直连 DB  
- 审计：避免完整对话/原始音频/密钥  
- 未新增不必要权限（沿用 `RECORD_AUDIO`/`INTERNET`）；不开机自动采麦  

## 发布门槛（仍保持）

公网邮件、真机生物识别、硬件安全等既有门槛；**NO_GO_PUBLIC**。
