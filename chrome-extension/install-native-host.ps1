$ErrorActionPreference = 'Stop'
$bundleRoot = Split-Path -Parent $PSScriptRoot
$extensionDir = Join-Path $bundleRoot 'chrome-extension'
$hostScript = Join-Path $extensionDir 'native_host.py'
$modelRoot = Join-Path $bundleRoot 'core-lm-training'
$checkpoint = Join-Path $modelRoot 'runs\20261130-115219\core_lm.pt'
$extensionId = 'kmnmjffgelnblfdkeonnbdjmdickcdea'
$hostName = 'com.coreai.runtime'
$releaseBase = 'https://github.com/thakur543/CORE-AI-WEB/releases/latest/download'

if (-not (Test-Path -LiteralPath $hostScript -PathType Leaf)) { throw "Missing native host: $hostScript" }
if (-not (Test-Path -LiteralPath (Join-Path $modelRoot 'core_lm\server.py') -PathType Leaf)) { throw "Missing CORE-LM source folder: $modelRoot" }
if (-not (Test-Path -LiteralPath $checkpoint -PathType Leaf)) { throw "Missing bundled checkpoint: $checkpoint" }

$candidates = @()
$venvPython = Join-Path $modelRoot '.venv\Scripts\python.exe'
if (Test-Path -LiteralPath $venvPython -PathType Leaf) { $candidates += $venvPython }
$pythonCommand = Get-Command python.exe -ErrorAction SilentlyContinue
if ($pythonCommand) { $candidates += $pythonCommand.Source }
$selectedPython = $null
foreach ($candidate in ($candidates | Select-Object -Unique)) {
    try {
        $probe = & $candidate -c "import sys, torch; print(sys.executable)" 2>$null
        if ($LASTEXITCODE -eq 0 -and $probe) { $selectedPython = ([string]$probe).Trim(); break }
    } catch { }
}
if (-not $selectedPython) { throw 'No Python interpreter with PyTorch was found. Run SETUP-CORE-LM-WINDOWS.bat first.' }

$installDir = Join-Path $env:LOCALAPPDATA 'CORE-AI\native-host'
New-Item -ItemType Directory -Path $installDir -Force | Out-Null
$launcherPath = Join-Path $installDir 'core-ai-native-host.exe'
$configPath = Join-Path $installDir 'host-config.txt'
$manifestPath = Join-Path $installDir ($hostName + '.json')
$tempExe = Join-Path $installDir 'core-ai-native-host.download.exe'
$tempHash = Join-Path $installDir 'core-ai-native-host.download.sha256'

Write-Host 'Downloading the Windows native launcher from the latest CORE AI GitHub release...'
Invoke-WebRequest -Uri "$releaseBase/core-ai-native-host-win-x64.exe" -OutFile $tempExe -UseBasicParsing
Invoke-WebRequest -Uri "$releaseBase/core-ai-native-host-win-x64.exe.sha256" -OutFile $tempHash -UseBasicParsing
$expectedHash = ((Get-Content -LiteralPath $tempHash -Raw).Trim() -split '\s+')[0].ToLowerInvariant()
$actualHash = (Get-FileHash -LiteralPath $tempExe -Algorithm SHA256).Hash.ToLowerInvariant()
if ($expectedHash -notmatch '^[0-9a-f]{64}$' -or $actualHash -ne $expectedHash) {
    Remove-Item $tempExe,$tempHash -Force -ErrorAction SilentlyContinue
    throw 'Native launcher checksum verification failed. No installed files were replaced.'
}
$bytes = [System.IO.File]::ReadAllBytes($tempExe)
if ($bytes.Length -lt 2 -or $bytes[0] -ne 0x4D -or $bytes[1] -ne 0x5A) {
    throw 'Downloaded launcher is not a valid Windows executable.'
}

$configText = $selectedPython + [Environment]::NewLine + $hostScript + [Environment]::NewLine
[System.IO.File]::WriteAllText($configPath,$configText,([System.Text.UTF8Encoding]::new($false)))
if (Test-Path -LiteralPath $launcherPath) {
    Copy-Item -LiteralPath $launcherPath -Destination "$launcherPath.previous" -Force
}
Move-Item -LiteralPath $tempExe -Destination $launcherPath -Force
Remove-Item -LiteralPath $tempHash -Force -ErrorAction SilentlyContinue

$manifest = [ordered]@{
    name = $hostName
    description = 'CORE AI local CORE-LM runtime controller'
    path = $launcherPath
    type = 'stdio'
    allowed_origins = @("chrome-extension://$extensionId/")
}
$manifestJson = $manifest | ConvertTo-Json -Depth 5
if (Test-Path -LiteralPath $manifestPath) {
    Copy-Item -LiteralPath $manifestPath -Destination "$manifestPath.previous" -Force
}
[System.IO.File]::WriteAllText($manifestPath,$manifestJson,([System.Text.UTF8Encoding]::new($false)))

$registryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
New-Item -Path $registryPath -Force | Out-Null
Set-Item -Path $registryPath -Value $manifestPath

$cacheDir = Join-Path $extensionDir '__pycache__'
if (Test-Path -LiteralPath $cacheDir -PathType Container) {
    Remove-Item -LiteralPath $cacheDir -Recurse -Force
}
Write-Host ''
Write-Host 'CORE AI Windows native launcher installed successfully.' -ForegroundColor Green
Write-Host "Launcher: $launcherPath"
Write-Host "Python: $selectedPython"
Write-Host "Native host script: $hostScript"
Write-Host "Chrome extension ID: $extensionId"
Write-Host 'Chrome now launches a real Windows executable, which starts Python with native_host.py.'
Write-Host 'Next: reload CORE AI Runtime Companion at chrome://extensions, then click Refresh status.'
try { Start-Process 'chrome.exe' -ArgumentList 'chrome://extensions/' -ErrorAction SilentlyContinue } catch { }

Remove-Item $tempExe,$tempHash -Force -ErrorAction SilentlyContinue
