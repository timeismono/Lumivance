# Lumivance one-step update: pull, build, install, adb reverse.
# Pure ASCII on purpose: Windows PowerShell 5.1 misreads BOM-less UTF-8.
# Usage (from anywhere, PowerShell):
#   powershell -File D:\Lumivance\scripts\update-app.ps1
#   powershell -File D:\Lumivance\scripts\update-app.ps1 -RestartServer
#   powershell -File D:\Lumivance\scripts\update-app.ps1 -SkipTests
param(
  [switch]$SkipTests,
  [switch]$RestartServer,
  [switch]$BuildOnly,
  [string]$Branch = "feature/g03-orbit-cinematic-4.2",
  # Install target serial. Default: the only physical phone; emulators
  # (MuMu 127.0.0.1:16384 etc.) are ignored when a real phone is present,
  # so leaving MuMu open no longer breaks the install after the build.
  [string]$Serial = ""
)

$ErrorActionPreference = "Stop"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
Write-Host "Lumivance root: $Root"

function Invoke-Step {
  param([string]$Name, [scriptblock]$Body)
  Write-Host ""
  Write-Host "== $Name =="
  & $Body
  if ($LASTEXITCODE -ne 0) { throw "$Name failed (exit $LASTEXITCODE). Fix the error above, then re-run this script." }
}

# Fail fast before a long build if the phone is not connected.
if (-not $BuildOnly) {
  if (-not (Get-Command adb -ErrorAction SilentlyContinue)) {
    throw "adb not found in PATH. Open the terminal where adb worked before, then re-run."
  }
  # PS 5.1 + ErrorActionPreference Stop turns native stderr (e.g. adb daemon
  # startup lines) into a terminating error when redirected; relax briefly.
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  $devices = & adb devices 2>&1 | Out-String
  $ErrorActionPreference = $prevEap
  $ready = @()
  foreach ($line in ($devices -split "`r?`n")) {
    if ($line -match "^(\S+)\tdevice\s*$") { $ready += $Matches[1] }
  }
  if ($ready.Count -eq 0) {
    Write-Host $devices
    throw "No phone in 'device' state. Plug in USB, unlock the screen, allow USB debugging, then re-run. (Use -BuildOnly to build without a phone.)"
  }
  if ($Serial) {
    if ($ready -notcontains $Serial) {
      Write-Host $devices
      throw "Serial '$Serial' is not in 'device' state. Connected: $($ready -join ', ')"
    }
  } else {
    $physical = @($ready | Where-Object { $_ -notmatch "^(127\.0\.0\.1:\d+|emulator-\d+)$" })
    if ($physical.Count -eq 1) {
      $Serial = $physical[0]
      $ignored = @($ready | Where-Object { $_ -ne $Serial })
      if ($ignored.Count -gt 0) {
        Write-Host "Ignoring emulator(s): $($ignored -join ', ')"
      }
    } elseif ($physical.Count -gt 1) {
      throw "More than one physical phone connected: $($physical -join ', '). Re-run with -Serial <serial> to pick one."
    } elseif ($ready.Count -eq 1) {
      $Serial = $ready[0]
    } else {
      throw "Only emulators connected: $($ready -join ', '). Re-run with -Serial <serial> to pick one, or plug in the phone."
    }
  }
  Write-Host "Install target: $Serial"
}

$currentBranch = (git -C $Root rev-parse --abbrev-ref HEAD).Trim()
if ($currentBranch -ne $Branch) {
  throw "Current branch is '$currentBranch', expected '$Branch'. Run: git -C $Root checkout $Branch"
}
Invoke-Step "git pull" { git -C $Root pull origin $Branch }

$AndroidDir = Join-Path $Root "android"
Push-Location $AndroidDir
try {
  if ($SkipTests) {
    Invoke-Step "gradle assembleDebug" { & .\gradlew.bat :app:assembleDebug }
  } else {
    Invoke-Step "gradle assembleDebug + unit tests" { & .\gradlew.bat :app:assembleDebug :app:testDebugUnitTest }
  }
} finally {
  Pop-Location
}

if (-not $BuildOnly) {
  $Apk = Join-Path $AndroidDir "app\build\outputs\apk\debug\app-debug.apk"
  Invoke-Step "adb install" { adb -s $Serial install -r $Apk }
  Invoke-Step "adb reverse tcp:3000" { adb -s $Serial reverse tcp:3000 tcp:3000 }
}

if ($RestartServer) {
  Write-Host ""
  Write-Host "== restart server (new window) =="
  & powershell -File (Join-Path $Root "scripts\ops\stop-server.ps1")
  $startScript = Join-Path $Root "scripts\ops\start-server.ps1"
  Start-Process powershell -ArgumentList @("-NoExit", "-File", "`"$startScript`"")
  $ok = $false
  # Up to 120s: start-server may first rebuild the server after a pull.
  for ($i = 0; $i -lt 120; $i++) {
    Start-Sleep -Seconds 1
    try {
      $health = Invoke-RestMethod "http://127.0.0.1:3000/health" -TimeoutSec 2
      if ($health.status -eq "ok") { $ok = $true; break }
    } catch { }
  }
  if ($ok) {
    Write-Host "Server health: ok (database ok = $($health.database.ok))"
  } else {
    Write-Host "Server did not answer /health within 120s. Check the new server window for errors."
  }
}

Write-Host ""
Write-Host "Done. Open Lumivance on the phone and test."
if (-not $RestartServer) {
  Write-Host "Note: server was NOT restarted. If this update changed server code, re-run with -RestartServer."
}
