# Set the built-in (system default) AI model key in server/.env.
#
# Preferred usage (key is typed/pasted at a masked prompt, so it never
# appears in the command line, shell history, or a chat window):
#   powershell -File scripts\set-ai-key.ps1
#
# Existing entries in server/.env (DATABASE_URL, IDENTITY_PEPPER, ...) are
# preserved; only the LUMIVANCE_AI_* entries below are updated.
param(
  [string]$ApiKey,
  [string]$BaseUrl = "https://token.love-study.cn/v1",
  [string]$DefaultModel = "MiniMax-M3.1-Flash"
)

$ErrorActionPreference = "Stop"

if (-not $ApiKey) {
  $secure = Read-Host "Paste the new API key (input is hidden)" -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    $ApiKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
} else {
  Write-Warning "Passing -ApiKey puts the key in shell history. Prefer running without arguments and pasting at the hidden prompt."
}

$ApiKey = $ApiKey.Trim()
if (-not $ApiKey -or $ApiKey -match '\s') {
  throw "API key is empty or contains whitespace; nothing was written."
}

$envPath = Join-Path $PSScriptRoot "..\server\.env"

$managed = [ordered]@{
  "LUMIVANCE_INTERNAL_MODEL_ENABLED" = "true"
  "LUMIVANCE_AI_BASE_URL"            = $BaseUrl
  "LUMIVANCE_AI_API_KEY"             = $ApiKey
  "LUMIVANCE_AI_DEFAULT_MODEL"       = $DefaultModel
  "LUMIVANCE_AI_MODELS"              = "MiniMax-M3.1-Flash,MiniMax-M4,GLM-5.3,GLM-5.3-FLASH,GLM-5.4,deepseek-v4.1-flash,kimi-k3.1-pro"
}
# Only added when absent, so an existing local setup is never clobbered.
$defaultsIfAbsent = [ordered]@{
  "NODE_ENV"          = "development"
  "PORT"              = "3000"
  "ENABLE_DEV_ROUTES" = "true"
}

$lines = @()
if (Test-Path $envPath) {
  $lines = @(Get-Content -Path $envPath -Encoding utf8)
}

$seen = @{}
$out = New-Object System.Collections.Generic.List[string]
foreach ($line in $lines) {
  if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=') {
    $name = $Matches[1]
    if ($managed.Contains($name)) {
      if (-not $seen.ContainsKey($name)) {
        $out.Add("$name=$($managed[$name])")
        $seen[$name] = $true
      }
      continue
    }
    $seen[$name] = $true
  }
  $out.Add($line)
}
foreach ($name in $managed.Keys) {
  if (-not $seen.ContainsKey($name)) { $out.Add("$name=$($managed[$name])") }
}
foreach ($name in $defaultsIfAbsent.Keys) {
  if (-not $seen.ContainsKey($name)) { $out.Add("$name=$($defaultsIfAbsent[$name])") }
}

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[IO.File]::WriteAllText($envPath, (($out -join "`r`n") + "`r`n"), $utf8NoBom)

Write-Host "Wrote server/.env (gitignored, existing entries preserved)."
Write-Host "Restart the server, then probe with:"
Write-Host "  Invoke-RestMethod -Method Post http://127.0.0.1:3000/v1/ai/ping"
