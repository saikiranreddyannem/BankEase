$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$dir=Join-Path $PSScriptRoot '.local'
New-Item -ItemType Directory -Force $dir | Out-Null
$bin=Split-Path (Get-Command mysql.exe).Source
$data=Join-Path $dir 'mysql-data'
$init=Join-Path $dir 'init.sql'
if (Get-ChildItem -Path "$data/*.pid" -ErrorAction SilentlyContinue) {
  $local=Get-CimInstance Win32_Process -Filter "Name='mysqld.exe'" | Where-Object {$_.CommandLine -and $_.CommandLine.Replace('"','').Contains("--datadir=$data ")}
  if ($local) { Write-Output 'BankEase database already running'; return }
}
if (!(Test-Path $data)) {
  $secret=[guid]::NewGuid().ToString('N')
  $rootSecret=[guid]::NewGuid().ToString('N')
  Set-Content "$dir/db-password" $secret -Encoding ascii
  Set-Content "$dir/root-password" $rootSecret -Encoding ascii
  @"
ALTER USER 'root'@'localhost' IDENTIFIED BY '$rootSecret';
CREATE DATABASE bankease_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'bankease'@'127.0.0.1' IDENTIFIED BY '$secret';
GRANT ALL PRIVILEGES ON bankease_db.* TO 'bankease'@'127.0.0.1';
"@ | Set-Content $init -Encoding ascii
  & "$bin/mysqld.exe" --no-defaults "--datadir=$data" --initialize-insecure --console
  if ($LASTEXITCODE -ne 0) {throw "Isolated MySQL initialization failed"}
}
$argsList=@('--no-defaults', "--datadir=`"$data`"", '--port=3319','--bind-address=127.0.0.1','--mysqlx=OFF','--skip-name-resolve','--secure-file-priv=NULL','--innodb-buffer-pool-size=64M','--console')
if(Test-Path $init){$argsList+="--init-file=`"$init`""}
$proc=Start-Process -FilePath "$bin/mysqld.exe" -ArgumentList $argsList -WindowStyle Hidden -PassThru -RedirectStandardError "$dir/mysql.log"
for($i=0;$i -lt 60;$i++){
  Start-Sleep 1
  if($proc.HasExited){Get-Content "$dir/mysql.log" -Tail 10;throw 'Could not start isolated MySQL. If already running, use Start-App.ps1.'}
  if(Select-String -Path "$dir/mysql.log" -Pattern 'ready for connections' -Quiet){
    if(Test-Path $init){Clear-Content -LiteralPath $init;Rename-Item -LiteralPath $init -NewName 'initialized.txt'}
    Write-Output "BankEase MySQL ready on 127.0.0.1:3319"
    return
  }
}

throw "MySQL readiness timed out. Check .local/mysql.log."
