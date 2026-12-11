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
  Write-Host "未找到 Python。请先安装 Python 3.10+（https://www.python.org/downloads/，勾选 Add to PATH），再重跑本脚本。" -ForegroundColor Red
  exit 1
}
Write-Host "使用 $python ："
& $python --version

Write-Host "安装 faster-whisper（只需一次）..."
& $python -m pip install --upgrade faster-whisper
if ($LASTEXITCODE -ne 0) { throw "pip install faster-whisper 失败" }

if ($Mirror) { $env:HF_ENDPOINT = "https://hf-mirror.com" }
Write-Host "下载语音模型 $Model（首次约几百 MB，之后离线可用）..."
& $python -c "from faster_whisper import WhisperModel; WhisperModel('$Model', device='cpu', compute_type='int8'); print('model ready')"
if ($LASTEXITCODE -ne 0) {
  Write-Host "模型下载失败。若是网络问题，加 -Mirror 重试：powershell -File scripts\install-asr.ps1 -Mirror" -ForegroundColor Red
  exit 1
}

Write-Host ""
Write-Host "本机语音识别已就绪。重启 Lumivance 服务端后，手机语音页即可说话转写（录音不出本机、零额度）。" -ForegroundColor Green
if ($Model -ne "small") {
  Write-Host "注意：你选了 $Model 模型，请在 server/.env 加一行 LUMIVANCE_ASR_LOCAL_MODEL=$Model"
}
