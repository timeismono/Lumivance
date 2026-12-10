# GenUI → Approval → life.store loop

Covered by `capability-gateway.spec.ts`:

1. `schedule.create` / `todo.create` require approval  
2. Bound token executes into `life.store`  
3. Cross-space schedules empty  
4. Same `idempotencyKey` second execute → `idempotent: true`, no duplicate row  
5. Chat `maybeUiPlan` buttons emit `capabilityId` + `idempotencyKey`; `response.artifact.created` alone is not persistence  

Device MuMu confirmation pending (see BLOCKERS.md).
