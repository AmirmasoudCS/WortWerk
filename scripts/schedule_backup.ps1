# Makes Windows run the database backup every day at 20:00.
# If the laptop was off at that time, it runs as soon as possible afterwards.
# Run once: powershell -ExecutionPolicy Bypass -File scripts\schedule_backup.ps1

$root = Split-Path $PSScriptRoot -Parent
$python = Join-Path $root ".venv-web\Scripts\python.exe"

if (-not (Test-Path $python)) {
    Write-Error "Python not found at $python. Create the .venv-web environment first."
    exit 1
}

$action = New-ScheduledTaskAction -Execute $python -Argument "-m scripts.backup" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At 8pm
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable

Register-ScheduledTask -TaskName "WortWerk backup" -Action $action -Trigger $trigger -Settings $settings -Force
Write-Host "Done. Backups are saved in $root\backups"