# Install Lumivance local ASR engine (faster-whisper) on Windows.
# One command:  powershell -File scripts\install-asr.ps1
# Optional:     -Model base   (smaller/faster, weaker Chinese)
#               -Model medium (better Chinese, larger/slower)
#               -Mirror       (download model via hf-mirror.com)
param(
  [string]$Model = "small",
  [switch]$Mirror
)

$ErrorActionPreference = "Stop"

$python = $null
foreach ($candidate in @("python", "py")) {
  $cmd = Get-Command $candidate -ErrorAction SilentlyContinue
  if ($cmd) { $python = $candidate; break }
}
if (-not $python) {
  Write-Host "Python not found. Install Python 3.10+ (https://www.python.org/downloads/, check Add to PATH), then rerun." -ForegroundColor Red
  exit 1
}
Write-Host "Using $python :"
& $python --version

Write-Host "Installing faster-whisper (one time)..."
& $python -m pip install --upgrade faster-whisper
if ($LASTEXITCODE -ne 0) { throw "pip install faster-whisper failed" }

if ($Mirror) { $env:HF_ENDPOINT = "https://hf-mirror.com" }
Write-Host "Downloading speech model $Model (a few hundred MB once, offline after)..."
& $python -c "from faster_whisper import WhisperModel; WhisperModel('$Model', device='cpu', compute_type='int8'); print('model ready')"
if ($LASTEXITCODE -ne 0) {
  Write-Host "Model download failed. For network issues retry with -Mirror: powershell -File scripts\install-asr.ps1 -Mirror" -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "Local speech recognition ready. Restart the Lumivance server, then use the phone voice page." -ForegroundColor Green
if ($Model -ne "small") {
  Write-Host "Note: you picked model $Model; add LUMIVANCE_ASR_LOCAL_MODEL=$Model to server/.env"
}
