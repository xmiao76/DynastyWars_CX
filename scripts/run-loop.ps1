#requires -Version 7.0
[CmdletBinding()]
param(
    [ValidateSet('Auto', 'Consumer', 'Producer', 'Reviewer')][string]$Mode = 'Auto',
    [ValidateRange(1, 1000)][int]$Iterations = 1,
    [ValidateRange(0, 86400)][int]$IntervalSeconds = 0,
    [string]$Model,
    [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$Profile,
    [ValidateSet('ollama', 'lmstudio')][string]$LocalProvider,
    [string]$ReviewerModel,
    [ValidatePattern('^[A-Za-z0-9_-]+$')][string]$ReviewerProfile,
    [ValidateSet('ollama', 'lmstudio')][string]$ReviewerLocalProvider,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
# Test hook: offline runner tests point DW_LOOP_ROUTER at a stub script.
# Real runs execute the TypeScript router through the project's tsx dependency.
function Invoke-Router([string[]]$routerArgs) {
    if ($env:DW_LOOP_ROUTER) { return & $env:DW_LOOP_ROUTER @routerArgs }
    return & npx tsx (Join-Path $repoRoot 'quality/ui/routing/cli.ts') @routerArgs
}
$promptName = @{ Auto = 'continue.md'; Consumer = 'loop.md'; Producer = 'eval-loop.md'; Reviewer = 'visual-review.md' }[$Mode]
$promptPath = Join-Path $repoRoot ".codex/$promptName"
$required = @('AGENTS.md', 'PROJECT.md', 'TASKS.md', 'PROGRESS.md', ".codex/$promptName")
if ($Mode -eq 'Auto') {
    # Auto routing can select any phase, so every prompt must exist up front.
    $required += @('.codex/loop.md', '.codex/eval-loop.md', '.codex/visual-review.md')
}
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
    if (-not $env:DW_LOOP_ROUTER -and -not (Test-Path -LiteralPath (Join-Path $repoRoot 'quality/ui/routing/cli.ts') -PathType Leaf)) {
        throw 'Missing required loop file: quality/ui/routing/cli.ts'
    }
    if ($LocalProvider -and -not $Model) {
        throw '-LocalProvider requires -Model with an installed, tool-capable model ID.'
    }
    if ($LocalProvider -and $Profile) {
        throw 'Choose either -LocalProvider or -Profile for provider selection.'
    }
    if ($ReviewerLocalProvider -and -not $ReviewerModel) {
        throw '-ReviewerLocalProvider requires -ReviewerModel with an installed, tool-capable model ID.'
    }
    if ($ReviewerLocalProvider -and $ReviewerProfile) {
        throw 'Choose either -ReviewerLocalProvider or -ReviewerProfile for reviewer provider selection.'
    }
    $prompt = Get-Content -LiteralPath $promptPath -Raw -Encoding utf8
    # Stop instead of requesting elevated access during unattended runs.
    # Never fall back to full access or bypass approvals.
    $codexBase = @('exec', '--cd', $repoRoot, '--sandbox', 'workspace-write',
        '--config', 'approval_policy="never"', '--color', 'never')
    $baseProvider = @()
    if ($Model) { $baseProvider += @('--model', $Model) }
    if ($Profile) { $baseProvider += @('--profile', $Profile) }
    if ($LocalProvider) { $baseProvider += @('--oss', '--local-provider', $LocalProvider) }
    # Reviewer overrides replace the base provider selection for review calls
    # only. When none is set, review calls inherit the base selection entirely.
    $reviewerProvider = @()
    if ($ReviewerModel) { $reviewerProvider += @('--model', $ReviewerModel) }
    if ($ReviewerProfile) { $reviewerProvider += @('--profile', $ReviewerProfile) }
    if ($ReviewerLocalProvider) { $reviewerProvider += @('--oss', '--local-provider', $ReviewerLocalProvider) }

    if ($DryRun) {
        Write-Output "Repository: $repoRoot"
        Write-Output "Mode: $Mode; iterations: $Iterations; interval: $IntervalSeconds seconds"
        Write-Output "Base arguments: $($codexBase | ConvertTo-Json -Compress)"
        Write-Output "Base provider: $($baseProvider | ConvertTo-Json -Compress)"
        Write-Output "Reviewer provider: $($reviewerProvider | ConvertTo-Json -Compress)"
        Write-Output 'Each call also receives --output-last-message <unique local log> and stdin (-).'
        if ($Mode -eq 'Auto') {
            Write-Output 'Auto selects one phase per iteration through the router (no call is made now):'
            Write-Output '  decide: npx tsx quality/ui/routing/cli.ts decide --format json'
            Write-Output '  review -> .codex/visual-review.md; consumer -> .codex/loop.md; producer-audit/producer -> .codex/eval-loop.md'
            Write-Output '  check: npx tsx quality/ui/routing/cli.ts check --phase <phase> --result <LOOP_RESULT>'
        } else {
            Write-Output "Prompt file: $promptPath"
            Write-Output $prompt
        }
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
        if ($Mode -eq 'Auto') {
            $decisionJson = Invoke-Router @('decide', '--format', 'json')
            if ($LASTEXITCODE -ne 0) {
                throw 'Router decide failed. Stopping before any model call; inspect the routing state.'
            }
            try {
                $decision = $decisionJson | ConvertFrom-Json -ErrorAction Stop
            } catch {
                throw 'Router returned invalid JSON. Stopping before any model call.'
            }
            $phaseFile = @{ review = 'visual-review.md'; consumer = 'loop.md'; 'producer-audit' = 'eval-loop.md'; producer = 'eval-loop.md' }[$decision.phase]
            if (-not $phaseFile) {
                throw "Router selected unknown phase: $($decision.phase). Stopping before any model call."
            }
            $phasePrompt = Get-Content -LiteralPath (Join-Path $repoRoot ".codex/$phaseFile") -Raw -Encoding utf8
            $routingScope = ($decision | ConvertTo-Json -Compress)
            $banner = "`n`n---`nROUTING DECISION (machine-selected; follow the phase prompt above with this scope):`n"
            $effectivePrompt = $phasePrompt + $banner + $routingScope + "`n---`n"
            $phase = $decision.phase
            $useReviewer = ($phase -eq 'review')
        } else {
            $phase = @{ Consumer = 'consumer'; Producer = 'producer'; Reviewer = 'review' }[$Mode]
            $effectivePrompt = $prompt
            $useReviewer = ($Mode -eq 'Reviewer')
        }
        $runId = '{0}-{1}' -f (Get-Date -Format 'yyyyMMdd-HHmmss-fff'), ([guid]::NewGuid().ToString('N').Substring(0, 8))
        $resultPath = Join-Path $logDir "$runId.md"
        Write-Host "Loop iteration $iteration/$Iterations ($Mode/$phase). Final report: $resultPath"
        $provider = if ($useReviewer -and $reviewerProvider.Count -gt 0) { $reviewerProvider } else { $baseProvider }
        $callArgs = $codexBase + $provider + @('--output-last-message', $resultPath, '-')
        $effectivePrompt | & $codexCommand.Source @callArgs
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
        Invoke-Router @('check', '--phase', $phase, '--result', $result)
        if ($LASTEXITCODE -ne 0) {
            throw "Post-iteration validation failed for $phase $result (see router output above). No automatic retry; inspect the queue and routing state before resuming."
        }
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
