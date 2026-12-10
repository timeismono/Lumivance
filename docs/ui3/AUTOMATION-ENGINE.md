# Automation Engine (U05-C)

## Runtime location (mandatory disclosure)

Automations execute on the **local Lumivance server process**. If the PC is off, the Nest process stopped, or the network is down, schedules **will not fire**. This is **not** a permanent cloud always-on service.

## Triggers

`manual` · `once_at` · `daily` · `weekly` · `monthly` · `business_event`

Handles timezone label (server clock), miss policy (run once then advance — no catch-up storm), pause/delete, conflict skip when paused.

## Built-in scenarios (seed)

| Id | Behavior |
|---|---|
| `daily_life_brief` | Read-only life + stats |
| `weekly_todo_summary` | Read-only todo stats + suggestion text |
| `weekly_grocery_draft` | Draft only; write todo needs approval |

No external email/push without authorization.

HTTP: `/v1/automation/seed|poll/due|:id/run|pause|resume`.
