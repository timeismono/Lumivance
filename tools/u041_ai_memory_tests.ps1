param([string]$Base = 'http://127.0.0.1:3000')
$ErrorActionPreference = 'Stop'
$out = 'D:\Lumivance\docs\ui3\evidence\u04.1'
New-Item -ItemType Directory -Force -Path $out | Out-Null

function Guest() {
  return Invoke-RestMethod -Method Post "$Base/v1/identity/guest" -ContentType 'application/json' -Body '{}'
}
function AuthHeaders($token) { @{ Authorization = "Bearer $token" } }

$g1 = Guest
$h1 = AuthHeaders $g1.accessToken
$sess = Invoke-RestMethod -Method Post "$Base/v1/chat/sessions" -Headers $h1 -ContentType 'application/json' -Body '{"title":"u041-multiturn"}'
$turns = @()
foreach ($q in @(
  '用一句话介绍你自己',
  '再给我一个关于周末家庭活动的简短建议',
  '请用大约200字说明如何安排家庭预算800元的周末（标明估算）'
)) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $r = Invoke-RestMethod -Method Post "$Base/v1/chat/sessions/$($sess.id)/messages" -Headers $h1 -ContentType 'application/json' -Body (@{ content = $q } | ConvertTo-Json)
  $sw.Stop()
  $turns += [pscustomobject]@{
    q = $q
    model = $r.model
    ms = $sw.ElapsedMilliseconds
    chars = ($r.message.content).Length
    promptTokens = $r.usage.promptTokens
    completionTokens = $r.usage.completionTokens
    totalTokens = $r.usage.totalTokens
  }
}
$turns | ConvertTo-Json -Depth 6 | Set-Content "$out\ai-multiturn.json" -Encoding utf8

# restore history
$restored = Invoke-RestMethod -Method Get "$Base/v1/chat/sessions/$($sess.id)" -Headers $h1
@{ messageCount = $restored.messages.Count; title = $restored.title } | ConvertTo-Json | Set-Content "$out\ai-history-restore.json" -Encoding utf8

# SSE short
$sess2 = Invoke-RestMethod -Method Post "$Base/v1/chat/sessions" -Headers $h1 -ContentType 'application/json' -Body '{"title":"u041-stream"}'
$sw = [Diagnostics.Stopwatch]::StartNew()
$stream = Invoke-WebRequest -Method Post -Uri "$Base/v1/chat/sessions/$($sess2.id)/messages/stream" -Headers $h1 -ContentType 'application/json' -Body (@{ content = '请只回复四个字：测试通过' } | ConvertTo-Json) -TimeoutSec 90
$sw.Stop()
$stream.Content | Set-Content "$out\ai-stream-short.txt" -Encoding utf8
"elapsedMs=$($sw.ElapsedMilliseconds)" | Set-Content "$out\ai-stream-latency.txt"
Select-String -Path "$out\ai-stream-short.txt" -Pattern '^event:' | ForEach-Object { $_.Line } | Set-Content "$out\ai-stream-events.txt"

