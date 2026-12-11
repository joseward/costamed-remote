param(
    [ValidateSet("install", "uninstall")]
    [string]$Action = "install",
    [string]$ExePath = ""
)

$ErrorActionPreference = "Stop"
$taskName = "CostamedRemoteElevated"

if ($Action -eq "uninstall") {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false -ErrorAction SilentlyContinue
    Write-Host "Servicio de inicio elevado desinstalado."
    exit 0
}

if (-not $ExePath) {
    $defaultPath = Join-Path $env:LOCALAPPDATA "Programs\Costamed Remote\Costamed Remote.exe"
    if (Test-Path $defaultPath) {
        $ExePath = $defaultPath
    } else {
        throw "No se encontro Costamed Remote.exe. Pasa -ExePath."
    }
}

$actionObj = New-ScheduledTaskAction -Execute $ExePath -Argument "--hidden"
$triggerObj = New-ScheduledTaskTrigger -AtLogOn
$principalObj = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive -RunLevel Highest
$settingsObj = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Seconds 0)

Register-ScheduledTask -TaskName $taskName -Action $actionObj -Trigger $triggerObj -Principal $principalObj -Settings $settingsObj -Force | Out-Null
Write-Host "Tarea elevada instalada correctamente para soporte UAC / Administrador."
