param([ValidateSet('start','stop','status','revoke')]$Action='status')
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
if($Action -eq 'revoke'){
  # Rotate pairing + install secrets and drop the guest session. Old QR/link dies.
  $rng=[System.Security.Cryptography.RandomNumberGenerator]::Create()
  foreach($name in 'pair','install'){
    $bytes=New-Object byte[] 24; $rng.GetBytes($bytes)
    Set-Content (Join-Path $folder $name) ([Convert]::ToBase64String($bytes).Replace('+','-').Replace('/','_').TrimEnd('='))
  }
  Remove-Item (Join-Path $folder 'guest.bin') -ErrorAction SilentlyContinue
  Remove-Item (Join-Path $folder 'pair-expires') -ErrorAction SilentlyContinue
  Write-Output 'Revoked. Pairing rotated, guest session cleared. Re-pair the iPhone before start.'
  return
}
if($Action -ne 'start'){Write-Output 'Stopped';return}
$p=Start-Process node.exe -ArgumentList ('"'+$entry+'" 192.168.31.153') -WorkingDirectory $folder -WindowStyle Hidden -RedirectStandardOutput "$folder\iphone.log" -RedirectStandardError "$folder\iphone.err" -PassThru
Set-Content $record $p.Id
Start-Sleep -Seconds 2
if($p.HasExited){throw (Get-Content "$folder\iphone.err" -Raw)}
Get-Content "$folder\iphone.log"