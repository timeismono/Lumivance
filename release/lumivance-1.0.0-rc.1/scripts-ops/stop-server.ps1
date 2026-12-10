# Stop process listening on port 3000
$ErrorActionPreference = "Continue"
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue |
  ForEach-Object {
    Write-Host "Stopping PID $($_.OwningProcess)"
    Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue
  }
Write-Host "Done. Postgres left running (stop separately if needed)."
