# Personal Module Engine (U05-D)

Official app core vs personal modules are separated. Personal modules cannot modify official source, Identity, Native Bridge, core ACL, or other users' modules.

## Identity

`moduleId` (`personal.*`), owner/space, version, manifest, fields, actions, permissions, storageNamespace, status (`test`/`active`/`disabled`).

## Runtime

- Install / list / disable / uninstall (data retained unless `deleteData=1`)
- CRUD records via modules API **or** `module.record.create` capability
- Test env vs prod env isolation
- Life page tile after install (shell + API)

## Data

Logical JSON schema validated server-side; JSON file / future Postgres JSONB — **AI never runs DDL**.
