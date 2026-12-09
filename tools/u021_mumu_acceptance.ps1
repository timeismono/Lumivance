# U02.1 MuMu acceptance automation — uses MuMu shell adb
$ErrorActionPreference='Continue'
$adb='D:\Program Files\Netease\MuMu Player 12\shell\adb.exe'
$dev='127.0.0.1:16384'
$out='D:\Lumivance\docs\ui3\evidence\u02.1'
New-Item -ItemType Directory -Force -Path $out,$out\android,$out\compare | Out-Null
$log="$out\automation.log"
function L($m){ $row="[$(Get-Date -Format o)] $m"; Add-Content $log $row; Write-Host $row }

function Adb{
  param([Parameter(ValueFromRemainingArguments=$true)][string[]]$AdbArgs)
  & $adb -s $dev @AdbArgs
}

function Cap($name){
  $remote="/sdcard/Download/u021-$name.png"
  $local="$out\android\$name.png"
  # Direct call — avoid $args automatic-variable clash and pipe corruption of PNG
  & $adb -s $dev shell screencap -p $remote 2>$null | Out-Null
  Start-Sleep -Milliseconds 200
  $pull = & $adb -s $dev pull $remote $local 2>&1 | Out-String
  if(-not (Test-Path $local) -or (Get-Item $local).Length -lt 1000){
    # fallback: exec-out via cmd binary redirect (PowerShell > corrupts PNG)
    $tmp = Join-Path $env:TEMP "u021-$name.png"
    cmd /c "`"$adb`" -s $dev exec-out screencap -p > `"$tmp`""
    if(Test-Path $tmp){ Copy-Item $tmp $local -Force }
  }
  $len = if(Test-Path $local){ (Get-Item $local).Length } else { 0 }
  L "shot $name bytes=$len"
}

function Wait($sec){ Start-Sleep -Seconds $sec }

function TapRatio($xr,$yr){
  $size = (Adb shell wm size) | Out-String
  $w=1080;$h=1920
  if($size -match '(\d+)x(\d+)'){ $w=[int]$Matches[1]; $h=[int]$Matches[2] }
  $x=[int]($w*$xr); $y=[int]($h*$yr)
  Adb shell input tap $x $y | Out-Null
  L "tap $x,$y ($xr,$yr) size=${w}x${h}"
}

function ForceStop(){ Adb shell am force-stop com.lumivance.app | Out-Null }

function StartIdentity($route,$extra){
  $args=@('shell','am','start','-n','com.lumivance.app/.identity.IdentityExperienceActivity','--ez','forceShow','true','--ez','stayOnIdentity','true')
  if($route){ $args += @('--es','route',$route) }
  if($extra){ $args += $extra }
  Adb @args | Out-Null
}

function StartHybrid(){
  Adb shell am start -n com.lumivance.app/.hybrid.HybridActivity | Out-Null
}

function EvalJs($js){
  # best-effort via am instrument not available; use input + intent extras primarily
}

L '=== U02.1 automation start ==='
Adb shell getprop ro.build.version.release
Adb shell dumpsys package com.lumivance.app | Select-String 'versionName|versionCode' | Select-Object -First 4 | ForEach-Object { L $_.Line }

# Network to host: 10.0.2.2 from emulator
L 'ping host api'
Adb shell "curl -s -m 3 http://10.0.2.2:3000/v1/identity/capabilities || wget -qO- http://10.0.2.2:3000/v1/identity/capabilities" 2>&1 | ForEach-Object { L $_ }

# --- Identity welcome / guest ---
ForceStop; Wait 1
StartIdentity 'welcome' @('--ez','resetOnboarding','true')
Wait 8
Cap '01-welcome'
# tap guest link approx mid-lower
TapRatio 0.5 0.78
Wait 2
Cap '02-welcome-after-tap'
# go guest route explicitly
ForceStop; Wait 0.5
StartIdentity 'guest' @('--ez','resetOnboarding','true')
Wait 5
Cap '03-guest'
# auto guest enter via debug extra if available
ForceStop; Wait 0.5
StartIdentity 'guest' @('--ez','resetOnboarding','true','--ez','autoGuest','true')
Wait 6
Cap '04-guest-enter'

