# infrastructure

Local Docker Compose for development databases.

```powershell
docker compose -f infrastructure/docker-compose.yml up -d
docker compose -f infrastructure/docker-compose.yml ps
```

P03 note: Docker was not installed on the probe machine; this file is prepared for when Docker Desktop is available. Do not expose Postgres publicly.
