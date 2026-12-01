$ErrorActionPreference = 'Stop'
$bundleRoot = Split-Path -Parent $PSScriptRoot
$extensionDir = Join-Path $bundleRoot 'chrome-extension'
$hostScript = Join-Path $extensionDir 'native_host.py'
$modelRoot = Join-Path $bundleRoot 'core-lm-training'
$checkpoint = Join-Path $modelRoot 'runs\20261130-115219\core_lm.pt'
$extensionId = 'kmnmjffgelnblfdkeonnbdjmdickcdea'
$hostName = 'com.coreai.runtime'
if (-not (Test-Path -LiteralPath $hostScript -PathType Leaf)) { throw "Missing native host: $hostScript" }
if (-not (Test-Path -LiteralPath (Join-Path $modelRoot 'core_lm\server.py') -PathType Leaf)) { throw "Missing CORE-LM source folder: $modelRoot" }
if (-not (Test-Path -LiteralPath $checkpoint -PathType Leaf)) { throw "Missing model checkpoint: $checkpoint" }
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
if (-not $selectedPython) { throw "No Python interpreter with PyTorch was found. Run SETUP-CORE-LM-WINDOWS.bat first." }
$installDir = Join-Path $env:LOCALAPPDATA 'CORE-AI\native-host'
New-Item -ItemType Directory -Path $installDir -Force | Out-Null
$manifestPath = Join-Path $installDir ($hostName + '.json')
$manifest = [ordered]@{ name=$hostName; description='CORE AI local CORE-LM runtime controller'; path=$selectedPython; type='stdio'; args=@($hostScript); allowed_origins=@("chrome-extension://$extensionId/") }
$manifestJson = $manifest | ConvertTo-Json -Depth 5
[System.IO.File]::WriteAllText($manifestPath,$manifestJson,(New-Object System.Text.UTF8Encoding($false)))
$registryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
New-Item -Path $registryPath -Force | Out-Null
Set-Item -Path $registryPath -Value $manifestPath
Write-Host "CORE AI Chrome Companion native host installed." -ForegroundColor Green
Write-Host "Python: $selectedPython"
Write-Host "Chrome extension ID: $extensionId"
Write-Host "Next: open chrome://extensions, enable Developer mode, click Load unpacked, and select: $extensionDir" -ForegroundColor Cyan
try { Start-Process 'chrome.exe' -ArgumentList 'chrome://extensions/' -ErrorAction SilentlyContinue } catch { }
