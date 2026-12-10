# U05 Security

Inherits I04 / U02 / U03 / U04.1 constraints. `paymentsEnabled=false`, `NO_GO_PUBLIC`.

| Threat | Control |
|---|---|
| Prompt injection → tool abuse | Gateway allowlist + approval bind |
| Malicious module schema | `validateModuleManifest` + forbidden keys |
| Illegal UI schema | Trusted components only |
| Unauthorized capability | Unknown/disallowed denied |
| Cross-account module/data | spaceId isolation |
| Arbitrary code in workflow/module | Pattern reject + no eval |
| Approval replay / param tamper | single-use token + params hash |
| Workflow infinite | max nodes / cooperative delay |
| Automation storm | miss = once then advance |
| Permission expand | reconfirm |
| API key / Native Bridge | prior HostBridge whitelist; unchanged |

Production decisions are trusted business layer — **not** model compliance.
