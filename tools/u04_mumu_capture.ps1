param(
  [string]$Adb = 'D:\Program Files\Netease\MuMu Player 12\shell\adb.exe',
  [string]$Serial = '127.0.0.1:16384',
  [string]$OutDir = 'D:\Lumivance\docs\ui3\evidence\u04\android'
)

$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

function Adb { & $Adb -s $Serial @args }
function Shot([string]$name) {
  $remote = "/sdcard/Download/$name.png"
  Adb shell screencap -p $remote | Out-Null
  Adb pull $remote (Join-Path $OutDir "$name.png") | Out-Null
}
function Tap([int]$x, [int]$y) { Adb shell input tap $x $y | Out-Null; Start-Sleep -Milliseconds 800 }

Adb shell am force-stop com.lumivance.app | Out-Null
Start-Sleep 1
$sw = [Diagnostics.Stopwatch]::StartNew()
Adb shell am start -n com.lumivance.app/.hybrid.HybridActivity | Out-Null
Start-Sleep 4
$sw.Stop()
"$($sw.ElapsedMilliseconds)" | Set-Content (Join-Path $OutDir '..\cold-start-1.txt')

Shot 'today'
# Bottom nav approx for 1080x1920 Living shell
Tap 540 1840   # 助手
Start-Sleep 1
Shot 'assistant'
Tap 972 1840   # 我的
Start-Sleep 1
Shot 'me'
# Model center row — approximate mid list
Tap 540 980
Start-Sleep 1
Shot 'model-center'
# Back via me nav then voice from today orb area
Tap 108 1840   # 今天
Start-Sleep 1
Tap 540 720    # orb / prompt area
Start-Sleep 1
Shot 'voice-or-prompt'
Tap 540 1840
Start-Sleep 1
# Start screenrecord for short UI motion (no mic claim)
Adb shell screenrecord --time-limit 8 /sdcard/Download/u04-ui.mp4
Adb pull /sdcard/Download/u04-ui.mp4 (Join-Path $OutDir '..\u04-ui.mp4') | Out-Null

Write-Output 'u04 capture done'
Get-ChildItem $OutDir | Select-Object Name, Length
