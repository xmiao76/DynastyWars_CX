#requires -Version 7.0
# Offline runner tests: a local stub replaces Codex. No model or cloud call.
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$testRoot = Join-Path $repoRoot ('artifacts/loop-tests/' + [guid]::NewGuid().ToString('N') + '/fixture with spaces')
$mockBin = Join-Path $testRoot 'bin'
$utf8 = [Text.UTF8Encoding]::new($false)
$priorPath = $env:PATH
$priorOutcomes = $env:DW_LOOP_TEST_OUTCOMES
$priorFixture = $env:DW_LOOP_TEST_FIXTURE
$priorRouter = $env:DW_LOOP_ROUTER
$priorRoutes = $env:DW_LOOP_TEST_ROUTES
$priorCheck = $env:DW_LOOP_TEST_CHECK
$caseCount = 0

function Assert-True($condition, [string]$message) {
    if (-not $condition) { throw $message }
}
function Get-Calls {
    $callsFile = Join-Path $testRoot 'calls.jsonl'
    if (Test-Path -LiteralPath $callsFile) {
        return @(Get-Content -LiteralPath $callsFile | ForEach-Object { $_ | ConvertFrom-Json })
    }
    return @()
}
function Get-RouterCalls {
    $routerFile = Join-Path $testRoot 'router-calls.jsonl'
    if (Test-Path -LiteralPath $routerFile) {
        return @(Get-Content -LiteralPath $routerFile | Where-Object { $_ } | ForEach-Object { $_ | ConvertFrom-Json })
    }
    return @()
}
function Invoke-Case([string]$name, [string]$outcomes, [int]$expectedExit,
    [int]$expectedCalls, [string[]]$extraArgs = @(), [string]$route = '', [string]$check = '0') {
    $env:DW_LOOP_TEST_OUTCOMES = $outcomes
    $env:DW_LOOP_TEST_ROUTES = $route
    $env:DW_LOOP_TEST_CHECK = $check
    $callsFile = Join-Path $testRoot 'calls.jsonl'
    [IO.File]::WriteAllText($callsFile, '', $utf8)
    [IO.File]::WriteAllText((Join-Path $testRoot 'router-calls.jsonl'), '', $utf8)
    $output = & pwsh -NoLogo -NoProfile -File (Join-Path $testRoot 'scripts/run-loop.ps1') @extraArgs 2>&1
    $actualExit = $LASTEXITCODE
    Assert-True ($actualExit -eq $expectedExit) "$name exit $actualExit instead of $expectedExit : $output"
    $calls = @(Get-Calls)
    Assert-True ($calls.Count -eq $expectedCalls) "$name made $($calls.Count) calls instead of $expectedCalls"
    foreach ($call in $calls) {
        Assert-True ($call.argv[0] -eq 'exec') "$name did not use codex exec"
        Assert-True ($call.argv[2] -eq $testRoot) "$name lost the repository path"
        Assert-True ($call.argv -contains 'workspace-write') "$name lost the sandbox"
        Assert-True ($call.argv -contains 'approval_policy="never"') "$name lost noninteractive approval policy"
        Assert-True ($call.argv[-1] -eq '-') "$name did not use stdin"
    }
    Write-Host "PASS $name"
    $script:caseCount++
    return $calls
}

try {
    New-Item -ItemType Directory -Path $mockBin, (Join-Path $testRoot 'scripts'), (Join-Path $testRoot '.codex') -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'run-loop.ps1') -Destination (Join-Path $testRoot 'scripts/run-loop.ps1')
    foreach ($file in @('AGENTS.md', 'PROJECT.md', 'TASKS.md', 'PROGRESS.md')) {
        [IO.File]::WriteAllText((Join-Path $testRoot $file), 'Test fixture only.', $utf8)
    }
    foreach ($file in @('continue.md', 'loop.md', 'eval-loop.md', 'visual-review.md')) {
        [IO.File]::WriteAllText((Join-Path $testRoot ".codex/$file"), "Prompt $file — 中文", $utf8)
    }
    $mock = @'
