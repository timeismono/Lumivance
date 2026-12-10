# Approval Center (U05-A)

## Binding

Each approval binds: `userId`, `spaceId`, `capabilityId`, **exact params hash**, `artifactVersion`, `expiresAt`, risk, resourceScope.

Raw token is returned **once** on issue; list/get never echo the raw token.

## Actions

| Action | Endpoint |
|---|---|
| Issue | `POST /v1/gateway/approvals` |
| List / filter | `GET /v1/gateway/approvals?status=pending` |
| Detail | `GET /v1/gateway/approvals/:id` |
| Deny | `POST /v1/gateway/approvals/:id/deny` |
| Revoke / cancel | `POST /v1/gateway/approvals/:id/revoke` |
| Consume | via `POST /v1/gateway/execute` + `approvalToken` |

Statuses: `pending` · `used` · `revoked` · `expired` · `denied`.

## Policies

- Default product autonomy: **confirm_each** (`approve_each`).
- One approval ≠ blanket future ops.
- Changed params after approve → must re-issue.
- HIGH risk never skipped by preauth.
- paymentsEnabled remains **false**; payment capabilities not offered.
