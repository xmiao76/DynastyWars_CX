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
function Invoke-Case([string]$name, [string]$outcomes, [int]$expectedExit,
    [int]$expectedCalls, [string[]]$extraArgs = @()) {
    $env:DW_LOOP_TEST_OUTCOMES = $outcomes
    $callsFile = Join-Path $testRoot 'calls.jsonl'
    [IO.File]::WriteAllText($callsFile, '', $utf8)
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
    foreach ($file in @('continue.md', 'loop.md', 'eval-loop.md')) {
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
    $resolved = (Get-Command codex).Source
    Assert-True ($resolved -eq (Join-Path $mockBin 'codex.ps1')) 'Refusing to run: stub does not shadow the real Codex CLI.'

    $calls = @(Invoke-Case 'default is exactly one Auto iteration' 'COMPLETED' 0 1)
    Assert-True ($calls[0].prompt -match 'continue.md — 中文') 'Prompt text or UTF-8 input was lost.'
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
    $null = Invoke-Case 'local provider requires model' 'COMPLETED' 1 0 @('-LocalProvider', 'ollama')
    $null = Invoke-Case 'conflicting providers rejected' 'COMPLETED' 1 0 @('-Model', 'test', '-LocalProvider', 'ollama', '-Profile', 'compatible')
    $null = Invoke-Case 'dry run makes no model call' 'COMPLETED' 0 0 @('-DryRun', '-Iterations', '5')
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
}
