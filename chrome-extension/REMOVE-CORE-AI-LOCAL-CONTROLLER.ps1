$ErrorActionPreference = 'Stop'
$taskName = 'CORE AI Local Runtime Controller'
$origin = 'https://thakur543.github.io'
$task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
if ($task) {
    try {
        Invoke-RestMethod -Uri 'http://127.0.0.1:39322/control' -Method Post -Headers @{ Origin=$origin } -ContentType 'application/json' -Body '{"action":"stop"}' -TimeoutSec 5 | Out-Null
    } catch { }
    try { Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue } catch { }
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
}
Write-Host 'CORE AI Local Controller Scheduled Task removed.' -ForegroundColor Green
Write-Host 'The controller source, model files and logs were left in place.'
