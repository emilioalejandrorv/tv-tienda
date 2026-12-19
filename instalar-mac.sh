#!/bin/bash
# Prepara esta Mac para transmitir la TV de la tienda sin cortes.
URL="https://emilioalejandrorv.github.io/tv-tienda/"
SITIO="emilioalejandrorv.github.io"
echo ""
echo "=== Preparando esta Mac para la TV de la tienda ==="
echo ""

# 1. Que nunca entre en reposo (sin contraseña: un "cafecito" que la mantiene despierta siempre, también al reiniciar)
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$HOME/Library/LaunchAgents/com.tienda.despierta.plist" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>com.tienda.despierta</string>
<key>ProgramArguments</key><array><string>/usr/bin/caffeinate</string><string>-dims</string></array>
<key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
</dict></plist>
PL
launchctl unload "$HOME/Library/LaunchAgents/com.tienda.despierta.plist" 2>/dev/null
launchctl load "$HOME/Library/LaunchAgents/com.tienda.despierta.plist"
echo "✅ 1. La Mac ya no entra en reposo ni apaga la pantalla (aunque se reinicie)."

# 2. Que Chrome nunca duerma la página de la TV
defaults write com.google.Chrome TabDiscardingExceptions -array "$SITIO"
defaults write com.google.Chrome BatterySaverModeAvailability -int 0
echo "✅ 2. Chrome no va a dormir la página de la TV."

# 3. Que el Control se abra solo al prender la Mac
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$HOME/Library/LaunchAgents/com.tienda.tv.plist" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>com.tienda.tv</string>
<key>ProgramArguments</key><array><string>/usr/bin/open</string><string>-a</string><string>Google Chrome</string><string>$URL</string></array>
<key>RunAtLoad</key><true/>
</dict></plist>
PL
echo "✅ 3. El Control de la TV se abre solo al prender la Mac."

# 4. Acceso directo en el Escritorio
cat > "$HOME/Desktop/TV de la tienda.webloc" <<WL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>URL</key><string>$URL</string></dict></plist>
WL
echo "✅ 4. Hay un acceso directo \"TV de la tienda\" en el Escritorio."

echo ""
echo "=== LISTO ==="
echo "Falta solo: cierre Chrome por completo (Cmd+Q) y ábralo de nuevo."
echo "La primera vez que transmita, si la Mac pregunta por la 'red local', toque Permitir."
open -a "Google Chrome" "$URL" 2>/dev/null

# Para quitarlo algún día: launchctl unload ~/Library/LaunchAgents/com.tienda.despierta.plist && rm ~/Library/LaunchAgents/com.tienda.*.plist
