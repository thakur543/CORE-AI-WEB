$ErrorActionPreference='Stop'
$hostName='com.coreai.runtime'
$registryPath="HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
if(Test-Path $registryPath){Remove-Item -LiteralPath $registryPath -Recurse -Force}
$manifest=Join-Path $env:LOCALAPPDATA 'CORE-AI\native-host\com.coreai.runtime.json'
if(Test-Path -LiteralPath $manifest){Remove-Item -LiteralPath $manifest -Force}
Write-Host 'CORE AI Chrome Companion native host registration removed.' -ForegroundColor Green
Write-Host 'Remove the extension from chrome://extensions. This does not stop an already-running model process.'