$ErrorActionPreference = 'Stop'
$prompt = $input | Out-String
$fixture = $env:DW_LOOP_TEST_FIXTURE
$callsFile = Join-Path $fixture 'calls.jsonl'
$previousCalls = @(Get-Content -LiteralPath $callsFile).Count
$record = @{ argv = @($args); prompt = $prompt } | ConvertTo-Json -Compress
Add-Content -LiteralPath $callsFile -Value $record -Encoding utf8
$outcomes = $env:DW_LOOP_TEST_OUTCOMES.Split(',')
$outcome = $outcomes[[Math]::Min($previousCalls, $outcomes.Count - 1)]
if ($outcome -eq 'EXIT') { exit 7 }
if ($outcome -eq 'MISSING') { exit 0 }
$resultIndex = [Array]::IndexOf($args, '--output-last-message')
if ($resultIndex -lt 0) { throw 'No output file argument' }
$report = if ($outcome -eq 'INVALID') { 'Ambiguous report.' } else { "Fixture report.`nLOOP_RESULT: $outcome" }
[IO.File]::WriteAllText($args[$resultIndex + 1], $report, [Text.UTF8Encoding]::new($false))
exit 0
'@
    [IO.File]::WriteAllText((Join-Path $mockBin 'codex.ps1'), $mock, $utf8)
    $env:PATH = "$mockBin$([IO.Path]::PathSeparator)$priorPath"
    $env:DW_LOOP_TEST_FIXTURE = $testRoot
    $routerStub = @'
