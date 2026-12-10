# Capability Gateway (U05-A)

## Role

All AI tool calls, Agent steps, automation writes, and Studio module publish/rollback **must** pass `CapabilityGateway` (`server/src/ai/capability-gateway.ts`).

Registry: `server/src/ai/capability-registry.ts`.

## Capability metadata

Each registered capability exposes:

| Field | Meaning |
|---|---|
| capabilityId / version / title / description | Identity |
| inputSchema / outputSchema | Params contract |
| permissionScope / resourceScope | Authz hint |
| riskLevel | `READ_ONLY` \| `LOW` \| `MEDIUM` \| `HIGH` \| `DISALLOWED` |
| approvalPolicy | `none` \| `confirm_params_bound` \| … |
| timeout / retryPolicy / idempotencyPolicy / auditPolicy | Runtime |

## First-wave real capabilities

`todo.query|suggest|create|update`, `schedule.query|create`, `memory.query|write`, `life.records.query`, `stats.query`, `plan.save`, `module.query|record.create|publish|rollback`, finance/health writes (HIGH), `safe.query.status`.

**Not registered (hard deny):** `sql.execute`, `shell.exec`, `net.fetch_arbitrary`, payment charge, irreversible bulk delete.

## Execution rules

- `answer_only` / `suggest` cannot write.
- Writes need params-bound approval token (single use) unless `limited_preauth` grant covers **non-HIGH** capability.
- Param hash mismatch → `approval_params_tampered` (re-approve).
- Cross-user/space token → denied.
- `idempotencyKey` on write caps prevents duplicate rows on repeat click.

## HTTP

- `GET /v1/gateway/capabilities`
- `POST /v1/gateway/approvals` · `GET /v1/gateway/approvals`
- `POST /v1/gateway/approvals/:id/deny|revoke`
- `POST /v1/gateway/execute`
- `GET /v1/gateway/todos|schedules|audit`
