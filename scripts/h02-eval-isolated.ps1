# H02.2 real-model eval on an isolated h02 server instance.
# Why: port 3017 is the iPhone PWA server (old h01 build). Restarting or
# killing it breaks iPhone access, and evaluating against it proves
# nothing about h02. This script starts the current checkout's server on
# its own port (default 3018) with its own data dir under server/.local,
# runs the eval (which preflights that the intent engine answers), then
# stops only the process it started. 3017 is never touched.
# The AI key stays in server/.env; this script never reads or prints it.
param([int]$Port = 3018)
$ErrorActionPreference = "Stop"
$Root = Split-Path $PSScriptRoot -Parent
$Server = Join-Path $Root "server"
Set-Location $Root

$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) {
  Write-Host "Port $Port is already in use (PID $($busy[0].OwningProcess)). Not killing anything."
  Write-Host "Re-run with another port, e.g. powershell -File .\scripts\h02-eval-isolated.ps1 -Port 3019"
  exit 1
}

# Build if dist is missing or older than the newest server source.
$distMain = Join-Path $Server "dist\main.js"
$needBuild = -not (Test-Path $distMain)
if (-not $needBuild) {
  $distTime = (Get-Item $distMain).LastWriteTime
  $newestSrc = Get-ChildItem -Path (Join-Path $Server "src") -Recurse -Filter "*.ts" |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($newestSrc -and $newestSrc.LastWriteTime -gt $distTime) { $needBuild = $true }
}
if ($needBuild) {
  Write-Host "Building server (dist missing or stale)..."
  Push-Location $Server
  try {
    if (-not (Test-Path "node_modules")) { npm ci }
    # Clean first: nest deleteOutDir removes dist, and with incremental
    # tsc a surviving *.tsbuildinfo makes the compiler emit nothing at
    # all (build "succeeds", dist/main.js missing). Removing dist and
    # every tsbuildinfo forces a full emit. Real entry is dist/main.js:
    # tsconfig.build.json rootDir=./src, outDir=./dist, sourceRoot=src.
    if (Test-Path "dist") { Remove-Item "dist" -Recurse -Force }
    Get-ChildItem -Filter "*.tsbuildinfo" -ErrorAction SilentlyContinue |
      Remove-Item -Force
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Server build failed" }
  } finally { Pop-Location }
}

# Relative paths only from here on: PS 5.1 Start-Process mangles non-ASCII
# absolute paths (owner checkout lives under a Chinese user directory), so
# node must never receive one. PS location is $Root (Set-Location above).
$RunDir = "server\.local\h02-eval-run"
New-Item -ItemType Directory -Force -Path $RunDir | Out-Null
$OutLog = "$RunDir\server-out.log"
$ErrLog = "$RunDir\server-err.log"
if (-not (Test-Path "server\dist\main.js")) {
  Write-Host "server/dist/main.js missing after build. dist contents:"
  if (Test-Path "server\dist") {
    Get-ChildItem "server\dist" | Select-Object -First 20 Name |
      ForEach-Object { Write-Host "  $($_.Name)" }
    Get-ChildItem "server\dist" -Recurse -Filter "main.js" |
      ForEach-Object { Write-Host "  found main.js: $($_.FullName)" }
  } else {
    Write-Host "  (no dist directory at all)"
  }
  throw "server/dist/main.js missing after build"
}

$oldPort = $env:PORT
$oldData = $env:LUMIVANCE_DATA_DIR
$env:PORT = "$Port"
$env:LUMIVANCE_DATA_DIR = "data"
$proc = $null
try {
  # WorkingDirectory is the isolated run dir, so file stores land in
  # .local\h02-eval-run\data, not in the live server\data. server\.env is
  # still found: main.ts loads it relative to dist, not the cwd. The PORT
  # set above wins over .env because dotenv does not override the process.
  $proc = Start-Process -FilePath "node" -ArgumentList "..\..\dist\main.js" `
    -WorkingDirectory $RunDir -PassThru -WindowStyle Hidden `
    -RedirectStandardOutput $OutLog -RedirectStandardError $ErrLog
  Write-Host "Started isolated h02 server PID $($proc.Id) on port $Port, waiting for /health..."
  $healthy = $false
  for ($i = 0; $i -lt 60; $i++) {
    if ($proc.HasExited) { break }
    try {
      $r = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/health" -TimeoutSec 2 -UseBasicParsing
      if ($r.StatusCode -eq 200) { $healthy = $true; break }
    } catch { Start-Sleep 1 }
  }
  if (-not $healthy) {
    Write-Host "Server did not become healthy. Last log lines:"
    if (Test-Path $ErrLog) { Get-Content $ErrLog -Tail 20 }
    if (Test-Path $OutLog) { Get-Content $OutLog -Tail 20 }
    exit 1
  }
  Write-Host "Healthy. Running eval against http://127.0.0.1:$Port ..."
  node "scripts\h02-eval.mjs" --base "http://127.0.0.1:$Port"
  $code = $LASTEXITCODE
  if ($code -ne 0) {
    Write-Host "Eval exited with code $code. Server log tail:"
    if (Test-Path $ErrLog) { Get-Content $ErrLog -Tail 20 }
  }
  exit $code
} finally {
  if ($proc -and -not $proc.HasExited) {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
    Write-Host "Stopped isolated server PID $($proc.Id). Port 3017 was not touched."
  }
  $env:PORT = $oldPort
  $env:LUMIVANCE_DATA_DIR = $oldData
}