$ErrorActionPreference = 'Stop'
$fixture = $env:DW_LOOP_TEST_FIXTURE
$routerFile = Join-Path $fixture 'router-calls.jsonl'
$record = @{ argv = @($args) } | ConvertTo-Json -Compress
Add-Content -LiteralPath $routerFile -Value $record -Encoding utf8
$subcommand = $args[0]
if ($subcommand -eq 'decide') {
    $routes = $env:DW_LOOP_TEST_ROUTES
    if (-not $routes) {
        '{"phase":"consumer","taskId":"ART-99","slice":[],"captureRun":null,"mustBlock":false,"attempt":1,"reasons":["default stub route"]}'
        exit 0
    }
    if ($routes -eq 'EXIT') { exit 3 }
    if ($routes.StartsWith('RAW:')) { $routes.Substring(4); exit 0 }
    $decisions = @($routes | ConvertFrom-Json)
    $prior = @(Get-Content -LiteralPath $routerFile | Where-Object { $_ -match '"decide"' }).Count - 1
    $decisions[[Math]::Min($prior, $decisions.Count - 1)] | ConvertTo-Json -Compress
    exit 0
}
if ($subcommand -eq 'check') {
    $verdict = $env:DW_LOOP_TEST_CHECK
    if (-not $verdict) { $verdict = '0' }
    if ($verdict -ne '0') { Write-Output "Stub validation failed: $verdict" }
    exit ([int]($verdict.Split(':')[0]))
}
throw "Unknown router subcommand: $subcommand"
'@
    [IO.File]::WriteAllText((Join-Path $testRoot 'router-stub.ps1'), $routerStub, $utf8)
    $env:DW_LOOP_ROUTER = Join-Path $testRoot 'router-stub.ps1'
    $resolved = (Get-Command codex).Source
    Assert-True ($resolved -eq (Join-Path $mockBin 'codex.ps1')) 'Refusing to run: stub does not shadow the real Codex CLI.'

    $calls = @(Invoke-Case 'default is exactly one Auto iteration' 'COMPLETED' 0 1)
    Assert-True ($calls[0].prompt -match 'Prompt loop.md') 'Routed consumer prompt text was lost.'
    Assert-True ($calls[0].prompt -match 'ROUTING DECISION') 'Routing scope was not appended.'
    Assert-True ($calls[0].prompt -match 'ART-99') 'Routing decision task was lost.'
    $routerCalls = @(Get-RouterCalls)
    Assert-True ($routerCalls.Count -eq 2) 'Default iteration did not decide then validate.'
    Assert-True ($routerCalls[0].argv[0] -eq 'decide') 'Router decide was not first.'
    Assert-True ($routerCalls[1].argv[0] -eq 'check') 'Router check did not follow the iteration.'
    $null = Invoke-Case 'bounded repetition' 'IN_PROGRESS,COMPLETED' 0 2 @('-Iterations', '2')
    $null = Invoke-Case 'idle stops without spending remaining calls' 'IDLE' 0 1 @('-Iterations', '5')
    $null = Invoke-Case 'blocked stops' 'BLOCKED' 2 1 @('-Iterations', '5')
    $null = Invoke-Case 'regression stops' 'REGRESSION' 2 1 @('-Iterations', '5')
    $null = Invoke-Case 'CLI failure does not retry' 'EXIT' 1 1 @('-Iterations', '5')
    $null = Invoke-Case 'missing report does not retry' 'MISSING' 1 1 @('-Iterations', '5')
    $null = Invoke-Case 'ambiguous result does not retry' 'INVALID' 1 1 @('-Iterations', '5')
    $calls = @(Invoke-Case 'model and profile forwarding' 'COMPLETED' 0 1 @('-Mode', 'Consumer', '-Model', 'test-model', '-Profile', 'compatible'))
    Assert-True ($calls[0].argv -contains 'test-model') 'Model not forwarded.'
    Assert-True ($calls[0].argv -contains 'compatible') 'Profile not forwarded.'
    Assert-True ($calls[0].prompt -match 'Prompt loop.md') 'Consumer prompt not selected.'
    $calls = @(Invoke-Case 'local provider and producer forwarding' 'COMPLETED' 0 1 @('-Mode', 'Producer', '-Model', 'test-local', '-LocalProvider', 'ollama'))
    Assert-True ($calls[0].argv -contains '--oss') 'OSS flag missing.'
    Assert-True ($calls[0].argv -contains 'ollama') 'Local provider not forwarded.'
    Assert-True ($calls[0].prompt -match 'eval-loop.md') 'Producer prompt not selected.'
    $calls = @(Invoke-Case 'auto routes pending review to a fresh reviewer prompt' 'COMPLETED' 0 1 @() '[{"phase":"review","taskId":"ART-7","slice":["case-1"],"captureRun":"run-9","mustBlock":false,"attempt":null,"reasons":["stub review"]}]')
    Assert-True ($calls[0].prompt -match 'visual-review.md') 'Reviewer prompt not selected.'
    Assert-True ($calls[0].prompt -match 'ART-7') 'Review task was lost.'
    Assert-True ($calls[0].prompt -match 'run-9') 'Review evidence run was lost.'
    $calls = @(Invoke-Case 'reviewer overrides apply to review calls only' 'IN_PROGRESS,COMPLETED' 0 2 @('-Iterations', '2', '-Model', 'base-model', '-ReviewerModel', 'review-model') '[{"phase":"review","taskId":"ART-7","slice":[],"captureRun":null,"mustBlock":false,"attempt":null,"reasons":["r"]}, {"phase":"consumer","taskId":"ART-8","slice":[],"captureRun":null,"mustBlock":false,"attempt":1,"reasons":["c"]}]')
    Assert-True ($calls[0].argv -contains 'review-model') 'Reviewer model missing on review call.'
    Assert-True (-not ($calls[0].argv -contains 'base-model')) 'Base model leaked into review call.'
    Assert-True ($calls[1].argv -contains 'base-model') 'Base model missing on consumer call.'
    Assert-True (-not ($calls[1].argv -contains 'review-model')) 'Reviewer model leaked into consumer call.'
    $calls = @(Invoke-Case 'reviewer inherits base selection when overrides omitted' 'COMPLETED' 0 1 @('-Model', 'base-model') '[{"phase":"review","taskId":"ART-7","slice":[],"captureRun":null,"mustBlock":false,"attempt":null,"reasons":["r"]}]')
    Assert-True ($calls[0].argv -contains 'base-model') 'Review call did not inherit base model.'
    $calls = @(Invoke-Case 'explicit reviewer mode uses the review prompt' 'COMPLETED' 0 1 @('-Mode', 'Reviewer'))
    Assert-True ($calls[0].prompt -match 'visual-review.md') 'Explicit reviewer prompt not selected.'
    $reviewerRouter = @(Get-RouterCalls)
    Assert-True (($reviewerRouter | Where-Object { $_.argv[0] -eq 'decide' }).Count -eq 0) 'Explicit mode should not route.'
    Assert-True (($reviewerRouter | Where-Object { $_.argv[0] -eq 'check' }).Count -eq 1) 'Explicit mode skipped validation.'
    $calls = @(Invoke-Case 'producer-audit routes to the producer prompt with its slice' 'COMPLETED' 0 1 @() '[{"phase":"producer-audit","taskId":null,"slice":["audit-case-3"],"captureRun":null,"mustBlock":false,"attempt":null,"reasons":["r"]}]')
    Assert-True ($calls[0].prompt -match 'eval-loop.md') 'Audit prompt not selected.'
    Assert-True ($calls[0].prompt -match 'audit-case-3') 'Audit slice was lost.'
    $null = Invoke-Case 'reviewer provider conflict rejected' 'COMPLETED' 1 0 @('-ReviewerModel', 'm', '-ReviewerLocalProvider', 'ollama', '-ReviewerProfile', 'compatible')
    Assert-True (@(Get-RouterCalls).Count -eq 0) 'Rejected run still consulted the router.'
    $null = Invoke-Case 'reviewer local provider requires reviewer model' 'COMPLETED' 1 0 @('-ReviewerLocalProvider', 'ollama')
    $null = Invoke-Case 'router failure stops before any model call' 'COMPLETED' 1 0 @() 'EXIT'
    $null = Invoke-Case 'router invalid JSON stops before any model call' 'COMPLETED' 1 0 @() 'RAW:not-json{'
    $null = Invoke-Case 'unknown router phase stops before any model call' 'COMPLETED' 1 0 @() '[{"phase":"wizard","taskId":null,"slice":[],"captureRun":null,"mustBlock":false,"attempt":null,"reasons":[]}]'
    $null = Invoke-Case 'validator rejection stops without another call' 'COMPLETED' 1 1 @('-Iterations', '5') '' '1:stub rejection'
    $null = Invoke-Case 'local provider requires model' 'COMPLETED' 1 0 @('-LocalProvider', 'ollama')
    $null = Invoke-Case 'conflicting providers rejected' 'COMPLETED' 1 0 @('-Model', 'test', '-LocalProvider', 'ollama', '-Profile', 'compatible')
    $null = Invoke-Case 'dry run makes no model call' 'COMPLETED' 0 0 @('-DryRun', '-Iterations', '5')
    Assert-True (@(Get-RouterCalls).Count -eq 0) 'Dry run consulted the router.'
    $lockPath = Join-Path $testRoot 'artifacts/loop/run.lock'
    $lock = [IO.File]::Open($lockPath, [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
    try {
        $null = Invoke-Case 'overlapping runner rejected' 'COMPLETED' 1 0
    } finally {
        $lock.Dispose()
    }
    $null = Invoke-Case 'released lock allows restart' 'COMPLETED' 0 1
    Write-Host "$caseCount offline runner tests passed."
} finally {
    $env:PATH = $priorPath
    $env:DW_LOOP_TEST_OUTCOMES = $priorOutcomes
    $env:DW_LOOP_TEST_FIXTURE = $priorFixture
    $env:DW_LOOP_ROUTER = $priorRouter
    $env:DW_LOOP_TEST_ROUTES = $priorRoutes
    $env:DW_LOOP_TEST_CHECK = $priorCheck
}
