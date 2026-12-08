# Lumivance

Android-first AI personal life companion. See `LUMIVANCE-PROJECT-SPEC.md`, `AGENTS.md`, and `ROADMAP.md`.

**Private repo:** https://github.com/timeismono/Lumivance

## Status

Engineering scaffold starts at **P04**. Product/architecture docs: P00–P03.

## Layout

- `android/` — Kotlin Compose app (scaffold; local SDK may be incomplete)
- `server/` — NestJS modular monolith (`GET /health`)
- `packages/contracts` — error codes + OpenAPI stub
- `packages/ui-schema` — generative UI stubs
- `packages/module-schema` — personal module stubs
- `infrastructure/` — Docker Compose (Postgres)
- `docs/` — specifications and phase reports

## Quick start (server)

```powershell
cd D:\Lumivance\server
npm ci
npm test
npm run start
# GET http://127.0.0.1:3000/health
```

Copy `.env.example` to `.env` for local overrides. Never commit secrets.

## Android

Requires a populated Android SDK (`ANDROID_HOME`) and Android Studio. See `docs/setup/LOCAL-WINDOWS.md`.
