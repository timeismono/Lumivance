$ErrorActionPreference = "Stop"
$adb = "C:\Android\Sdk\platform-tools\adb.exe"
$s = "127.0.0.1:16384"
$out = "D:\Lumivance\docs\ui3\evidence\u01\acceptance"
$apk = "D:\Lumivance\android\app\build\outputs\apk\debug\app-debug.apk"

function Shot([string]$name) {
  & $adb -s $s shell screencap -p /sdcard/lumi.png | Out-Null
  & $adb -s $s pull /sdcard/lumi.png "$out\$name" | Out-Null
  Write-Host "$name $((Get-Item "$out\$name").Length)"
}

function StartGallery([string]$theme, [string]$section, [bool]$hc = $false, [bool]$large = $false) {
  & $adb -s $s shell am force-stop com.lumivance.app | Out-Null
  $args = @(
    "shell", "am", "start", "-n", "com.lumivance.app/.DesignGalleryActivity",
    "--es", "theme", $theme, "--es", "section", $section
  )
  if ($hc) { $args += @("--ez", "highContrast", "true") }
  if ($large) { $args += @("--ez", "largePreview", "true") }
  & $adb -s $s @args | Out-Null
  Start-Sleep 3
}

Write-Host "BUILD"
Set-Location D:\Lumivance\android
& .\gradlew.bat :app:assembleDebug --no-daemon
if ($LASTEXITCODE -ne 0) { throw "assemble failed" }

Write-Host "INSTALL"
& $adb -s $s install -r $apk

& $adb -s $s shell wm size 1080x2400 | Out-Null
& $adb -s $s shell wm density 420 | Out-Null
& $adb -s $s shell settings put system accelerometer_rotation 0 | Out-Null
& $adb -s $s shell settings put system user_rotation 0 | Out-Null
& $adb -s $s shell settings put system font_scale 1.0 | Out-Null

StartGallery "light" "theme"
Shot "01-gallery-light.png"
StartGallery "dark" "theme"
Shot "02-gallery-dark.png"
StartGallery "light" "theme" -hc $true
Shot "03-gallery-hc.png"
& $adb -s $s shell settings put system font_scale 1.35 | Out-Null
StartGallery "light" "theme" -large $true
Shot "04-gallery-large.png"
& $adb -s $s shell settings put system font_scale 1.0 | Out-Null
StartGallery "light" "buttons"
Shot "05-buttons-fields.png"
StartGallery "light" "select"
Shot "06-switches-select.png"
StartGallery "light" "states"
Shot "07-surfaces-states.png"

& $adb -s $s shell am force-stop com.lumivance.app | Out-Null
& $adb -s $s shell am start -n com.lumivance.app/.MainActivity | Out-Null
Start-Sleep 4
Shot "08-app-today.png"

py -3 "$out\tap_nav.py" "助手"
Start-Sleep 2
Shot "09-app-assistant.png"

py -3 "$out\tap_nav.py" "我的"
Start-Sleep 2
Shot "10-app-me.png"

Write-Host "DONE"
Get-ChildItem $out -Filter "*.png" | Format-Table Name, Length -AutoSize
