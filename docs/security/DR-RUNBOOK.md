# Lumivance · 灾备与恢复手册（P28）

> 2026-12-09（Asia/Shanghai）｜RC 级；不以「永不丢数」作营销承诺。

## 权威与备份边界

| 层 | 权威 | 备份方式 |
|---|---|---|
| Android 本地 | 设备 SharedPreferences / 未来 Room | 系统备份默认关（`allowBackup=false`）；用户导出 |
| 服务端文件库 | `server/data/**`（gitignore） | 主机级卷快照 / 拷贝目录 |
| Postgres（可选） | 仅 dev records 等 | `pg_dump`（若启用 DATABASE_URL） |

## 导出

1. `GET /v1/data/export-preview` — 仅计数  
2. `GET /v1/data/export` — 红acted 归档（待办/日程标题；敏感域仅计数）  
3. 客户端「本地导出预览」— 本机 prefs 键数量

## 删除 / 擦除

1. 隐藏或卸载模块 **不等于** 删除业务事实  
2. `POST /v1/data/delete-space` body `{ "confirm": "DELETE_MY_SPACE" }` 擦除该空间服务端文件桶  
3. Android「清除本机数据」需同一确认短语  
4. 擦除后应 `logout` 访客会话

## 恢复

1. 从导出归档人工回填（首期无一键导入）  
2. 服务端：停止进程 → 还原 `server/data` 快照 → 重启 → `GET /health`  
3. 数据库：若使用 Postgres，按快照 / dump 恢复后跑迁移

## 演练清单

- [ ] 导出预览与归档均可调用  
- [ ] 错误确认短语拒绝删除  
- [ ] 正确短语后计数归零  
- [ ] 健康检查 `/health` 返回 `status=ok`  
- [ ] 生产 `NODE_ENV=production` 下 `/v1/dev/*` 404  
