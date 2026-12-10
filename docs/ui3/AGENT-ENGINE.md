# Agent Engine (U05-B)

## Status machine

`DRAFT` → `PLANNING` → `READY` → `RUNNING` → (`AWAITING_APPROVAL` | `PAUSED` | `RETRYING`) → `SUCCEEDED` | `FAILED` | `CANCELLED`

Transitions only via `AgentService.tick` / pause / resume / cancel. **No timers fake SUCCEEDED.** Model prose never alone marks success.

## Persistence

File store `data/agent/store.json`: runs, steps, events, limits, preauth grants. Restart-safe; completed steps stay `done`.

## Limits

`maxSteps`, `maxWrites`, `maxModelCalls`, `maxToolCalls`, `maxRetries`, `maxDurationMs`, `maxTokenBudget`, concurrency/space.

Side-effect failures do **not** unconditional retry; use idempotency keys.

## HTTP

- `GET /v1/agent/policy`
- `POST /v1/agent/plan` · `POST /v1/agent/runs/from-goal`
- `POST /v1/agent/runs/morning-brief` · `POST /v1/agent/runs`
- `POST /v1/agent/runs/:id/tick|pause|resume|cancel`
- Preauth: `POST/GET/DELETE /v1/agent/preauth`

## Workbench UI

Living Light `agent()` page: Electric Border **only** when status is live (`RUNNING` / `AWAITING_APPROVAL` / `RETRYING`); shows current step id — **no fake 62%**.
