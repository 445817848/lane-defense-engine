#!/bin/bash
# Builds dist/lane-defense.apk from the game folder, with no Gradle: only the JDK and
# three Android SDK pieces (cmdline-tools, platforms;android-34, build-tools;34.0.0).
#   SDK=~/android-sdk  bash android/build_apk.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; GAME="$(dirname "$HERE")"
SDK="${SDK:-$HOME/android-sdk}"; BT="$SDK/build-tools/34.0.0"; JAR="$SDK/platforms/android-34/android.jar"
KEY="${KEY:-$SDK/debug.keystore}"
W="$(mktemp -d)"; trap 'rm -rf "$W"' EXIT
mkdir -p "$W/assets/www" "$W/classes" "$W/dex" "$GAME/dist"

# the game files that ship: the same ones the web page uses, no tests or tools
cd "$GAME"
cp index.html concept.html *.js *.css "$W/assets/www/"
cp -r packs packs_extra arts arts_extra app "$W/assets/www/"

"$BT/aapt2" compile --dir "$HERE/res" -o "$W/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$JAR" --manifest "$HERE/AndroidManifest.xml" -A "$W/assets" "$W/res.zip"
javac -nowarn -source 11 -target 11 -cp "$JAR" -d "$W/classes" $(find "$HERE/src" -name '*.java') 2>&1 | grep -v "bootstrap class path\|^1 warning" || true
"$BT/d8" --lib "$JAR" --min-api 24 --output "$W/dex" $(find "$W/classes" -name '*.class')
(cd "$W/dex" && zip -q -j "$W/base.apk" classes.dex)
"$BT/zipalign" -f 4 "$W/base.apk" "$W/aligned.apk"
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass android -keypass android -alias debug \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Lane Defense Debug" >/dev/null 2>&1
"$BT/apksigner" sign --ks "$KEY" --ks-pass pass:android --key-pass pass:android --out "$GAME/dist/lane-defense.apk" "$W/aligned.apk"
rm -f "$GAME/dist/lane-defense.apk.idsig"
"$BT/apksigner" verify --verbose "$GAME/dist/lane-defense.apk" | head -6
ls -la "$GAME/dist/lane-defense.apk"
