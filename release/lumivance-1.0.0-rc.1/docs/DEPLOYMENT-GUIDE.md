# 部署指南（本地 / 内部）

## 组件

1. PostgreSQL（本地 `127.0.0.1:5432`）  
2. Nest 服务 `server/`（`npm run build` → `node dist/main.js`）  
3. Android Debug APK  

## 环境变量

见 `server/.env.example`（勿提交真实密钥）。生产 Release Guard 拒绝：固定 OTP、FileCapture、弱 pepper、缺 DATABASE_URL。

## 自动化说明

Agent / Workflow / Automation **在服务端进程内**执行。  
电脑关机或服务停止后：定时任务不跑；重启后依赖持久化状态恢复（非永久云）。  
待审批任务在服务内存/存储策略下恢复；以 U08 证据为准。

## 禁止

- 擅自把本地服务暴露公网  
- Production 使用 Mailpit/FileCapture  
- 开启 payments  
