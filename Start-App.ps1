$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$env:DB_PASSWORD=Get-Content .local/db-password
if(!(Test-Path .local/admin-password)){Set-Content .local/admin-password ([guid]::NewGuid().ToString('N')) -Encoding ascii}
$env:ADMIN_PASSWORD=Get-Content .local/admin-password
& "$env:JAVA_HOME\bin\java.exe" -jar backend/target/bankease-1.0.0.jar
