# I03 访客数据迁移协议与冲突策略

## 关系模型

- Guest 与 Registered **各自拥有** personal space。  
- 登录/注册 **从不**自动合并。  
- Android 在 OTP 成功时仅保存 `previousGuestSpaceId` 作为迁移句柄。  
- 服务端在 preview/execute 时校验目标账户会话，并解析源 space 所有者。

## 流程（九步压缩为 API）

1. 确认目标：registered session  
2. `migration/scan` 扫描源  
3. 用户选择 categories  
4. 选择 conflictPolicy  
5. `migration/preview`（幂等 key）  
6. 用户确认风险与 sourceDisposition  
7. `migration/execute` 复制  
8. 结果写入 job.result_json  
9. 默认 **retain** 源空间；wipe 需确认短语  

## 可迁移类别（JSON space buckets）

life / personal / sensitive / memory / modules / home / experience / agent / studio  

默认勾选：life, personal, home, experience  
默认不选：sensitive, memory, modules, agent, studio  

## 冲突启发

- **不**仅凭名称相同即认定同一对象。  
- 对数组项：标题或内容前缀相同视为冲突候选。  
- Studio/modules：按条目 id 重映射；同名模块保留两份或按策略跳过/替换。  
- 完整 schema/依赖深度校验：后续可增强；本轮记录 moduleId 重映射与 keep_both 默认。

## 安全

- 不复制 credentials / tokens / Keystore  
- chat 内存会话不迁移  
- 跨用户访问 migration job → 403  
- wipe 仅在显式确认后  
