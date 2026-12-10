# 产品功能说明书 — 1.0.0-rc.1

状态：A 真实可用 | B 已实现未充分验证 | C 当前不可用 | D 后续规划

| 功能 | 用途 | 入口 | 状态 | 权限/依赖 | 限制 |
|---|---|---|---|---|---|
| 欢迎 / 登录 / 访客 | 进入空间 | 启动流 | A | Identity | 公网邮件 B/C |
| Today | 今日摘要 | Tab | A | 本地+API | — |
| Life 日程待办 | 生活管理 | Tab | A | API | — |
| Assistant 对话 | AI 聊天 | Tab | A/B | 用户 API Key | 无 Key 不可用 |
| Generative UI 卡片 | 交互卡片 | 对话内 | B | Schema 校验 | 复杂卡片未穷尽 |
| Memory | 长期记忆 | Tab | A/B | API | — |
| Me / 设置 | 账户与偏好 | Tab | A | — | — |
| Identity Center | 身份与会话 | Me | A/B | Identity | 生物识别 C |
| Model Center | 配置模型 | Me | A | 用户密钥 | 密钥本地/服务策略 |
| Agent | 任务执行 | 入口 | B | Gateway+审批 | 重启边界见 KNOWN |
| Approval Center | 审批 | 相关入口 | A/B | Gateway | — |
| Studio / 私人模块 | 创造功能 | Studio | B | Module Schema | 市场未上线 |
| Visual Lab | 视觉实验 | 相关 | B | Web 资源 | — |
| AI Personal Designer | AI 改界面 | 入口 | B | Personal Config | — |
| 布局编辑器 | 调布局 | 设置 | B | Schema 1.0.0 | — |
| Living Light 主题×6 | 主题 | 设置 | A | — | — |
| 语音 ASR→TTS | 语音助手 | — | C | 麦克风/TTS | 未正式验收 |
| 图片理解 / 生图 | 多模态 | — | C | Provider | — |
| 云同步 | 多端 | — | C/D | — | 未实现 |
| 支付 | 付费 | — | C | — | paymentsEnabled=false |

验收证据主源：U07/U08 reports；旅程 D/G/I/L 等见 U08 矩阵，**不得**自动升为 PASS。
