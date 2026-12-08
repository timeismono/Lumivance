param(
  [string]$BaseUrl = "http://127.0.0.1:3000"
)

$ErrorActionPreference = "Stop"
$resp = Invoke-RestMethod -Uri "$BaseUrl/health" -Headers @{ "x-request-id" = "smoke-1" }
if ($resp.status -ne "ok") { throw "unexpected status: $($resp.status)" }
Write-Host "SMOKE_OK requestId=$($resp.requestId) service=$($resp.service)"
