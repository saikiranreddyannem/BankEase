$ErrorActionPreference='Stop'
# Signal only the monitored MySQL 8 process started in this checkout.
$dir=Join-Path $PSScriptRoot '.local\mysql-data'
$pidFile=Get-ChildItem -LiteralPath $dir -Filter '*.pid'
if (!$pidFile) {Write-Output 'BankEase database already stopped.';return}
if ($pidFile.Count -gt 1) {throw 'Unexpected PID files. No process stopped.'}
$serverId=[int](Get-Content -LiteralPath $pidFile.FullName)
$server=Get-CimInstance Win32_Process -Filter "ProcessId=$serverId"
$monitor=Get-CimInstance Win32_Process -Filter "ProcessId=$($server.ParentProcessId)"
foreach($process in @($server,$monitor)){
    if ($process.Name -ne 'mysqld.exe' -or !$process.CommandLine.Replace('"','').Contains("--datadir=$dir ") -or !$process.CommandLine.Contains('--port=3319')) {
        throw 'Unexpected server or data directory. No process stopped.'
    }
}
$event=[Threading.EventWaitHandle]::OpenExisting("mysqld$($monitor.ProcessId)_shutdown",[Security.AccessControl.EventWaitHandleRights]::Modify)
try { $null=$event.Set() } finally { $event.Close() }
Wait-Process -Id $monitor.ProcessId -Timeout 30
Write-Output 'BankEase database stopped.'
