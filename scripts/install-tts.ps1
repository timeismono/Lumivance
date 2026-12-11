# Install Lumivance server-side TTS engine (edge-tts) on Windows.
# One command:  powershell -File scripts\install-tts.ps1
# Optional:     -Voice zh-CN-YunxiNeural  (default zh-CN-XiaoxiaoNeural)
#               -Mirror                   (pip via China mirror)
# Pure ASCII on purpose: Windows PowerShell 5.1 mangles UTF-8 without BOM.
# Note: edge-tts speaks via the free Microsoft Edge speech service, so the
# reply text is sent to that service from this PC. No API key or quota.
param(
  [string]$Voice = "zh-CN-XiaoxiaoNeural",
  [switch]$Mirror
)

$ErrorActionPreference = "Stop"

$python = $null
foreach ($candidate in @("python", "py")) {
  $cmd = Get-Command $candidate -ErrorAction SilentlyContinue
  if (-not $cmd) { continue }
  # Skip the Microsoft Store stub (WindowsApps\python.exe opens the Store).
  if ($cmd.Source -like "*\WindowsApps\*") { continue }
  $python = $candidate
  break
}
if (-not $python) {
  Write-Host "Python not found. Install Python 3.10+ (https://www.python.org/downloads/, check Add to PATH), then rerun." -ForegroundColor Red
  exit 1
}
Write-Host "Using $python :"
& $python --version
if ($LASTEXITCODE -ne 0) { throw "Python at $python does not run" }

Write-Host "Installing edge-tts (one time)..."
if ($Mirror) {
  & $python -m pip install --upgrade edge-tts -i https://pypi.tuna.tsinghua.edu.cn/simple
} else {
  & $python -m pip install --upgrade edge-tts
}
if ($LASTEXITCODE -ne 0) {
  Write-Host "pip install failed. For network issues retry with -Mirror: powershell -File scripts\install-tts.ps1 -Mirror" -ForegroundColor Red
  exit 1
}

& $python -c "import edge_tts; print('edge-tts ready')"
if ($LASTEXITCODE -ne 0) { throw "edge-tts import failed after install" }

# Pin the exact interpreter + voice in server/.env, keep other lines
# (API key, ASR settings) intact.
$exe = (& $python -c "import sys; print(sys.executable)").Trim() -replace "\\", "/"
if (-not $exe -or -not (Test-Path $exe)) {
  Write-Host "Could not resolve a real Python executable path (got: '$exe'). Reinstall Python with Add to PATH, then rerun." -ForegroundColor Red
  exit 1
}
Write-Host "Pinning interpreter: $exe"
$envPath = Join-Path $PSScriptRoot "..\server\.env"
$lines = @()
if (Test-Path $envPath) { $lines = @(Get-Content $envPath) }
$lines = @($lines | Where-Object { $_ -notmatch "^\s*LUMIVANCE_TTS_(PYTHON|VOICE)\s*=" })
$lines += "LUMIVANCE_TTS_PYTHON=$exe"
$lines += "LUMIVANCE_TTS_VOICE=$Voice"
Set-Content -Path $envPath -Value $lines -Encoding ASCII
Write-Host "Wrote LUMIVANCE_TTS_PYTHON and LUMIVANCE_TTS_VOICE to server/.env"

Write-Host ""
Write-Host "Server TTS ready. Restart the Lumivance server, then voice replies will be spoken even without a phone TTS engine." -ForegroundColor Green
