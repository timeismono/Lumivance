param(
  [Parameter(Mandatory = $true)]
  [string]$ApiKey,
  [string]$BaseUrl = "https://token.love-study.cn/v1",
  [string]$DefaultModel = "MiniMax-M3.1-Flash"
)

$ErrorActionPreference = "Stop"
$envPath = Join-Path $PSScriptRoot "..\server\.env"
@"
NODE_ENV=development
PORT=3000
ENABLE_DEV_ROUTES=true
LUMIVANCE_INTERNAL_MODEL_ENABLED=true
LUMIVANCE_AI_BASE_URL=$BaseUrl
LUMIVANCE_AI_API_KEY=$ApiKey
LUMIVANCE_AI_DEFAULT_MODEL=$DefaultModel
LUMIVANCE_AI_MODELS=MiniMax-M3.1-Flash,MiniMax-M4,GLM-5.3,GLM-5.3-FLASH,GLM-5.4,deepseek-v4.1-flash,kimi-k3.1-pro
"@ | Set-Content -Encoding utf8 $envPath

Write-Host "Wrote server/.env (gitignored)."
Write-Host "Probe with:"
Write-Host "  cd D:\Lumivance\server; npm run start:prod"
Write-Host "  Invoke-RestMethod -Method Post http://127.0.0.1:3000/v1/ai/ping"
