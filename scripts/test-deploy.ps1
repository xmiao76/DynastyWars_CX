#requires -Version 7.0
# Runs a COPY of deploy.bat with fake npm/npx commands. Never contacts Cloudflare.
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$fixture = Join-Path $repoRoot ('artifacts/deploy-tests/' + [guid]::NewGuid().ToString('N') + '/fixture with spaces')
$mockBin = Join-Path $fixture 'bin'
$utf8 = [Text.UTF8Encoding]::new($false)
$priorPath = $env:PATH
$priorLog = $env:DW_DEPLOY_TEST_LOG
$priorFail = $env:DW_DEPLOY_TEST_FAIL
$passed = 0
function Assert-True($condition, [string]$message) {
    if (-not $condition) { throw $message }
}
function Invoke-Case([string]$name, [string]$arguments, [string]$failStep, [int]$expectedExit, [int]$expectedCalls) {
    $env:DW_DEPLOY_TEST_FAIL = $failStep
    [IO.File]::WriteAllText($env:DW_DEPLOY_TEST_LOG, '', $utf8)
    $command = '"' + (Join-Path $fixture 'deploy.bat') + '" ' + $arguments
    $output = '' | & cmd.exe /d /c $command 2>&1
    $actualExit = $LASTEXITCODE
    Assert-True ($actualExit -eq $expectedExit) "$name returned $actualExit instead of $expectedExit : $output"
    $calls = @(Get-Content -LiteralPath $env:DW_DEPLOY_TEST_LOG)
    Assert-True ($calls.Count -eq $expectedCalls) "$name made $($calls.Count) calls instead of $expectedCalls : $calls"
    if ($arguments -eq '--check' -or $expectedExit -ne 0) {
        Assert-True (-not ($calls -match '^npx ')) "$name attempted to invoke Wrangler"
    }
    Write-Host "PASS $name"
    $script:passed++
    return $calls
}
try {
    New-Item -ItemType Directory -Path $mockBin -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $repoRoot 'deploy.bat') -Destination (Join-Path $fixture 'deploy.bat')
    $npmStub = "@echo off`r`necho npm %*>> `"%DW_DEPLOY_TEST_LOG%`"`r`nif `"%DW_DEPLOY_TEST_FAIL%`"==`"%*`" exit /b 9`r`nexit /b 0`r`n"
    $npxStub = "@echo off`r`necho npx %*>> `"%DW_DEPLOY_TEST_LOG%`"`r`nexit /b 0`r`n"
    [IO.File]::WriteAllText((Join-Path $mockBin 'npm.cmd'), $npmStub, $utf8)
    [IO.File]::WriteAllText((Join-Path $mockBin 'npx.cmd'), $npxStub, $utf8)
    $env:PATH = "$mockBin$([IO.Path]::PathSeparator)$priorPath"
    $env:DW_DEPLOY_TEST_LOG = Join-Path $fixture 'calls.log'
    foreach ($name in @('npm.cmd', 'npx.cmd')) {
        Assert-True ((Get-Command $name).Source -eq (Join-Path $mockBin $name)) 'Refusing to test without fake npm/npx.'
    }
    $null = Invoke-Case 'check mode never deploys' '--check' '' 0 5
    $calls = @(Invoke-Case 'fixed CX project and production branch' '' '' 0 6)
    Assert-True ($calls[-1] -eq 'npx wrangler@4 pages deploy dist --project-name=dynasty-wars-cx --branch=main') 'Deployment target is incorrect.'
    $null = Invoke-Case 'source project override rejected' 'dynasty-wars' '' 1 0
    $steps = @('ci', 'run lint', 'run typecheck', 'run test', 'run prodbuild')
    for ($i = 0; $i -lt $steps.Count; $i++) {
        $null = Invoke-Case "failed $($steps[$i]) prevents deployment" '' $steps[$i] 1 ($i + 1)
    }
    Write-Host "$passed offline deployment tests passed."
} finally {
    $env:PATH = $priorPath
    $env:DW_DEPLOY_TEST_LOG = $priorLog
    $env:DW_DEPLOY_TEST_FAIL = $priorFail
}
