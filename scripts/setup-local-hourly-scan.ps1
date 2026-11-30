param(
  [switch]$Uninstall,
  [int]$IntervalMinutes = 60
)

$ErrorActionPreference = "Stop"
$TaskName = "JobHuntHourlyScanner"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$LogsDir = Join-Path $RepoRoot "logs"
$LogFile = Join-Path $LogsDir "scanner.log"

if ($Uninstall) {
  if (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue) {
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
    Write-Host "Removed scheduled task '$TaskName'."
  } else {
    Write-Host "Scheduled task '$TaskName' is not registered."
  }
  exit 0
}

New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

$CmdCommand = "cd /d `"$RepoRoot`" && echo [%DATE% %TIME%] Starting scheduled scan >> `"$LogFile`" 2>&1 && npm.cmd run scan --workspace=job-scanner >> `"$LogFile`" 2>&1"
$Action = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c $CmdCommand"
$Trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes $IntervalMinutes) -RepetitionDuration (New-TimeSpan -Days 3650)
$Settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 15) `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $TaskName `
  -Action $Action `
  -Trigger $Trigger `
  -Settings $Settings `
  -Description "Runs Job Hunt Command Center hourly direct ATS scan every $IntervalMinutes minutes." `
  -Force | Out-Null

Write-Host "Registered '$TaskName' to run every $IntervalMinutes minute(s)."
Write-Host "Logs: $LogFile"
Write-Host "Note: Put TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in .env.local at repo root if you want local runs to also push Telegram alerts."
