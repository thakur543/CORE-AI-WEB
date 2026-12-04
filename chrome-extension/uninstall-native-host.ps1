$ErrorActionPreference='Stop'
$hostName='com.coreai.runtime'
$registryPath="HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName"
if(Test-Path $registryPath){Remove-Item -LiteralPath $registryPath -Recurse -Force}
$installDir=Join-Path $env:LOCALAPPDATA 'CORE-AI\native-host'
$remove=@('com.coreai.runtime.json','core-ai-native-host.exe','host-config.txt','native-host-debug.log','native-launcher-debug.log')
foreach($name in $remove){
    $file=Join-Path $installDir $name
    if(Test-Path -LiteralPath $file){Remove-Item -LiteralPath $file -Force}
}
Write-Host 'CORE AI Chrome Companion native host registration and launcher removed.' -ForegroundColor Green
Write-Host 'Remove the extension from chrome://extensions. This does not stop an already-running model process.'
