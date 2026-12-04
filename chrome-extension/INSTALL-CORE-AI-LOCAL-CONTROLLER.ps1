$ErrorActionPreference = 'Stop'

$bundleRoot = Split-Path -Parent $PSScriptRoot
$modelRoot = Join-Path $bundleRoot 'core-lm-training'
$hostScript = Join-Path $PSScriptRoot 'runtime_controller.py'
$taskName = 'CORE AI Local Runtime Controller'
$origin = 'https://thakur543.github.io'
$port = 39322

Write-Host 'CORE AI Local Controller installer' -ForegroundColor Cyan
if (-not (Test-Path -LiteralPath (Join-Path $modelRoot 'core_lm\server.py') -PathType Leaf)) {
    throw "CORE-LM source folder is missing: $modelRoot. Run this script from the complete CORE-AI-FINAL-COMPLETE bundle, not from a standalone GitHub download."
}
if (-not (Test-Path -LiteralPath $hostScript -PathType Leaf)) {
    throw "Controller script is missing: $hostScript"
}

$stateDir = Join-Path $env:LOCALAPPDATA 'CORE-AI'
New-Item -ItemType Directory -Path $stateDir -Force | Out-Null

# Reuse a known working interpreter; otherwise prefer the project venv and then PATH.
$candidates = @()
$venvPython = Join-Path $modelRoot '.venv\Scripts\python.exe'
if (Test-Path -LiteralPath $venvPython -PathType Leaf) { $candidates += $venvPython }
$legacyConfig = Join-Path $stateDir 'native-host\host-config.txt'
if (Test-Path -LiteralPath $legacyConfig -PathType Leaf) {
    $lines = Get-Content -LiteralPath $legacyConfig
    if ($lines.Count -ge 1 -and (Test-Path -LiteralPath $lines[0] -PathType Leaf)) { $candidates += [string]$lines[0] }
}
$pythonCommand = Get-Command python.exe -ErrorAction SilentlyContinue
if ($pythonCommand) { $candidates += $pythonCommand.Source }
$pythonPath = $null
foreach ($candidate in ($candidates | Select-Object -Unique)) {
    try {
        & $candidate -c 'import torch, numpy' 2>$null
        if ($LASTEXITCODE -eq 0) { $pythonPath = [string]$candidate; break }
    } catch { }
}
if (-not $pythonPath) {
    throw 'No Python interpreter with PyTorch and NumPy was found. Activate the CORE-LM environment or run SETUP-CORE-LM-WINDOWS.bat.'
}

Write-Host 'Validating controller syntax...'
& $pythonPath -c "import pathlib,sys; compile(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'), sys.argv[1], 'exec')" $hostScript
if ($LASTEXITCODE -ne 0) { throw 'Controller syntax check failed.' }

$configPath = Join-Path $stateDir 'controller-config.json'
$config = [ordered]@{ pythonPath=$pythonPath; bundleRoot=$bundleRoot; allowedOrigin=$origin; controlPort=$port }
[System.IO.File]::WriteAllText($configPath, ($config | ConvertTo-Json -Depth 4), ([System.Text.UTF8Encoding]::new($false)))

# The old Native Messaging registration is no longer used.
$nativeRegistry = 'HKCU:\Software\Google\Chrome\NativeMessagingHosts\com.coreai.runtime'
if (Test-Path -LiteralPath $nativeRegistry) { Remove-Item -LiteralPath $nativeRegistry -Recurse -Force }

# Safely stop an existing controller task, even if the bundle now lives in a new folder.
$existingTask = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
$previousScript = $null
$previousExecutable = $null
if ($existingTask -and $existingTask.Actions.Count -gt 0) {
    $previousExecutable = [string]$existingTask.Actions[0].Execute
    $previousArguments = [string]$existingTask.Actions[0].Arguments
    if ($previousArguments -match '^\s*"(?<script>[^"]*runtime_controller\.py)"') {
        $previousScript = [string]$Matches['script']
    }
    try { Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue } catch { }
}

$listenerPid = $null
for ($attempt = 0; $attempt -lt 20; $attempt++) {
    try {
        $listenerPid = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction Stop |
            Select-Object -First 1 -ExpandProperty OwningProcess
    } catch { $listenerPid = $null }
    if (-not $listenerPid) { break }
    if ($previousScript -and $previousExecutable) {
        $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $listenerPid" -ErrorAction SilentlyContinue
        $sameExecutable = $processInfo -and ([string]$processInfo.ExecutablePath).Equals($previousExecutable,[System.StringComparison]::OrdinalIgnoreCase)
        $sameScript = $processInfo -and $processInfo.CommandLine -and $processInfo.CommandLine.Contains($previousScript)
        if ($sameExecutable -and $sameScript) {
            Stop-Process -Id $listenerPid -Force
            Start-Sleep -Milliseconds 300
            continue
        }
    }
    throw "Port $port is already used by a process that is not verified as the existing CORE AI controller. It was left untouched."
}
if ($listenerPid) { throw "Could not stop the previous CORE AI controller on port $port." }

$pythonw = Join-Path (Split-Path -Parent $pythonPath) 'pythonw.exe'
$taskPython = if (Test-Path -LiteralPath $pythonw -PathType Leaf) { $pythonw } else { $pythonPath }
$action = New-ScheduledTaskAction -Execute $taskPython -Argument ('"' + $hostScript + '"') -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'CORE AI loopback-only local runtime controller' -Force | Out-Null
try { Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue } catch { }
Start-ScheduledTask -TaskName $taskName

Write-Host 'Waiting for the local controller...'
$ready = $false
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
        $response = Invoke-RestMethod -Uri "http://127.0.0.1:$port/health" -Method Get -Headers @{ Origin = $origin } -TimeoutSec 2
        if ($response.ok -and $response.controller -eq 'ready') { $ready = $true; break }
    } catch { }
}
if (-not $ready) {
    $serviceLog = Join-Path $stateDir 'controller-service.log'
    Write-Host 'Controller did not become ready. Recent log:' -ForegroundColor Yellow
    if (Test-Path $serviceLog) { Get-Content $serviceLog -Tail 40 }
    throw 'The Scheduled Task was registered, but the loopback controller did not become ready.'
}

Write-Host ''
Write-Host 'CORE AI Local Controller installed and running.' -ForegroundColor Green
Write-Host "Python: $pythonPath"
Write-Host "Bundle: $bundleRoot"
Write-Host "Scheduled Task: $taskName"
Write-Host "Endpoint: http://127.0.0.1:$port"
Write-Host 'The browser controller requires a trained v0.2 active checkpoint. Run TRAIN-CORE-LM-0.2.bat first.'
Write-Host 'No Chrome extension, Native Messaging host or custom executable is required.'
Write-Host 'Refresh the CORE AI website and click Check status.'
