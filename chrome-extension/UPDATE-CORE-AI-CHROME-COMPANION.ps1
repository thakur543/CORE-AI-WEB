$ErrorActionPreference = 'Stop'
$hostName = 'com.coreai.runtime'
$extensionId = 'kmnmjffgelnblfdkeonnbdjmdickcdea'
$registryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
$releaseBase = 'https://github.com/thakur543/CORE-AI-WEB/releases/latest/download'

Write-Host 'CORE AI Native Messaging launcher repair' -ForegroundColor Cyan
if (-not (Test-Path -LiteralPath $registryPath)) { throw "Native host registry entry not found: $registryPath. Run the full companion installer first." }
$registryKey = Get-Item -LiteralPath $registryPath
$manifestPath = [string]$registryKey.GetValue('')
if ([string]::IsNullOrWhiteSpace($manifestPath) -or -not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw "Native host manifest is missing: $manifestPath" }

$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($manifest.name -ne $hostName -or $manifest.type -ne 'stdio') { throw 'This is not the CORE AI stdio native host manifest.' }
if (@($manifest.allowed_origins) -notcontains "chrome-extension://$extensionId/") { throw 'The installed manifest does not authorize the expected CORE AI extension ID.' }

$installDir = Split-Path -Parent $manifestPath
$configPath = Join-Path $installDir 'host-config.txt'
$pythonPath = $null
$hostScript = $null

# Legacy manifest: Python was incorrectly registered directly with an unsupported "args" property.
if ($manifest.args -and @($manifest.args).Count -gt 0 -and ([string]$manifest.path).EndsWith('python.exe',[System.StringComparison]::OrdinalIgnoreCase)) {
    $pythonPath = [string]$manifest.path
    $hostScript = [string]$manifest.args[0]
}
elseif (Test-Path -LiteralPath $configPath -PathType Leaf) {
    $lines = Get-Content -LiteralPath $configPath
    if ($lines.Count -ge 2) {
        $pythonPath = [string]$lines[0]
        $hostScript = [string]$lines[1]
    }
}
if (-not $pythonPath -or -not (Test-Path -LiteralPath $pythonPath -PathType Leaf)) { throw "Configured Python executable is missing: $pythonPath" }
if (-not $hostScript -or (Split-Path -Leaf $hostScript) -ne 'native_host.py' -or -not (Test-Path -LiteralPath $hostScript -PathType Leaf)) {
    throw "CORE AI native_host.py was not found: $hostScript. Keep the extracted CORE-AI-FINAL-COMPLETE folder in place."
}

$tempExe = Join-Path $installDir 'core-ai-native-host.download.exe'
$tempHash = Join-Path $installDir 'core-ai-native-host.download.sha256'
$launcherPath = Join-Path $installDir 'core-ai-native-host.exe'
$backupManifest = "$manifestPath.before-launcher-fix.bak"
$backupLauncher = "$launcherPath.before-launcher-fix.bak"

try {
    Write-Host 'Downloading the Windows native launcher from GitHub Releases...'
    Invoke-WebRequest -Uri "$releaseBase/core-ai-native-host-win-x64.exe" -OutFile $tempExe -UseBasicParsing
    Invoke-WebRequest -Uri "$releaseBase/core-ai-native-host-win-x64.exe.sha256" -OutFile $tempHash -UseBasicParsing

    $expectedHash = ((Get-Content -LiteralPath $tempHash -Raw).Trim() -split '\s+')[0].ToLowerInvariant()
    $actualHash = (Get-FileHash -LiteralPath $tempExe -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($expectedHash -notmatch '^[0-9a-f]{64}$' -or $actualHash -ne $expectedHash) {
        throw 'Native launcher checksum verification failed; existing host registration was left unchanged.'
    }
    $bytes = [System.IO.File]::ReadAllBytes($tempExe)
    if ($bytes.Length -lt 2 -or $bytes[0] -ne 0x4D -or $bytes[1] -ne 0x5A) { throw 'The downloaded launcher is not a valid Windows PE executable.' }

    $configText = $pythonPath + [Environment]::NewLine + $hostScript + [Environment]::NewLine
    [System.IO.File]::WriteAllText($configPath,$configText,([System.Text.UTF8Encoding]::new($false)))
    if (Test-Path -LiteralPath $launcherPath) { Copy-Item -LiteralPath $launcherPath -Destination $backupLauncher -Force }
    Move-Item -LiteralPath $tempExe -Destination $launcherPath -Force

    $newManifest = [ordered]@{
        name = $hostName
        description = 'CORE AI local CORE-LM runtime controller'
        path = $launcherPath
        type = 'stdio'
        allowed_origins = @("chrome-extension://$extensionId/")
    }
    if (Test-Path -LiteralPath $manifestPath) { Copy-Item -LiteralPath $manifestPath -Destination $backupManifest -Force }
    [System.IO.File]::WriteAllText($manifestPath,($newManifest | ConvertTo-Json -Depth 5),([System.Text.UTF8Encoding]::new($false)))

    Write-Host ''
    Write-Host 'ROOT CAUSE FIXED: Chrome now starts a Windows launcher, which starts Python with native_host.py.' -ForegroundColor Green
    Write-Host "Launcher: $launcherPath"
    Write-Host "Python: $pythonPath"
    Write-Host "Script: $hostScript"
    Write-Host "Manifest: $manifestPath"
    Write-Host 'Next: close the extension popup, open chrome://extensions, click Reload, and test Refresh status.'
}
finally {
    Remove-Item $tempExe,$tempHash -Force -ErrorAction SilentlyContinue
}
