# Coordinate replay only for isolated MuMu user10 at 1080x1920; not a full E2E.
param([string]$Serial = '127.0.0.1:16384')
$ErrorActionPreference = 'Stop'
$liAdb = (Get-Command adb).Source
$liOut = Join-Path $PSScriptRoot '..\docs\liquid-interaction-4.3\evidence\android'
New-Item -ItemType Directory -Force $liOut | Out-Null
if ((& $liAdb -s $Serial shell am get-current-user).Trim() -ne '10') { throw 'Use isolated QA user10 only' }
function Tap([int]$x,[int]$y) { & $liAdb -s $Serial shell input tap $x $y }
function Capture([string]$name) {
  & $liAdb -s $Serial shell uiautomator dump /data/local/tmp/li43-idle.xml | Out-Null
  & $liAdb -s $Serial shell screencap -p /data/local/tmp/li43-frame.png
  & $liAdb -s $Serial pull /data/local/tmp/li43-frame.png (Join-Path $liOut "$name.png") | Out-Null
  Write-Output "CAPTURE $name (ADB replay + UI idle observation; visually review screenshot)"
}
& $liAdb -s $Serial shell dumpsys gfxinfo com.lumivance.app reset | Out-Null
$liRecording = Start-Process -FilePath $liAdb -WindowStyle Hidden -PassThru -ArgumentList @('-s',$Serial,'shell','screenrecord','--time-limit','45','/data/local/tmp/li43-interaction.mp4')
Tap 185 1855; Capture '01-today'
Tap 365 1855; Capture '02-life'
Tap 320 575; Capture '03-card-open'
& $liAdb -s $Serial shell input keyevent 4; Capture '04-card-return'
Tap 540 1855; Capture '05-assistant'
Tap 720 1855; Capture '06-memory'
Tap 890 1855; Capture '07-me'
Tap 315 470; Capture '08-appearance'
& $liAdb -s $Serial shell input keyevent 4; Capture '09-me-return'
Tap 185 1855
& $liAdb -s $Serial shell input swipe 560 1550 560 650 350
Capture '10-today-scrolled'
Tap 365 1855; Tap 185 1855; Capture '11-scroll-restored'
& $liAdb -s $Serial shell dumpsys gfxinfo com.lumivance.app framestats | Tee-Object (Join-Path $liOut 'gfxinfo.txt') | Out-Null
Write-Output 'Finished coordinate replay. Screenrecord ends at 45 seconds; pull after process exits.'
$liRecording.WaitForExit()
& $liAdb -s $Serial pull /data/local/tmp/li43-interaction.mp4 (Join-Path $liOut 'interaction.mp4') | Out-Null
