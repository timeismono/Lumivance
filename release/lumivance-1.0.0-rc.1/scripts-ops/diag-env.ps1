Write-Host "=== Lumivance env diag ==="
Write-Host "node: $(node -v)"
Write-Host "npm: $(npm -v)"
java -version 2>&1 | Select-Object -First 1
$adbCmd = Get-Command adb -ErrorAction SilentlyContinue
Write-Host "ADB: $(if ($adbCmd) { $adbCmd.Source } else { 'not in PATH' })"
Write-Host "pg_isready:"; & "C:\pgsql\bin\pg_isready.exe" -h 127.0.0.1 -p 5432 2>&1
if (Test-Path (Join-Path $PSScriptRoot "..\..\server\.env")) {
  Write-Host "server/.env present (contents not printed)"
} else {
  Write-Host "WARN: server/.env missing"
}
& (Join-Path $PSScriptRoot "health-check.ps1")
