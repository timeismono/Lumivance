# Workflow Engine (U05-C)

Declarative nodes only: `Trigger`, `ModelRequest`, `CapabilityCall`, `Condition`, `Transform`, `Approval`, `Delay`, `Output`.

- Schema + dependency validation; max 20 nodes; delay capped.
- **Forbidden:** arbitrary JS / Shell / SQL / eval patterns in definitions.
- Sequential + limited condition branches; Delay is cooperative (re-tick).
- CapabilityCall always through Capability Gateway.

HTTP: `/v1/workflow/policy|definitions|runs|.../tick`.
