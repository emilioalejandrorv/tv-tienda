# Prepara esta computadora Windows para transmitir la TV de la tienda sin cortes.
$URL = "https://emilioalejandrorv.github.io/tv-tienda/"
$SITIO = "emilioalejandrorv.github.io"
Write-Host ""
Write-Host "=== Preparando esta computadora para la TV de la tienda ===" -ForegroundColor Cyan

# 1. Que nunca entre en suspension ni apague la pantalla con corriente
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change monitor-timeout-ac 0
Write-Host "OK 1. La computadora ya no se suspende cuando esta conectada a la corriente." -ForegroundColor Green

# 2. Que Chrome nunca duerma la pagina de la TV
$k = "HKCU:\Software\Policies\Google\Chrome\TabDiscardingExceptions"
New-Item -Path $k -Force | Out-Null
Set-ItemProperty -Path $k -Name "1" -Value $SITIO
Write-Host "OK 2. Chrome no va a dormir la pagina de la TV." -ForegroundColor Green

# 3. Que el Wi-Fi o la red no se apaguen para ahorrar energia
Get-NetAdapter -Physical -ErrorAction SilentlyContinue | ForEach-Object { Disable-NetAdapterPowerManagement -Name $_.Name -NoRestart -ErrorAction SilentlyContinue }
Write-Host "OK 3. La conexion a internet no se apaga para ahorrar energia." -ForegroundColor Green

# 4. Accesos directos: en el Escritorio y para que se abra solo al prender
$chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LocalAppData\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$sh = New-Object -ComObject WScript.Shell
foreach ($dest in @([Environment]::GetFolderPath("Desktop"), [Environment]::GetFolderPath("Startup"))) {
  $l = $sh.CreateShortcut((Join-Path $dest "TV de la tienda.lnk"))
  if ($chrome) { $l.TargetPath = $chrome; $l.Arguments = $URL } else { $l.TargetPath = $URL }
  $l.Save()
}
Write-Host "OK 4. Acceso directo 'TV de la tienda' en el Escritorio, y se abre solo al prender." -ForegroundColor Green

Write-Host ""
Write-Host "=== LISTO ===" -ForegroundColor Cyan
Write-Host "Falta solo: cierre Chrome por completo y abralo de nuevo."
if ($chrome) { Start-Process $chrome $URL }
