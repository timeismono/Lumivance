# Module Migration (U05-F)

`planMigration(from, to)` in `server/src/modules/module-migration.ts`.

Detects: add / remove / type change / required change.

- Default: retain orphaned values on field remove  
- Incompatible type change → `destructive`, needs `confirmDestructive`  
- `applyLogicalMigration` only when `canAutoApply`  
- Rollback restores previous manifest; does **not** pretend old UI schema fixes new data alone  
- No AI DDL execution  

HTTP: `POST /v1/modules/:id/upgrade/preview|confirm`
