# P08 — 身份、会话与个人空间

- 日期：2026-12-08（Asia/Shanghai）
- 结论：**PARTIAL**

## 已完成

| 项 | 证据 |
|---|---|
| 内存访客身份 + 个人空间 + 会话 | `server/src/identity/*` |
| 双访客隔离负例单测 | `identity.service.spec.ts`（跨 space → FORBIDDEN；logout 后 UNAUTHORIZED） |
| API | `POST /v1/identity/guest` · `GET /v1/identity/me` · `POST /v1/identity/logout` · probe |
| PG 表草案 | `server/drizzle/0001_identity.sql`（未实迁） |
| Android 本地存储 | `LocalGuestStore`（SharedPreferences） |

## 未完成 / 阻塞

- 注册登录成熟 IdP 接入  
- Postgres 持久会话（Docker 缺）  
- 双账号真机隔离录屏  
- 邮件/短信渠道  

会话 token **仅存 hash 思路**已在内存实现；日志不打印明文 token。

## 下一轮

P09 本地数据主权与导出边界；Room 工程在 SDK 可用后补齐仪器测试。
