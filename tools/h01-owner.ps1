param([ValidateSet('start','stop','status')][string]$Action='status', [string]$Phone)
$ErrorActionPreference='Stop'
$owner=Join-Path $env:LOCALAPPDATA 'LumivanceOwnerH01'
$launcher=Join-Path $PSScriptRoot 'h01-owner.cjs'
$pidFile=Join-Path $owner 'server.pid'
$pgDir=Join-Path $owner 'db'
$running=$null
if(Test-Path $pidFile){
    $number=[int](Get-Content $pidFile)
    $running=Get-CimInstance Win32_Process -Filter "ProcessId=$number" | Where-Object {
        $_.Name -eq 'node.exe' -and $_.CommandLine.Contains($launcher)
    }
}
if ($Action -eq 'stop') {
    if ($running) { Stop-Process -Id $running.ProcessId }
    if (Test-Path "$pgDir/postmaster.pid") { pg_ctl -D $pgDir stop -m fast }
    return
}
if ($Action -eq 'start') {
    if ($Phone -and ($Phone -notmatch '^192\.168\.(31|150)\.([1-9][0-9]{0,2})$' -or [int]$Matches[2] -gt 254)) {
        throw 'Use a phone address on one of the configured LANs.'
    }
    if (-not (Test-Path "$pgDir/postmaster.pid")) {
        pg_ctl -D $pgDir -l "$owner/pg.log" -o '-p 55474 -h 127.0.0.1' start
        if ($LASTEXITCODE) { throw 'PostgreSQL failed to start' }
    }
    if ($running) { Stop-Process -Id $running.ProcessId }
    $arguments=@(('"' + $launcher + '"'), 'D:/Lumivance/server/.env')
    if ($Phone) { $arguments+=$Phone }
    $proc=Start-Process node -ArgumentList $arguments -WorkingDirectory $owner -WindowStyle Hidden -PassThru -RedirectStandardOutput "$owner/owner.log" -RedirectStandardError "$owner/error.log"
    $proc.Id | Set-Content $pidFile
    for ($i=0; $i -lt 60; $i++) {
        if($proc.HasExited){throw 'Server exited. Check local error.log.'}
        if(Select-String -Path "$owner/owner.log" -Pattern 'Owner service ready' -Quiet){break}
        Start-Sleep -Milliseconds 500
    }
} elseif (-not $running) { throw 'Owner service stopped' }
pg_isready -h 127.0.0.1 -p 55474 -U lumiowner -d postgres
if($LASTEXITCODE){throw 'PostgreSQL unavailable'}
Select-String -Path "$owner/owner.log" -Pattern 'Owner service ready|Owner TLS ready' | ForEach-Object {$_.Line}
curl.exe --noproxy "*" --max-time 5 -s -o NUL -w "Identity API HTTP %{http_code} (401 expected without session)" http://127.0.0.1:3017/v1/identity/me
