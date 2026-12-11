# Lumivance server start (Windows local / internal test)
param(
  [string]$ServerDir = (Join-Path $PSScriptRoot "..\..\server" | Resolve-Path)
)
$ErrorActionPreference = "Stop"
Set-Location $ServerDir
$needBuild = -not (Test-Path "dist\main.js")
if (-not $needBuild) {
  $distTime = (Get-Item "dist\main.js").LastWriteTime
  $newestSrc = Get-ChildItem -Path "src" -Recurse -Filter "*.ts" |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($newestSrc -and $newestSrc.LastWriteTime -gt $distTime) { $needBuild = $true }
}
if ($needBuild) {
  Write-Host "Building server (source newer than dist)..."
  npm run build
  if ($LASTEXITCODE -ne 0) { throw "Server build failed" }
}
# Ensure Postgres if pg_ctl available
$pgCtl = "C:\pgsql\bin\pg_ctl.exe"
if (Test-Path $pgCtl) {
  $st = & $pgCtl status -D "C:\pgsql\data" 2>&1 | Out-String
  if ($st -match "no server running") {
    Write-Host "Starting PostgreSQL..."
    & $pgCtl start -D "C:\pgsql\data" -l "C:\pgsql\data\log-lumivance.txt" | Out-Null
    Start-Sleep 2
  }
}
Write-Host "Starting Nest on :3000 ..."
node dist\main.js
