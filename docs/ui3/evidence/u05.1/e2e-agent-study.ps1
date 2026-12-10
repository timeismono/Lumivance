$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:3000'
$guest = Invoke-RestMethod -Method POST -Uri "$base/v1/identity/guest" -ContentType 'application/json; charset=utf-8' -Body ([System.Text.Encoding]::UTF8.GetBytes('{}'))
$token = if ($guest.accessToken) { $guest.accessToken } else { $guest.tokens.accessToken }
$h = @{ Authorization = "Bearer $token"; 'Content-Type' = 'application/json; charset=utf-8' }
Write-Output "guest=$($guest.userId)"

$goalJson = '{"goal":"帮我制定未来七天的学习计划，每天安排两个小时学习 Java。","includeWrite":true}'
$run = Invoke-RestMethod -Method POST -Uri "$base/v1/agent/runs/from-goal" -Headers $h -Body ([System.Text.Encoding]::UTF8.GetBytes($goalJson))
$run | ConvertTo-Json -Depth 10 | Set-Content "$PSScriptRoot\agent-study-create.json" -Encoding UTF8
Write-Output "RUN=$($run.id) STATUS=$($run.status) STEPS=$($run.steps.Count)"

$t = Invoke-RestMethod -Method POST -Uri "$base/v1/agent/runs/$($run.id)/tick" -Headers $h -Body ([System.Text.Encoding]::UTF8.GetBytes('{}'))
$guard = 0
while ($t.status -eq 'AWAITING_APPROVAL' -and $guard -lt 12) {
  $guard++
  $need = $t.steps | Where-Object { $_.status -eq 'needs_approval' } | Select-Object -First 1
  if (-not $need) { break }
  $params = @{}
  $need.params.PSObject.Properties | ForEach-Object { $params[$_.Name] = $_.Value }
  $issueObj = @{ capabilityId = [string]$need.capabilityId; params = $params }
  $issueJson = ($issueObj | ConvertTo-Json -Depth 8 -Compress)
  $issued = Invoke-RestMethod -Method POST -Uri "$base/v1/gateway/approvals" -Headers $h -Body ([System.Text.Encoding]::UTF8.GetBytes($issueJson))
  $tickJson = (@{ approvalToken = [string]$issued.approvalToken } | ConvertTo-Json -Compress)
  $t = Invoke-RestMethod -Method POST -Uri "$base/v1/agent/runs/$($run.id)/tick" -Headers $h -Body ([System.Text.Encoding]::UTF8.GetBytes($tickJson))
  Write-Output "LOOP$guard=$($t.status) cap=$($need.capabilityId)"
}
$t | ConvertTo-Json -Depth 10 | Set-Content "$PSScriptRoot\agent-study-final.json" -Encoding UTF8
$todos = Invoke-RestMethod -Uri "$base/v1/gateway/todos" -Headers @{ Authorization = "Bearer $token" }
$todos | ConvertTo-Json -Depth 6 | Set-Content "$PSScriptRoot\agent-study-todos.json" -Encoding UTF8
Write-Output "FINAL=$($t.status) TODOS=$($todos.items.Count)"
