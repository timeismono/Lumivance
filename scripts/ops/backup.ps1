# Backup Postgres + critical file stores into release/backups/<stamp>
param(
  [string]$OutRoot = (Join-Path $PSScriptRoot "..\..\release\backups")
)
$ErrorActionPreference = "Stop"
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dest = Join-Path $OutRoot "lumivance-$stamp"
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$pgDump = "C:\pgsql\bin\pg_dump.exe"
$dbUrl = $env:DATABASE_URL
if (-not $dbUrl) {
  # Common local default from .env patterns — override via DATABASE_URL
  $dbUrl = "postgres://lumivance:lumivance@127.0.0.1:5432/lumivance_dev"
}
if (Test-Path $pgDump) {
  $sql = Join-Path $dest "postgres.dump.sql"
  Write-Host "pg_dump -> $sql"
  & $pgDump $dbUrl -f $sql
} else {
  "pg_dump missing" | Set-Content (Join-Path $dest "POSTGRES_SKIPPED.txt")
}

$serverData = Join-Path $PSScriptRoot "..\..\server\data" | Resolve-Path -ErrorAction SilentlyContinue
if ($serverData) {
  Copy-Item -Recurse -Force $serverData (Join-Path $dest "server-data")
}

@"
created=$stamp
databaseUrlRedacted=yes
includes=postgres.sql(if available),server/data (gateway idempotency, personal-config, experience, modules files)
"@ | Set-Content (Join-Path $dest "MANIFEST.txt")
Write-Host "Backup complete: $dest"
Write-Output $dest
