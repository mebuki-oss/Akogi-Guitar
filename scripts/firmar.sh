#!/usr/bin/env bash
# Genera el archivo firmado que se sube a Google Play: npm run firmar
# La clave vive fuera del proyecto. La contraseña se escribe aquí cada vez y no se guarda en ningún archivo.
set -euo pipefail
cd "$(dirname "$0")/.."

export JAVA_HOME="${JAVA_HOME:-/var/lib/flatpak/app/com.google.AndroidStudio/current/active/files/extra/jbr}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
export AKOGI_CLAVE="${AKOGI_CLAVE:-$HOME/claves-akogi/akogi-subida.jks}"
keytool="$JAVA_HOME/bin/keytool"
aab=android/app/build/outputs/bundle/release/app-release.aab
fallo() { echo "✗ $1" >&2; exit 1; }
[ -x "$keytool" ] || fallo "No encuentro Java. Indica su carpeta en JAVA_HOME."

if [ ! -f "$AKOGI_CLAVE" ]; then
  echo "Todavía no hay clave. Se va a crear en: $AKOGI_CLAVE"
  echo "Elige una contraseña de 6 caracteres o más. No se verá mientras la escribes."
  (umask 077 && mkdir -p "$(dirname "$AKOGI_CLAVE")" &&
    "$keytool" -genkeypair -keystore "$AKOGI_CLAVE" -storetype PKCS12 -alias akogi \
      -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Akogi") || fallo "No se creó la clave."
  echo "✓ Clave creada. Guarda una copia fuera de este ordenador, junto con su contraseña."
fi

read -rsp "Contraseña de la clave: " AKOGI_CONTRASENA
echo
export AKOGI_CONTRASENA
datos=$("$keytool" -J-Duser.language=en -list -v -keystore "$AKOGI_CLAVE" -storepass:env AKOGI_CONTRASENA -alias akogi 2>/dev/null) ||
  fallo "La contraseña no es correcta."

echo "Compilando la versión final…"
rm -f "$aab"
npm run build --silent >/dev/null
npx cap sync android >/dev/null
(cd android && ./gradlew bundleRelease -q --no-daemon --console=plain)

firma=$("$JAVA_HOME/bin/jarsigner" -J-Duser.language=en -verify "$aab" || true)
grep -q '^jar verified' <<<"$firma" || fallo "El archivo no quedó bien firmado."
echo "✓ Listo y firmado: $PWD/$aab"
echo "  $(grep -E 'versionCode|versionName' android/app/build.gradle | xargs)"
echo "  Huella de la clave, $(grep -m1 'SHA1:' <<<"$datos" | xargs)"
