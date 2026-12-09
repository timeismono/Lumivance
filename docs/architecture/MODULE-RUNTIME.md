# 私人模块运行时（P22 / E3）

> 2026-12-09（Asia/Shanghai）

## 原则（ADR-005）

- 仅声明式 `module-schema`；**禁止**脚本 / JS / expression / eval
- 动作白名单：`record.*` · `stats.rank`
- 存储命名空间 `personal.*`
- 卸载默认保留业务记录；`deleteData=1` 才删数
- `testOnly` → status=`test`（隔离，无生产副作用）

## API

`/v1/modules/policy|validate|install` · 列表/停用/卸载 · records CRUD
