# Module Schema Spec (U05-D/E)

`schemaVersion: 0.1.0`

## Field types

`string` `text` `number` `money` `boolean` `date` `time` `attachment` `image_ref` `file_ref` `enum` `multi_enum` `tags` `relation` `computed`

Forbidden keys on manifest/values: `script` `code` `js` `eval` `wasm` `expression` …

## Actions allowlist

`record.create|update|delete|list` `stats.rank`

## UI

Declarative `views[]` (`Dashboard`, `RecordList`, …). Trusted component registry only — **no raw HTML/JS injection** into WebView.

## Validation

`POST /v1/modules/validate` · `validateModuleManifest()`.
