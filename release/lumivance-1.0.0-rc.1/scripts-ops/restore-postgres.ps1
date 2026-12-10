# Restore SQL dump into ISOLATED database only. Never run against unknown production DBs.
param(
  [Parameter(Mandatory = $true)][string]$SqlFile,
  [string]$DatabaseUrl = $env:DATABASE_URL
)
$ErrorActionPreference = "Stop"
if (-not (Test-Path $SqlFile)) { throw "SQL file not found: $SqlFile" }
if (-not $DatabaseUrl) { throw "Set DATABASE_URL to an isolated database" }
if ($DatabaseUrl -notmatch "127\.0\.0\.1|localhost") {
  throw "Refusing restore to non-localhost URL without explicit LOCAL_OVERRIDE=1"
}
$psql = "C:\pgsql\bin\psql.exe"
if (-not (Test-Path $psql)) { throw "psql not found" }
Write-Host "Restoring $SqlFile ..."
& $psql $DatabaseUrl -f $SqlFile
Write-Host "Restore finished. Verify with health-check.ps1"
