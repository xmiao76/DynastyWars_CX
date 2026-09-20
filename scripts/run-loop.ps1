#requires -Version 7.0
[CmdletBinding()]
param(
    [ValidateSet('Auto', 'Consumer', 'Producer')][string]$Mode = 'Auto',
    [ValidateRange(1, 1000)][int]$Iterations = 1,
    [ValidateRange(0, 86400)][int]$IntervalSeconds = 0,
    [string]$Model,
    [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$Profile,
    [ValidateSet('ollama', 'lmstudio')][string]$LocalProvider,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$promptName = @{ Auto = 'continue.md'; Consumer = 'loop.md'; Producer = 'eval-loop.md' }[$Mode]
$promptPath = Join-Path $repoRoot ".codex/$promptName"
$required = @('AGENTS.md', 'PROJECT.md', 'TASKS.md', 'PROGRESS.md', ".codex/$promptName")
$runLock = $null
$previousEncoding = $OutputEncoding
$exitCode = 0
Push-Location -LiteralPath $repoRoot
try {
    foreach ($file in $required) {
        if (-not (Test-Path -LiteralPath (Join-Path $repoRoot $file) -PathType Leaf)) {
            throw "Missing required loop file: $file"
        }
    }
    if ($LocalProvider -and -not $Model) {
        throw '-LocalProvider requires -Model with an installed, tool-capable model ID.'
    }
    if ($LocalProvider -and $Profile) {
        throw 'Choose either -LocalProvider or -Profile for provider selection.'
    }
    $prompt = Get-Content -LiteralPath $promptPath -Raw -Encoding utf8
    # Stop instead of requesting elevated access during unattended runs.
    # Never fall back to full access or bypass approvals.
    $codexArgs = @('exec', '--cd', $repoRoot, '--sandbox', 'workspace-write',
        '--config', 'approval_policy="never"', '--color', 'never')
    if ($Model) { $codexArgs += @('--model', $Model) }
    if ($Profile) { $codexArgs += @('--profile', $Profile) }
    if ($LocalProvider) { $codexArgs += @('--oss', '--local-provider', $LocalProvider) }

    if ($DryRun) {
        Write-Output "Repository: $repoRoot"
        Write-Output "Mode: $Mode; iterations: $Iterations; interval: $IntervalSeconds seconds"
        Write-Output "Arguments: $($codexArgs | ConvertTo-Json -Compress)"
        Write-Output 'Each call also receives --output-last-message <unique local log> and stdin (-).'
        Write-Output "Prompt file: $promptPath"
        Write-Output $prompt
        return
    }

    $codexCommand = Get-Command codex -ErrorAction Stop
    $logDir = Join-Path $repoRoot 'artifacts/loop'
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
    # An OS-held handle prevents overlapping runners and releases after a crash.
    # The empty lock file can safely remain between runs.
    try {
        $runLock = [System.IO.File]::Open((Join-Path $logDir 'run.lock'),
            [System.IO.FileMode]::OpenOrCreate, [System.IO.FileAccess]::ReadWrite,
            [System.IO.FileShare]::None)
    } catch {
        throw 'Another loop runner holds artifacts/loop/run.lock, or the lock is inaccessible. Stop the other runner before retrying.'
    }
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
    for ($iteration = 1; $iteration -le $Iterations; $iteration++) {
        $runId = '{0}-{1}' -f (Get-Date -Format 'yyyyMMdd-HHmmss-fff'), ([guid]::NewGuid().ToString('N').Substring(0, 8))
        $resultPath = Join-Path $logDir "$runId.md"
        Write-Host "Loop iteration $iteration/$Iterations ($Mode). Final report: $resultPath"
        $callArgs = $codexArgs + @('--output-last-message', $resultPath, '-')
        $prompt | & $codexCommand.Source @callArgs
        if ($LASTEXITCODE -ne 0) {
            throw "Codex exited with code $LASTEXITCODE. No automatic retry; inspect the output before resuming."
        }
        if (-not (Test-Path -LiteralPath $resultPath -PathType Leaf)) {
            throw 'Codex produced no final report. Stopping instead of repeating an unknown outcome.'
        }
        $report = (Get-Content -LiteralPath $resultPath -Raw -Encoding utf8).Trim()
        if ($report -notmatch '(?:^|\r?\n)LOOP_RESULT: (COMPLETED|IN_PROGRESS|IDLE|BLOCKED|REGRESSION)$') {
            throw "Missing or invalid LOOP_RESULT in $resultPath. Review before resuming."
        }
        $result = $Matches[1]
        if ($result -in @('IDLE', 'BLOCKED', 'REGRESSION')) {
            Write-Host "Stopped: $result"
            if ($result -ne 'IDLE') { $exitCode = 2 }
            break
        }
        if ($iteration -lt $Iterations -and $IntervalSeconds -gt 0) {
            Write-Host "Waiting $IntervalSeconds seconds. Ctrl+C stops the runner."
            Start-Sleep -Seconds $IntervalSeconds
        }
    }
} catch {
    Write-Error -Message $_ -ErrorAction Continue
    $exitCode = 1
} finally {
    if ($null -ne $runLock) { $runLock.Dispose() }
    $OutputEncoding = $previousEncoding
    Pop-Location
}
exit $exitCode