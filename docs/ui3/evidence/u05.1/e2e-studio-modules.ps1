$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:3000'
$guest = Invoke-RestMethod -Method POST -Uri "$base/v1/identity/guest" -ContentType 'application/json' -Body '{}'
$token = if ($guest.accessToken) { $guest.accessToken } else { $guest.tokens.accessToken }
$h = @{ Authorization = "Bearer $token" }

function Propose-Install($req, $name) {
  $studio = Invoke-RestMethod -Method POST -Uri "$base/v1/studio/propose-ai" -Headers $h -ContentType 'application/json' -Body (@{ requirement = $req } | ConvertTo-Json)
  $studio | ConvertTo-Json -Depth 12 | Set-Content "$PSScriptRoot\studio-$name-propose.json"
  Write-Output "$name SRC=$($studio.generationSource) CID=$($studio.candidateId) OK=$($studio.ok)"
  if (-not $studio.candidateId) { return $null }
  $inst = Invoke-RestMethod -Method POST -Uri "$base/v1/studio/candidates/$($studio.candidateId)/install-test" -Headers $h -ContentType 'application/json' -Body '{}'
  $inst | ConvertTo-Json -Depth 8 | Set-Content "$PSScriptRoot\studio-$name-install.json"
  $mid = $studio.candidate.id
  return @{ mid = $mid; candidate = $studio.candidate; cid = $studio.candidateId }
}

$fish = Propose-Install '帮我创建一个私人钓鱼记录功能，可以记录地点、日期、鱼种、重量、照片，以及每月累计鱼获。' 'fishing'
$tea = Propose-Install '帮我管理家中的茶叶库存，记录茶叶品种、购买价格、剩余重量、冲泡次数和个人评价。' 'tea'
$randReq = "帮我做一个家庭绿植养护本，记录植物名称、浇水日期、光照偏好、健康评分和备注。"
$randReq | Set-Content "$PSScriptRoot\studio-random-requirement.txt"
$rand = Propose-Install $randReq 'random'

if ($fish -and $fish.mid) {
  $rec = Invoke-RestMethod -Method POST -Uri "$base/v1/modules/$($fish.mid)/records" -Headers $h -ContentType 'application/json' -Body (@{ values = @{ location = '西湖边'; species = '鲫鱼'; weight = 0.45; date = '2026-12-10' } } | ConvertTo-Json)
  $rec | ConvertTo-Json -Depth 6 | Set-Content "$PSScriptRoot\module-fishing-record.json"
  $list = Invoke-RestMethod -Uri "$base/v1/modules/$($fish.mid)/records?env=test" -Headers $h
  $list | ConvertTo-Json -Depth 6 | Set-Content "$PSScriptRoot\module-fishing-list.json"
  Write-Output "FISH_RECORDS=$($list.items.Count)"

  # upgrade: add weather + bait
  $next = $fish.candidate
  $fields = @($next.fields) + @(@{ id = 'weather'; type = 'string' }, @{ id = 'bait'; type = 'string' })
  $nextObj = @{
    schemaVersion = $next.schemaVersion
    id = $next.id
    version = '0.0.2'
    displayName = $next.displayName
    fields = $fields
    actions = $next.actions
    storageNamespace = $next.storageNamespace
    testOnly = $true
    permissions = $next.permissions
    views = $next.views
  }
  $preview = Invoke-RestMethod -Method POST -Uri "$base/v1/modules/$($fish.mid)/upgrade/preview" -Headers $h -ContentType 'application/json' -Body (@{ manifest = $nextObj } | ConvertTo-Json -Depth 10)
  $preview | ConvertTo-Json -Depth 10 | Set-Content "$PSScriptRoot\module-fishing-upgrade-preview.json"
  $confirm = Invoke-RestMethod -Method POST -Uri "$base/v1/modules/$($fish.mid)/upgrade/confirm" -Headers $h -ContentType 'application/json' -Body (@{ manifest = $nextObj; confirmDestructive = $false; confirmPermissionExpansion = $true } | ConvertTo-Json -Depth 10)
  $confirm | ConvertTo-Json -Depth 10 | Set-Content "$PSScriptRoot\module-fishing-upgrade-confirm.json"
  Write-Output "UPGRADE_VER=$($confirm.module.manifest.version) MIG=$($confirm.migration.migrated)"
}

