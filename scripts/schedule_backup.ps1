# Makes Windows try the database backup every hour and at log-in.
# The script itself decides whether a backup is due (--if-due 20 means: only
# when the newest one is older than 20 hours), so most runs do nothing. A run
# that is cut off by power or network is simply repeated at the next chance.
# Run once: powershell -ExecutionPolicy Bypass -File scripts\schedule_backup.ps1

$root = Split-Path $PSScriptRoot -Parent
$python = Join-Path $root ".venv-web\Scripts\python.exe"

if (-not (Test-Path $python)) {
    Write-Error "Python not found at $python. Create the .venv-web environment first."
    exit 1
}

$action = New-ScheduledTaskAction -Execute $python -Argument "-m scripts.backup --if-due 20" -WorkingDirectory $root

$hourly = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Days 3650)
# Only for the current user: a log-on trigger for every user needs administrator rights.
$atLogOn = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME

$settings = New-ScheduledTaskSettingsSet `
    -StartWhenAvailable `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -RunOnlyIfNetworkAvailable `
    -MultipleInstances IgnoreNew `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 10)

try {
    Register-ScheduledTask -TaskName "WortWerk backup" -Action $action -Trigger @($hourly, $atLogOn) -Settings $settings -Force -ErrorAction Stop | Out-Null
}
catch {
    Write-Error "The task could not be registered: $($_.Exception.Message)"
    Write-Host "If it says access is denied, open PowerShell with Run as administrator and run this script again."
    exit 1
}

Write-Host "Done. The task 'WortWerk backup' runs every hour and at log-in. Backups are saved in $root\backups"