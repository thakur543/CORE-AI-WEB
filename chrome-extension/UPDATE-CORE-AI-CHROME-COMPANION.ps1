$ErrorActionPreference = 'Stop'
$hostName = 'com.coreai.runtime'
$extensionId = 'kmnmjffgelnblfdkeonnbdjmdickcdea'
$registryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
$releaseBase = 'https://github.com/thakur543/CORE-AI-WEB/releases/latest/download'

Write-Host 'CORE AI Native Messaging launcher repair' -ForegroundColor Cyan
if (-not (Test-Path -LiteralPath $registryPath)) { throw "Native host registry entry not found: $registryPath." }
$registryKey = Get-Item -LiteralPath $registryPath
$manifestPath = [string]$registryKey.GetValue('')
if ([string]::IsNullOrWhiteSpace($manifestPath) -or -not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "Native host manifest is missing: $manifestPath" }
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if (@($manifest.allowed_origins) -notcontains "chrome-extension://$extensionId/") { throw 'Unexpected extension allow-list.' }

$installDir = Split-Path -Parent $manifestPath
$configPath = Join-Path $installDir 'host-config.txt'
$pythonPath = $null
$hostScript = $null

if ($manifest.args -and @($manifest.args).Count -gt 0 -and ([string]$manifest.path).EndsWith('python.exe',[System.StringComparison]::OrdinalIgnoreCase)) {
    $pythonPath = [string]$manifest.path
    $hostScript = [string]$manifest.args[0]
} elseif (Test-Path -LiteralPath $configPath -PathType Leaf) {
    $lines = Get-Content -LiteralPath $configPath
    if ($lines.Count -ge 2) { $pythonPath = [string]$lines[0]; $hostScript = [string]$lines[1] }
}
if (-not $pythonPath -or -not (Test-Path -LiteralPath $pythonPath -PathType Leaf)) { throw "Python executable missing: $pythonPath" }
if (-not $hostScript -or (Split-Path -Leaf $hostScript) -ne 'native_host.py' -or -not (Test-Path -LiteralPath $hostScript -PathType Leaf)) { throw "native_host.py missing: $hostScript" }

$tempExe = Join-Path $installDir 'core-ai-native-host.download.exe'
$tempHash = Join-Path $installDir 'core-ai-native-host.download.sha256'
$launcherPath = Join-Path $installDir 'core-ai-native-host.exe'
try {
    Write-Host 'Downloading updated launcher and checksum from GitHub Releases...'
    Invoke-WebRequest -Uri "$releaseBase/core-ai-native-host-win-x64.exe" -OutFile $tempExe -UseBasicParsing
    Invoke-WebRequest -Uri "$releaseBase/core-ai-native-host-win-x64.exe.sha256" -OutFile $tempHash -UseBasicParsing
    $expectedHash = ((Get-Content -LiteralPath $tempHash -Raw).Trim() -split '\s+')[0].ToLowerInvariant()
    $actualHash = (Get-FileHash -LiteralPath $tempExe -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($expectedHash -notmatch '^[0-9a-f]{64}$' -or $actualHash -ne $expectedHash) { throw 'SHA-256 checksum mismatch; no replacement applied.' }
    $bytes = [System.IO.File]::ReadAllBytes($tempExe)
    if ($bytes.Length -lt 2 -or $bytes[0] -ne 0x4D -or $bytes[1] -ne 0x5A) { throw 'Invalid Windows executable.' }

    $configText = $pythonPath + [Environment]::NewLine + $hostScript + [Environment]::NewLine
    [System.IO.File]::WriteAllText($configPath,$configText,([System.Text.UTF8Encoding]::new($false)))
    if (Test-Path -LiteralPath $launcherPath) { Copy-Item $launcherPath "$launcherPath.previous" -Force }
    Move-Item $tempExe $launcherPath -Force

    $newManifest = [ordered]@{ name=$hostName; description='CORE AI local CORE-LM runtime controller'; path=$launcherPath; type='stdio'; allowed_origins=@("chrome-extension://$extensionId/") }
    if (Test-Path -LiteralPath $manifestPath) { Copy-Item $manifestPath "$manifestPath.previous" -Force }
    [System.IO.File]::WriteAllText($manifestPath,($newManifest | ConvertTo-Json -Depth 5),([System.Text.UTF8Encoding]::new($false)))

    Write-Host 'Native launcher updated successfully.' -ForegroundColor Green
    Write-Host "Launcher: $launcherPath"
    Write-Host "Config: $configPath"
    Write-Host "Manifest: $manifestPath"
    Write-Host 'Launcher diagnostic log: %LOCALAPPDATA%\CORE-AI\native-host-launcher-debug.log'
    Write-Host 'Reload the extension, then click Refresh status.'
} finally {
    Remove-Item $tempExe,$tempHash -Force -ErrorAction SilentlyContinue
}