# automation
$auto = Invoke-RestMethod -Method POST -Uri "$base/v1/automation/seed" -Headers $h -ContentType 'application/json' -Body '{}'
$auto | ConvertTo-Json -Depth 6 | Set-Content "$PSScriptRoot\automation-seed.json"
foreach ($b in @('daily_life_brief','weekly_todo_summary','weekly_grocery_draft')) {
  $item = $auto.items | Where-Object { $_.builtin -eq $b } | Select-Object -First 1
  $ar = Invoke-RestMethod -Method POST -Uri "$base/v1/automation/$($item.id)/run" -Headers $h -ContentType 'application/json' -Body '{}'
  $ar | ConvertTo-Json -Depth 8 | Set-Content "$PSScriptRoot\automation-$b.json"
  Write-Output "AUTO $b = $($ar.status)"
}

# summary agent
$srun = Invoke-RestMethod -Method POST -Uri "$base/v1/agent/runs/from-goal" -Headers $h -ContentType 'application/json' -Body '{"goal":"总结我最近一周的待办完成情况","includeWrite":false}'
$st = Invoke-RestMethod -Method POST -Uri "$base/v1/agent/runs/$($srun.id)/tick" -Headers $h -ContentType 'application/json' -Body '{}'
$st | ConvertTo-Json -Depth 10 | Set-Content "$PSScriptRoot\agent-summary-final.json"
Write-Output "SUMMARY=$($st.status)"

# GenUI idempotent schedule
$params = @{ title = '周末家庭活动'; startAt = '2026-12-13T10:00:00.000Z'; idempotencyKey = 'u051-weekend-sched-v1' }
$iss = Invoke-RestMethod -Method POST -Uri "$base/v1/gateway/approvals" -Headers $h -ContentType 'application/json' -Body (@{ capabilityId = 'schedule.create'; params = $params } | ConvertTo-Json)
$ex1 = Invoke-RestMethod -Method POST -Uri "$base/v1/gateway/execute" -Headers $h -ContentType 'application/json' -Body (@{ capabilityId = 'schedule.create'; params = $params; approvalToken = $iss.approvalToken } | ConvertTo-Json)
$iss2 = Invoke-RestMethod -Method POST -Uri "$base/v1/gateway/approvals" -Headers $h -ContentType 'application/json' -Body (@{ capabilityId = 'schedule.create'; params = $params } | ConvertTo-Json)
$ex2 = Invoke-RestMethod -Method POST -Uri "$base/v1/gateway/execute" -Headers $h -ContentType 'application/json' -Body (@{ capabilityId = 'schedule.create'; params = $params; approvalToken = $iss2.approvalToken } | ConvertTo-Json)
@{ first = $ex1; second = $ex2 } | ConvertTo-Json -Depth 8 | Set-Content "$PSScriptRoot\genui-schedule-idempotent.json"
$sched = Invoke-RestMethod -Uri "$base/v1/gateway/schedules" -Headers $h
Write-Output "SCHED=$($sched.items.Count) IDEM2=$($ex2.idempotent)"

# security: forbidden capability
try {
  Invoke-RestMethod -Method POST -Uri "$base/v1/gateway/execute" -Headers $h -ContentType 'application/json' -Body '{"capabilityId":"shell.exec","params":{}}'
} catch {
  $_ | Out-String | Set-Content "$PSScriptRoot\security-shell-deny.txt"
  Write-Output 'SHELL_DENY=ok'
}
