# Prepara esta computadora Windows para transmitir la TV de la tienda sin cortes.
$URL = "https://emilioalejandrorv.github.io/tv-tienda/"
$SITIO = "emilioalejandrorv.github.io"
Write-Host ""
Write-Host "=== Preparando esta computadora para la TV de la tienda ===" -ForegroundColor Cyan
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Write-Host "OJO: abra PowerShell con clic derecho -> 'Ejecutar como administrador' y vuelva a pegar el comando." -ForegroundColor Red; return }

# 1. Que nunca entre en suspension ni apague la pantalla con corriente
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change monitor-timeout-ac 0
# Tambien con bateria (si es laptop y se desconecta del cargador)
powercfg /change standby-timeout-dc 0
powercfg /change hibernate-timeout-dc 0
powercfg /change monitor-timeout-dc 0
# Que la tapa cerrada no la duerma (laptops)
powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0 2>$null
powercfg /setdcvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0 2>$null
powercfg /setactive SCHEME_CURRENT
Write-Host "OK 1. La computadora ya no se suspende (ni con bateria, ni con la tapa cerrada)." -ForegroundColor Green

# 2. Que Chrome nunca duerma la pagina de la TV
# Para todos los usuarios de esta computadora (por si el administrador no es el mismo que usa la tienda)
$k = "HKLM:\Software\Policies\Google\Chrome\TabDiscardingExceptions"
New-Item -Path $k -Force | Out-Null
Set-ItemProperty -Path $k -Name "1" -Value $SITIO
# Sin "Ahorro de energia" de Chrome (baja la calidad y puede cortar la transmision)
Set-ItemProperty -Path "HKLM:\Software\Policies\Google\Chrome" -Name "BatterySaverModeAvailability" -Type DWord -Value 0
Write-Host "OK 2. Chrome no va a dormir la pagina de la TV." -ForegroundColor Green

# 3. Que el Wi-Fi o la red no se apaguen para ahorrar energia
Get-NetAdapter -Physical -ErrorAction SilentlyContinue | ForEach-Object { Disable-NetAdapterPowerManagement -Name $_.Name -NoRestart -ErrorAction SilentlyContinue }
# La red de la tienda como "Privada" (Windows deja que Chrome hable con la TV)
Get-NetConnectionProfile -ErrorAction SilentlyContinue | Set-NetConnectionProfile -NetworkCategory Private -ErrorAction SilentlyContinue
Write-Host "OK 3. La conexion a internet no se apaga para ahorrar energia, y la red quedo como Privada." -ForegroundColor Green

# 4. Accesos directos: en el Escritorio y para que se abra solo al prender
$chrome = @("$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "$env:LocalAppData\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$sh = New-Object -ComObject WScript.Shell
# En el Escritorio y el Inicio de TODOS los usuarios (no solo del administrador)
foreach ($dest in @([Environment]::GetFolderPath("CommonDesktopDirectory"), [Environment]::GetFolderPath("CommonStartup"))) {
  $l = $sh.CreateShortcut((Join-Path $dest "TV de la tienda.lnk"))
  if ($chrome) { $l.TargetPath = $chrome; $l.Arguments = $URL } else { $l.TargetPath = $URL }
  $l.Save()
}
Write-Host "OK 4. Acceso directo 'TV de la tienda' en el Escritorio, y se abre solo al prender." -ForegroundColor Green

Write-Host ""
Write-Host "=== REPORTE (tomele una foto y mandesela a Claude) ===" -ForegroundColor Yellow
$cab = Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object Status -eq 'Up' | Select-Object -First 1
Write-Host ("Conexion: " + $cab.Name + " (" + $cab.MediaType + ") " + $cab.LinkSpeed)
$w = netsh wlan show interfaces | Select-String -Pattern ' (SSID|Signal|Se.al|Radio type|Tipo de radio)\s' 
$w | ForEach-Object { Write-Host $_.Line.Trim() }
Get-NetConnectionProfile | ForEach-Object { Write-Host ("Red: " + $_.Name + " -> " + $_.NetworkCategory) }
$bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue
Write-Host ("Es laptop: " + [bool]$bat)
Write-Host ("Chrome: " + $(if ($chrome) { (Get-Item $chrome).VersionInfo.ProductVersion } else { 'no encontrado' }))
Write-Host ""
Write-Host "=== LISTO ===" -ForegroundColor Cyan
Write-Host "Falta solo: cierre Chrome por completo y abralo de nuevo."
if ($chrome) { Start-Process $chrome $URL }