# cancel: start stream async via .NET HttpClient then cancel
$sessC = Invoke-RestMethod -Method Post "$Base/v1/chat/sessions" -Headers $h1 -ContentType 'application/json' -Body '{"title":"u041-cancel"}'
$reqId = [guid]::NewGuid().ToString()
$cancelResult = $null
try {
  $handler = [System.Net.Http.HttpClientHandler]::new()
  $client = [System.Net.Http.HttpClient]::new($handler)
  $client.Timeout = [TimeSpan]::FromSeconds(60)
  $client.DefaultRequestHeaders.Authorization = [System.Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer', $g1.accessToken)
  $content = [System.Net.Http.StringContent]::new((@{ content = '请输出一首很长的中文诗，不少于三十行。'; requestId = $reqId } | ConvertTo-Json), [Text.Encoding]::UTF8, 'application/json')
  $task = $client.PostAsync("$Base/v1/chat/sessions/$($sessC.id)/messages/stream", $content)
  Start-Sleep -Milliseconds 800
  $cancelResult = Invoke-RestMethod -Method Post "$Base/v1/chat/requests/$reqId/cancel" -Headers $h1
  Start-Sleep -Milliseconds 500
  $client.CancelPendingRequests()
  $client.Dispose()
} catch {
  $cancelResult = @{ error = $_.Exception.Message; prior = $cancelResult }
}
$cancelResult | ConvertTo-Json -Depth 5 | Set-Content "$out\ai-cancel.json" -Encoding utf8

# weekend + study
$sess3 = Invoke-RestMethod -Method Post "$Base/v1/chat/sessions" -Headers $h1 -ContentType 'application/json' -Body '{"title":"u041-weekend"}'
$week = Invoke-WebRequest -Method Post -Uri "$Base/v1/chat/sessions/$($sess3.id)/messages/stream" -Headers $h1 -ContentType 'application/json' -Body (@{ content = '帮我安排这个周末的家庭活动，预算800元。' } | ConvertTo-Json) -TimeoutSec 120
$week.Content | Set-Content "$out\genui-weekend-stream.txt" -Encoding utf8
Select-String -Path "$out\genui-weekend-stream.txt" -Pattern '^event:' | ForEach-Object { $_.Line } | Set-Content "$out\genui-weekend-events.txt"

$sess4 = Invoke-RestMethod -Method Post "$Base/v1/chat/sessions" -Headers $h1 -ContentType 'application/json' -Body '{"title":"u041-study"}'
$study = Invoke-RestMethod -Method Post "$Base/v1/chat/sessions/$($sess4.id)/messages" -Headers $h1 -ContentType 'application/json' -Body (@{ content = '帮我制定未来七天的学习计划。' } | ConvertTo-Json)
$study | ConvertTo-Json -Depth 12 | Set-Content "$out\genui-study.json" -Encoding utf8

# invalid schema
$val2 = Invoke-RestMethod -Method Post "$Base/v1/ui/validate" -ContentType 'application/json' -Body (@{ schemaVersion = '9.9.9'; components = @(@{ id='x'; type='EvilScript'; props=@{ text='x' } }) } | ConvertTo-Json -Depth 8)
$val2 | ConvertTo-Json -Depth 8 | Set-Content "$out\genui-invalid-schema.json" -Encoding utf8

# memory isolation
$a = Guest; $b = Guest
$ha = AuthHeaders $a.accessToken; $hb = AuthHeaders $b.accessToken
Invoke-RestMethod -Method Patch "$Base/v1/memory/settings" -Headers $ha -ContentType 'application/json' -Body '{"enabled":true}' | Out-Null
$mem = Invoke-RestMethod -Method Post "$Base/v1/memory" -Headers $ha -ContentType 'application/json' -Body (@{ content = '我喜欢周末徒步，预算偏好八百元'; purpose = 'preference'; sensitivity = 'low' } | ConvertTo-Json)
$ctxA = Invoke-RestMethod -Method Post "$Base/v1/ai/context/preview" -Headers $ha -ContentType 'application/json' -Body (@{ messages = @(@{ role='user'; content='周末去哪玩' }); auth = @{ memoryEnabled = $true } } | ConvertTo-Json -Depth 5)
$ctxB = Invoke-RestMethod -Method Post "$Base/v1/ai/context/preview" -Headers $hb -ContentType 'application/json' -Body (@{ messages = @(@{ role='user'; content='周末去哪玩' }); auth = @{ memoryEnabled = $true } } | ConvertTo-Json -Depth 5)
Invoke-RestMethod -Method Patch "$Base/v1/memory/settings" -Headers $ha -ContentType 'application/json' -Body '{"enabled":false}' | Out-Null
Invoke-RestMethod -Method Delete "$Base/v1/memory/$($mem.id)" -Headers $ha | Out-Null
$ctxA2 = Invoke-RestMethod -Method Post "$Base/v1/ai/context/preview" -Headers $ha -ContentType 'application/json' -Body (@{ messages = @(@{ role='user'; content='周末去哪玩' }); auth = @{ memoryEnabled = $true } } | ConvertTo-Json -Depth 5)
$aCount = @($ctxA.used | Where-Object { $_.kind -eq 'personal_memory' }).Count
$bCount = @($ctxB.used | Where-Object { $_.kind -eq 'personal_memory' }).Count
$aAfter = @($ctxA2.used | Where-Object { $_.kind -eq 'personal_memory' }).Count
@{
  accountA_userId = $a.userId
  accountB_userId = $b.userId
  memoryId = $mem.id
  ctxA_personal_memory = $aCount
  ctxB_personal_memory = $bCount
  ctxA_after_delete = $aAfter
  isolation_pass = (($bCount -eq 0) -and ($aAfter -eq 0) -and ($aCount -ge 1))
} | ConvertTo-Json | Set-Content "$out\memory-isolation.json" -Encoding utf8

# SSRF
try {
  Invoke-RestMethod -Method Post "$Base/v1/ai/center/providers" -Headers $h1 -ContentType 'application/json' -Body (@{ kind='openai_compatible'; label='evil'; baseUrl='https://192.168.1.10/v1'; apiKey='x' } | ConvertTo-Json) | ConvertTo-Json | Set-Content "$out\ssrf-reject.txt"
} catch {
  ($_.ErrorDetails.Message, $_.Exception.Message -join "`n") | Set-Content "$out\ssrf-reject.txt" -Encoding utf8
}

Invoke-RestMethod "$Base/v1/ai/center/usage" -Headers $h1 | ConvertTo-Json -Depth 6 | Set-Content "$out\usage.json" -Encoding utf8
Invoke-RestMethod -Method Post "$Base/v1/ai/ping" | ConvertTo-Json | Set-Content "$out\ai-ping.json" -Encoding utf8

# multimodal honest status
try {
  $mm = Invoke-RestMethod -Method Post "$Base/v1/ai/multimodal/vision/understand" -ContentType 'application/json' -Body '{"imageUrl":"https://example.com/x.png","prompt":"what"}'
} catch { $mm = $_.ErrorDetails.Message }
$mm | ConvertTo-Json -Depth 6 | Set-Content "$out\multimodal-vision.json" -Encoding utf8
try {
  $img = Invoke-RestMethod -Method Post "$Base/v1/ai/multimodal/images/generations" -ContentType 'application/json' -Body '{"prompt":"a cat"}'
} catch { $img = $_.ErrorDetails.Message }
$img | ConvertTo-Json -Depth 6 | Set-Content "$out\multimodal-imagegen.json" -Encoding utf8

Write-Output 'u041 tests done'
Get-ChildItem $out -File | Select-Object Name,Length | Format-Table -AutoSize
