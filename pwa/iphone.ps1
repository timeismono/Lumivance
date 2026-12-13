param([ValidateSet('start','stop','status')]$Action='status')
$ErrorActionPreference='Stop'
$folder=Join-Path $env:LOCALAPPDATA 'LumivanceOwnerH01\iphone'
$entry=Join-Path $PSScriptRoot 'server.cjs'
$record=Join-Path $folder 'iphone.pid'
if(Test-Path $record){
  $proc=Get-CimInstance Win32_Process -Filter "ProcessId = $([int](Get-Content $record))"
  if($proc -and $proc.CommandLine.Contains($entry)){
    if($Action -eq 'status'){Write-Output "Running $($proc.ProcessId)";return}
    Stop-Process -Id $proc.ProcessId
  }
}
if($Action -ne 'start'){Write-Output 'Stopped';return}
$p=Start-Process node.exe -ArgumentList ('"'+$entry+'" 192.168.31.153') -WorkingDirectory $folder -WindowStyle Hidden -RedirectStandardOutput "$folder\iphone.log" -RedirectStandardError "$folder\iphone.err" -PassThru
Set-Content $record $p.Id
Start-Sleep -Seconds 2
if($p.HasExited){throw (Get-Content "$folder\iphone.err" -Raw)}
Get-Content "$folder\iphone.log"