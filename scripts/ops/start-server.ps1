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
# Say up front whether the built-in AI model is configured, so a missing
# key is caught in this window instead of as a vague error on the phone.
# Only key NAMES are checked; values are never printed.
$envFile = Join-Path $ServerDir ".env"
$envNames = @{}
if (Test-Path $envFile) {
  foreach ($line in (Get-Content $envFile)) {
    if ($line -match "^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+?)\s*$") {
      $envNames[$Matches[1]] = $Matches[2]
    }
  }
}
function Test-EnvSet([string]$Name) {
  if ($envNames.ContainsKey($Name) -and $envNames[$Name]) { return $true }
  $v = [Environment]::GetEnvironmentVariable($Name)
  return [bool]($v -and $v.Trim())
}
$modelEnabled = ($envNames["LUMIVANCE_INTERNAL_MODEL_ENABLED"] -eq "true") -or
  ([Environment]::GetEnvironmentVariable("LUMIVANCE_INTERNAL_MODEL_ENABLED") -eq "true")
if ($modelEnabled -and (Test-EnvSet "LUMIVANCE_AI_BASE_URL") -and (Test-EnvSet "LUMIVANCE_AI_API_KEY")) {
  Write-Host "AI model: configured (key hidden)."
} else {
  Write-Host "WARNING: AI model NOT configured - chat/voice will fail on the phone." -ForegroundColor Yellow
  Write-Host "Fix: powershell -File D:\Lumivance\scripts\set-ai-key.ps1  then restart this server."
}
Write-Host "Starting Nest on :3000 ..."
node dist\main.js
