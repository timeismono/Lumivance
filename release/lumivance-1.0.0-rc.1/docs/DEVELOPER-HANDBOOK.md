# 开发者维护手册 — Lumivance 1.0.0-rc.1

新会话请先读：`AI-HANDOFF.md`、`ARCHITECTURE-FINAL.md`、`RELEASE-GATE.md`。

## 目录结构（摘要）

```
D:\Lumivance\
  android/          # Compose 客户端
  server/           # NestJS + Drizzle + Postgres
  docs/             # ui3 报告、release、evidence
  scripts/ops/      # 启停/健康/备份/恢复/诊断
  release/          # 候选交付包
```

## 客户端

- Kotlin + Jetpack Compose，Living Light Shell  
- `HostBridge` / Native Bridge 版本：`u09-rc1`  
- Debug `IDENTITY_API_BASE`：`http://10.0.2.2:3000`  
- 构建：`cd android && .\gradlew.bat :app:assembleDebug`

## 服务端

- NestJS，入口 `server/src/main.ts`  
- 模块：Identity、Gateway、Agent、Workflow、Automation、Studio、Personal Config、Memory、Context 等  
- 迁移：`server` drizzle `0001`–`0003`  
- 启动：`scripts/ops/start-server.ps1`（或 `npm run start:prod`）

## 关键契约

- HTTP `/v1/*`（身份、对话、gateway、模块等）  
- Capability Gateway：幂等键磁盘持久化（U08）；拒绝请求返回 **4xx**  
- Generative UI / Module / Personal Config Schema 见 server 校验与 docs

## 测试与证据

- U08：`docs/ui3/UI3-U08-REPORT.md` + `docs/ui3/evidence/u08/`  
- U09：`docs/ui3/UI3-U09-REPORT.md` + `docs/ui3/evidence/u09/`

## 发布约束

功能冻结至 RC 验收结束。禁止擅自 U10 / 1.1 / 商店发布。`paymentsEnabled=false`。
