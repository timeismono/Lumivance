param([string]$Base = "http://127.0.0.1:3000")
$ErrorActionPreference = "Continue"
$ok = $true
try {
  $r = Invoke-WebRequest -Uri "$Base/v1/experience/policy" -UseBasicParsing -TimeoutSec 5
  Write-Host "experience/policy => $($r.StatusCode)"
} catch {
  Write-Host "FAIL experience/policy: $($_.Exception.Message)"
  $ok = $false
}
try {
  $tcp = Test-NetConnection -ComputerName 127.0.0.1 -Port 5432 -WarningAction SilentlyContinue
  Write-Host "postgres:5432 => $($tcp.TcpTestSucceeded)"
  if (-not $tcp.TcpTestSucceeded) { $ok = $false }
} catch { $ok = $false }
if ($ok) { Write-Host "HEALTH OK"; exit 0 } else { Write-Host "HEALTH FAIL"; exit 1 }
