# P06 — 后端、PostgreSQL、迁移与最小 API

- 日期：2026-12-08（Asia/Shanghai）
- 上轮：P05 PARTIAL `4e8b079`
- 结论：**PARTIAL / DB 实跑 BLOCKED**

## 产物

| 项 | 路径 |
|---|---|
| Drizzle schema | `server/src/db/schema.ts`（`dev_records`） |
| DB client / health probe | `server/src/db/client.ts` |
| SQL 迁移草稿 | `server/drizzle/0000_dev_records.sql` |
| requestId 拦截 | `server/src/common/request-id.interceptor.ts` |
| ValidationPipe | `server/src/main.ts` |
| Compose | `infrastructure/docker-compose.yml`（仍未本机启动） |

## 实测

| 项 | 结果 |
|---|---|
| `npm test` / `npm run build` | 以推送前命令为准 |
| Docker Postgres up + migrate + 持久化 | **BLOCKED**（Docker 未安装） |
| 真实读写 `dev_records` | **NOT RUN** |

## 验收门槛

| 门槛 | 结果 |
|---|---|
| 真实服务+真实库+迁移可复现 | PARTIAL（服务与迁移文件有；库未起） |
| 测试库独立、密钥不入库 | PASS（仅 `.env.example`） |

## 恢复

安装 Docker Desktop 后：

```powershell
docker compose -f D:\Lumivance\infrastructure\docker-compose.yml up -d
$env:DATABASE_URL="postgres://lumivance:lumivance@127.0.0.1:5432/lumivance_dev"
# apply server/drizzle/0000_dev_records.sql then re-hit /health
```
