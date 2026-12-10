# UI3-U07 Page Audit

基线 APK：U06 → U07 polish · MuMu `127.0.0.1:16384`  
原则：仅列实际存在页面；未来预览 ≠ 已交付。

## 核心

| 页面 | 实现 | 备注 |
|---|---|---|
| Today | Living Shell overlay | 真实投影 todos/schedules |
| Life | Living Shell | Bento + Studio 入口 |
| Assistant | Living Shell | 流式对话 / 附件 |
| Memory | Living Shell | 日记/相册/时间轴分区 |
| Me / profile | Living Shell | U07 简洁/高级分层 |

## AI

| 页面 | 状态 |
|---|---|
| AI 对话 | 已实现 |
| 语音交流 | 已实现；真麦 BLOCKED/降级 |
| 模型服务（原模型中心） | 已实现；文案消费化 |
| 附件选择 | HostBridge pickAttachment |
| Generative UI / 沙箱 | GenerativeSandboxActivity |
| 长期记忆 / 上下文 | Memory 页 + 显式开关 |

## Agent

| 页面 | 状态 |
|---|---|
| 任务工作台 | agent renderer |
| 任务详情 / 时间轴 | workbench |
| 审批中心 | approvals 投影 |
| Workflow / Automation | API+投影；高级入口 |

## Studio

| 页面 | 状态 |
|---|---|
| 创造 / AI 生成 / 预览 / 安装 | studio workbench |
| 私人模块 / 升级 / 版本 | U05.1 保留 |

## 个性化

| 页面 | 状态 |
|---|---|
| Appearance | 已有 |
| Visual Lab | 已有（SIMULATION） |
| designStudio / layoutStudio / aiDesigner | U06 |
| 配置历史 / 主题包 | API + Designer 页 |

## 身份与安全

| 页面 | 状态 |
|---|---|
| Welcome / 注册登录 / 邮箱验证 / 访客升级 | Identity Experience 3.1 |
| Identity Center / 设备会话 / LocalLock | 保留，未改安全流 |
| 隐私 / 关于 | Living Shell |

## 未交付（禁止标为已完成）

云同步、公开模块市场、多端客户端、商业支付、完整真机语音生产路径。
