#!/bin/bash
# Arma la app de Android de Billar RD (APK de prueba, firmado de depuración).
# La app abre por dentro el juego publicado (dirección en sitio.txt + /jugar/).
set -e -o pipefail
cd "$(dirname "$0")"
SITIO=$(tr -d ' \n\r' < sitio.txt)
if [ "$SITIO" = "PENDIENTE" ] || [ -z "$SITIO" ]; then echo "Falta la dirección del juego en android/sitio.txt"; exit 1; fi
node -e "const f='capacitor.config.json',c=require('./'+f);c.server.url='$SITIO'.replace(/\/$/,'')+'/jugar/';require('fs').writeFileSync(f,JSON.stringify(c,null,2))"
echo "La app abrirá: $(node -p "require('./capacitor.config.json').server.url")"
npm install --no-audit --no-fund
npx cap add android
npx @capacitor/assets generate --android --iconBackgroundColor '#050913' --splashBackgroundColor '#050913' || echo "AVISO: no se pudo generar el ícono"
npx cap sync android
# Pantalla siempre horizontal (de lado), como se juega
M=android/app/src/main/AndroidManifest.xml
sed -i 's#<activity#<activity android:screenOrientation="sensorLandscape"#' $M
grep -n "screenOrientation" $M || true
mkdir -p android/app/src/main/res/values && printf '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="splash_fondo">#050913</color>\n</resources>\n' > android/app/src/main/res/values/splash_fondo.xml
sed -i 's#<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">#&\n        <item name="windowSplashScreenBackground">@color/splash_fondo</item>#' android/app/src/main/res/values/styles.xml || true
cd android && chmod +x gradlew && ./gradlew assembleDebug --no-daemon
