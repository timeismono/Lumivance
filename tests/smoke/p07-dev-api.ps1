param(
  [string]$BaseUrl = "http://127.0.0.1:3000"
)

$ErrorActionPreference = "Stop"

$health = Invoke-RestMethod -Uri "$BaseUrl/health" -Headers @{ "x-request-id" = "p07-health" }
if ($health.status -ne "ok") { throw "health failed" }

$echo = Invoke-RestMethod -Uri "$BaseUrl/v1/dev/echo" -Headers @{ "x-request-id" = "p07-echo" }
if (-not $echo.ok) { throw "echo failed" }

$record = Invoke-RestMethod -Method Post -Uri "$BaseUrl/v1/dev/records" `
  -Headers @{ "x-request-id" = "p07-record"; "content-type" = "application/json" } `
  -Body '{"note":"p07-smoke"}'

if (-not $record.id) { throw "record missing id" }
Write-Host "P07_SMOKE_OK store=$($record.store) id=$($record.id) echo=$($echo.requestId)"