# email login pages
ForceStop; Wait 0.5
StartIdentity 'email' @()
Wait 5
Cap '05-email'
ForceStop; Wait 0.5
StartIdentity 'methods' @()
Wait 4
Cap '06-methods'

# --- Hybrid five tabs ---
ForceStop; Wait 1
StartHybrid
Wait 8
Cap '10-today'
# bottom nav ratios for 5 columns (phone full screen)
TapRatio 0.30 0.93; Wait 3; Cap '11-life'
TapRatio 0.50 0.93; Wait 3; Cap '12-assistant'
TapRatio 0.70 0.93; Wait 3; Cap '13-memory'
TapRatio 0.90 0.93; Wait 3; Cap '14-me'

# Identity center from Me (tap identity row ~ mid)
TapRatio 0.5 0.42; Wait 4
Cap '15-identity-center-attempt'

# theme / a11y via Identity experience query or Hybrid appearance
ForceStop; Wait 0.5
StartHybrid
Wait 5
# open appearance via profile then settings - go profile tab then appearance route by restarting hybrid with intent extra if any
# Use Identity appearance? Use living go via shell? restart identity appearance
Adb shell am start -n com.lumivance.app/.hybrid.HybridActivity --es open appearance 2>$null | Out-Null
Wait 2
# fallback: identity appearance not in living; use Hybrid and tap Me then appearance
TapRatio 0.90 0.93; Wait 2
TapRatio 0.5 0.55; Wait 3
Cap '16-appearance-or-me'

# back key + scroll
Adb shell input keyevent 4 | Out-Null; Wait 1; Cap '17-after-back'
Adb shell input swipe 540 1400 540 600 300 | Out-Null; Wait 1; Cap '18-after-scroll'

# Keyboard: assistant + tap input
ForceStop; Wait 0.5
StartHybrid; Wait 6
TapRatio 0.50 0.93; Wait 3
TapRatio 0.5 0.88; Wait 2
Cap '19-assistant-keyboard'
Adb shell input text 'hello_lumi' | Out-Null; Wait 1
Cap '20-assistant-typed'
Adb shell input keyevent 4 | Out-Null; Wait 1

# dark / contrast / large / reduce via settings intents if Hybrid supports - use IdentityExperience theme extras
ForceStop; Wait 0.5
StartIdentity 'welcome' @('--es','theme','dark')
Wait 5; Cap '21-identity-dark'
ForceStop; Wait 0.5
StartIdentity 'welcome' @('--es','theme','contrast')
Wait 5; Cap '22-identity-contrast'
ForceStop; Wait 0.5
StartIdentity 'welcome' @('--ez','large','true')
Wait 5; Cap '23-identity-large'
ForceStop; Wait 0.5
StartIdentity 'welcome' @('--ez','reduce','true')
Wait 5; Cap '24-identity-reduce'

# Hybrid with experience flags via bridge hard - capture default hybrid again
ForceStop; Wait 0.5
StartHybrid; Wait 7; Cap '25-hybrid-final'

# Screenrecord short flow
Adb shell rm -f /sdcard/u021-flow.mp4 | Out-Null
Start-Process -FilePath $adb -ArgumentList @('-s',$dev,'shell','screenrecord','--time-limit','15','/sdcard/u021-flow.mp4') -WindowStyle Hidden
Wait 1
ForceStop; StartIdentity 'welcome' @('--ez','resetOnboarding','true'); Wait 4
StartHybrid; Wait 3
foreach($r in 0.1,0.3,0.5,0.7,0.9){ TapRatio $r 0.93; Wait 1.2 }
Wait 5
Adb pull /sdcard/u021-flow.mp4 "$out\u021-flow.mp4" | Out-Null
L "flow bytes=$((Get-Item $out\u021-flow.mp4 -ErrorAction SilentlyContinue).Length)"

L '=== automation done ==='
Get-ChildItem "$out\android" | Select-Object Name,Length | Format-Table | Out-String | ForEach-Object { L $_ }
