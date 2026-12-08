# Lumivance · 本地运行手册（P07）

## Server

```powershell
cd D:\Lumivance\server
copy ..\.env.example .env   # first time; edit as needed
npm ci
npm run start:dev
```

Checks:

```powershell
curl http://127.0.0.1:3000/health
curl http://127.0.0.1:3000/v1/dev/echo -H "x-request-id: demo-1"
curl -X POST http://127.0.0.1:3000/v1/dev/records -H "content-type: application/json" -H "x-request-id: demo-2" -d "{\"note\":\"hello\"}"
```

- Without `DATABASE_URL` / Postgres: records use **memory** store (`store=memory`) — OK for HTTP wiring, **not** a durable DB proof.
- With Docker Postgres + migration applied: `store=postgres`.

## Android

Emulator → host loopback: `http://10.0.2.2:3000`  
Physical device → use LAN IP; never ship debug base URL in release.

Build requires populated Android SDK (`docs/setup/LOCAL-WINDOWS.md`).

## Safety

`ENABLE_DEV_ROUTES=false` or `NODE_ENV=production` disables `/v1/dev/*`.
