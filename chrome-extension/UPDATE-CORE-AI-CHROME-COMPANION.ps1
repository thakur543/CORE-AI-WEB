$ErrorActionPreference = 'Stop'

$hostName = 'com.coreai.runtime'
$extensionId = 'kmnmjffgelnblfdkeonnbdjmdickcdea'
$registryPath = "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
$sourceUrl = 'https://raw.githubusercontent.com/thakur543/CORE-AI-WEB/main/chrome-extension/native_host.py'

Write-Host 'CORE AI Chrome Companion updater' -ForegroundColor Cyan
Write-Host 'Locating the currently registered Native Messaging Host...'

if (-not (Test-Path -LiteralPath $registryPath)) {
    throw "Native Messaging Host registry entry not found: $registryPath. Run the CORE AI companion installer first."
}

$hostKey = Get-Item -LiteralPath $registryPath
$manifestPath = [string]$hostKey.GetValue('')
if ([string]::IsNullOrWhiteSpace($manifestPath) -or -not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) {
    throw "Native host manifest is missing or unreadable: $manifestPath"
}

$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($manifest.name -ne $hostName -or $manifest.type -ne 'stdio') {
    throw 'The registered Native Messaging manifest does not match CORE AI.'
}
if (@($manifest.allowed_origins) -notcontains "chrome-extension://$extensionId/") {
    throw 'The registered host does not allow the expected CORE AI extension ID.'
}
if (-not $manifest.path -or -not (Test-Path -LiteralPath $manifest.path -PathType Leaf)) {
    throw "Python executable not found: $($manifest.path)"
}
if (-not $manifest.args -or @($manifest.args).Count -lt 1) {
    throw 'The registered host manifest does not contain the native_host.py argument.'
}

$pythonPath = [string]$manifest.path
$hostScript = [string]$manifest.args[0]
if ((Split-Path -Leaf $hostScript) -ne 'native_host.py' -or -not (Test-Path -LiteralPath $hostScript -PathType Leaf)) {
    throw "Registered native host script is not the expected native_host.py file: $hostScript"
}

$hostDirectory = Split-Path -Parent $hostScript
$tempScript = Join-Path $hostDirectory 'native_host.update.py'
$backupScript = "$hostScript.before-binary-stdio-fix.bak"

try {
    Write-Host 'Downloading the corrected native host from the CORE AI GitHub repository...'
    Invoke-WebRequest -Uri $sourceUrl -OutFile $tempScript -UseBasicParsing

    $source = Get-Content -LiteralPath $tempScript -Raw
    if (-not $source.Contains('configure_binary_stdio') -or
        $source -notmatch 'msvcrt\.setmode\(sys\.stdin\.fileno\(\),\s*os\.O_BINARY\)' -or
        $source -notmatch 'msvcrt\.setmode\(sys\.stdout\.fileno\(\),\s*os\.O_BINARY\)' -or
        -not $source.Contains('native-host-debug.log')) {
        throw 'Downloaded source did not pass the Native Messaging binary-mode and diagnostics checks.'
    }

    Write-Host 'Checking Python syntax without creating __pycache__...'
    & $pythonPath -c "import pathlib,sys; compile(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'), sys.argv[1], 'exec')" $tempScript
    if ($LASTEXITCODE -ne 0) {
        throw 'Python syntax validation failed. The installed host was not changed.'
    }

    # A previous updater version used py_compile and may have left this folder.
    $cacheDir = Join-Path $hostDirectory '__pycache__'
    if (Test-Path -LiteralPath $cacheDir -PathType Container) {
        Remove-Item -LiteralPath $cacheDir -Recurse -Force
    }

    Copy-Item -LiteralPath $hostScript -Destination $backupScript -Force
    Move-Item -LiteralPath $tempScript -Destination $hostScript -Force

    Write-Host ''
    Write-Host 'Native host updated successfully.' -ForegroundColor Green
    Write-Host "Updated file: $hostScript"
    Write-Host "Backup: $backupScript"
    Write-Host 'Next: open chrome://extensions, click Reload on CORE AI Runtime Companion, then test Refresh status.' -ForegroundColor Cyan
    Write-Host 'Diagnostic log: %LOCALAPPDATA%\CORE-AI\native-host-debug.log'
}
finally {
    if (Test-Path -LiteralPath $tempScript) {
        Remove-Item -LiteralPath $tempScript -Force -ErrorAction SilentlyContinue
    }
}