#!/bin/bash
# Prepara esta Mac para transmitir la TV de la tienda sin cortes.
URL="https://emilioalejandrorv.github.io/tv-tienda/"
SITIO="emilioalejandrorv.github.io"
echo ""
echo "=== Preparando esta Mac para la TV de la tienda ==="
echo "Le va a pedir la contraseña de esta Mac (al escribirla no se ve nada, es normal)."
echo ""

# 1. Que nunca entre en reposo cuando está conectada a la corriente
sudo pmset -c sleep 0 disksleep 0 displaysleep 0 powernap 0 2>/dev/null
sudo pmset -c standby 0 autopoweroff 0 2>/dev/null
echo "✅ 1. La Mac ya no entra en reposo cuando está conectada al cargador."

# 2. Que Chrome nunca duerma la página de la TV
defaults write com.google.Chrome TabDiscardingExceptions -array "$SITIO"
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
