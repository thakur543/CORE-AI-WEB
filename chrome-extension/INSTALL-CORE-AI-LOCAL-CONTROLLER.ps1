$ErrorActionPreference = 'Stop'

$hostName = 'com.coreai.runtime'
$taskName = 'CORE AI Local Runtime Controller'
$origin = 'https://thakur543.github.io'
$controllerPort = 39322
$rawBase = 'https://raw.githubusercontent.com/thakur543/CORE-AI-WEB/main/chrome-extension'

Write-Host 'CORE AI Local Controller installer' -ForegroundColor Cyan

# Reuse the bundle location already recorded by the previous companion setup.
$stateDir = Join-Path $env:LOCALAPPDATA 'CORE-AI'
$legacyConfig = Join-Path $stateDir 'native-host\host-config.txt'
if (-not (Test-Path -LiteralPath $legacyConfig -PathType Leaf)) {
    throw "Could not locate the existing CORE AI bundle configuration: $legacyConfig. Keep your extracted CORE-AI-FINAL-COMPLETE folder in place."
}
$lines = Get-Content -LiteralPath $legacyConfig
if ($lines.Count -lt 2) { throw 'The existing host-config.txt is incomplete.' }
$pythonPath = [string]$lines[0]
$hostScript = [string]$lines[1]
if (-not (Test-Path -LiteralPath $pythonPath -PathType Leaf)) { throw "Python executable not found: $pythonPath" }
if ((Split-Path -Leaf $hostScript) -ne 'native_host.py') { throw "Unexpected native host script path: $hostScript" }

$extensionDir = Split-Path -Parent $hostScript
$bundleRoot = Split-Path -Parent $extensionDir
$modelRoot = Join-Path $bundleRoot 'core-lm-training'
$checkpoint = Join-Path $modelRoot 'runs\20261130-115219\core_lm.pt'
if (-not (Test-Path -LiteralPath (Join-Path $modelRoot 'core_lm\server.py') -PathType Leaf)) { throw "CORE-LM source is missing: $modelRoot" }
if (-not (Test-Path -LiteralPath $checkpoint -PathType Leaf)) { throw "CORE-LM checkpoint is missing: $checkpoint" }

Write-Host 'Checking the configured Python/PyTorch installation...'
& $pythonPath -c "import torch"
if ($LASTEXITCODE -ne 0) { throw 'The configured Python cannot import PyTorch. Resolve the Python/PyTorch setup before installing the controller.' }

$pythonw = Join-Path (Split-Path -Parent $pythonPath) 'pythonw.exe'
$taskPython = if (Test-Path -LiteralPath $pythonw -PathType Leaf) { $pythonw } else { $pythonPath }
$controllerScript = Join-Path $extensionDir 'runtime_controller.py'
$configPath = Join-Path $stateDir 'controller-config.json'
$controllerLog = Join-Path $stateDir 'controller-service.log'

Write-Host 'Downloading the loopback controller source...'
Invoke-WebRequest -UseBasicParsing -Uri "$rawBase/runtime_controller.py" -OutFile "$controllerScript.download"
$downloaded = Get-Content -LiteralPath "$controllerScript.download" -Raw
if (-not $downloaded.Contains('ThreadingHTTPServer') -or -not $downloaded.Contains('39322') -or -not $downloaded.Contains('thakur543.github.io')) {
    Remove-Item "$controllerScript.download" -Force -ErrorAction SilentlyContinue
    throw 'The downloaded controller source failed validation.'
}
& $pythonPath -c "import pathlib,sys; compile(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'), sys.argv[1], 'exec')" "$controllerScript.download"
if ($LASTEXITCODE -ne 0) { throw 'Controller Python syntax validation failed.' }
Move-Item -LiteralPath "$controllerScript.download" -Destination $controllerScript -Force

New-Item -ItemType Directory -Path $stateDir -Force | Out-Null
$config = [ordered]@{ pythonPath=$pythonPath; bundleRoot=$bundleRoot; allowedOrigin=$origin; controlPort=$controllerPort }
[System.IO.File]::WriteAllText($configPath,($config | ConvertTo-Json -Depth 4),([System.Text.UTF8Encoding]::new($false)))

# Remove the old Native Messaging registration; this design no longer uses an extension or custom EXE.
$nativeRegistry = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
if (Test-Path -LiteralPath $nativeRegistry) { Remove-Item -LiteralPath $nativeRegistry -Recurse -Force }

Write-Host 'Registering a current-user, non-elevated Scheduled Task...'
$arguments = '"' + $controllerScript + '"'
$action = New-ScheduledTaskAction -Execute $taskPython -Argument $arguments -WorkingDirectory $extensionDir
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$principal = New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'CORE AI loopback-only local runtime controller' -Force | Out-Null

try { Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue } catch { }
Start-ScheduledTask -TaskName $taskName

Write-Host 'Waiting for the local controller...'
$ready = $false
for ($i=0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
        $response = Invoke-RestMethod -Uri "http://127.0.0.1:$controllerPort/health" -Method Get -Headers @{ Origin=$origin } -TimeoutSec 2
        if ($response.ok -and $response.controller -eq 'ready') { $ready=$true; break }
    } catch { }
}
if (-not $ready) {
    Write-Host 'Controller did not become ready. Recent service log:' -ForegroundColor Yellow
    if (Test-Path $controllerLog) { Get-Content $controllerLog -Tail 40 }
    throw 'The controller Scheduled Task was registered, but the loopback service did not become ready.'
}

Write-Host ''
Write-Host 'CORE AI Local Controller installed and running.' -ForegroundColor Green
Write-Host "Python: $pythonPath"
Write-Host "Controller script: $controllerScript"
Write-Host "Scheduled Task: $taskName"
Write-Host "Endpoint: http://127.0.0.1:$controllerPort"
Write-Host 'No Chrome extension, Native Messaging host or custom executable is required.'
Write-Host 'Refresh the CORE AI website and click Check status.'
