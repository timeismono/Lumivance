# Install Lumivance local ASR engine (faster-whisper) on Windows.
# One command:  powershell -File scripts\install-asr.ps1
# Optional:     -Model base   (smaller/faster, weaker Chinese)
#               -Model medium (better Chinese, larger/slower)
#               -Mirror       (pip + model download via China mirrors)
# Pure ASCII on purpose: Windows PowerShell 5.1 mangles UTF-8 without BOM.
param(
  [string]$Model = "small",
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

Write-Host "Installing faster-whisper (one time)..."
if ($Mirror) {
  & $python -m pip install --upgrade faster-whisper "av>=11,<19" -i https://pypi.tuna.tsinghua.edu.cn/simple
} else {
  & $python -m pip install --upgrade faster-whisper "av>=11,<19"
}
if ($LASTEXITCODE -ne 0) {
  Write-Host "pip install failed. For network issues retry with -Mirror: powershell -File scripts\install-asr.ps1 -Mirror" -ForegroundColor Red
  exit 1
}

if ($Mirror) { $env:HF_ENDPOINT = "https://hf-mirror.com" }
Write-Host "Downloading speech model $Model (a few hundred MB once, offline after)..."
& $python -c "from faster_whisper import WhisperModel; WhisperModel('$Model', device='cpu', compute_type='int8'); print('model ready')"
if ($LASTEXITCODE -ne 0) {
  Write-Host "Model download failed. For network issues retry with -Mirror: powershell -File scripts\install-asr.ps1 -Mirror" -ForegroundColor Red
  exit 1
}

# Pin the exact interpreter we installed into, so the server spawns the
# same Python even when only the py launcher is on PATH. Update only the
# ASR lines in server/.env, keep everything else (API key etc.) intact.
$exe = (& $python -c "import sys; print(sys.executable)").Trim() -replace "\\", "/"
$envPath = Join-Path $PSScriptRoot "..\server\.env"
$lines = @()
if (Test-Path $envPath) { $lines = @(Get-Content $envPath) }
$lines = @($lines | Where-Object { $_ -notmatch "^\s*LUMIVANCE_ASR_(PYTHON|LOCAL_MODEL)\s*=" })
$lines += "LUMIVANCE_ASR_PYTHON=$exe"
$lines += "LUMIVANCE_ASR_LOCAL_MODEL=$Model"
Set-Content -Path $envPath -Value $lines -Encoding ASCII
Write-Host "Wrote LUMIVANCE_ASR_PYTHON and LUMIVANCE_ASR_LOCAL_MODEL to server/.env"

Write-Host ""
Write-Host "Local speech recognition ready. Restart the Lumivance server, then use the phone voice page." -ForegroundColor Green
