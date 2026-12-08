# ADR-003 · PostgreSQL + Drizzle

- 状态：Accepted（版本待 P03/P04 锁定）  
- 日期：2026-12-08  

## 决策

服务端主存使用 **PostgreSQL**；ORM/查询构建用 **Drizzle**；迁移纳入版本控制。本地用 Docker Compose，**不**对公网暴露数据库。

## 备选

- Prisma：亦可，团队偏好 Drizzle 轻量 SQL 贴近。  
- 仅 SQLite 服务端：不利于多用户与权限约束演进。

## 代价

需要 Docker/Postgres 环境；缺失时 P06 标 BLOCKED 并移交。

## 可逆

迁移成本中等；首期表少时可换，但应避免反复。
