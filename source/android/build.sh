#!/usr/bin/env bash
# WESAM Router Control — manual APK build (no Gradle).
# Pipeline: aapt2 compile+link -> javac -> d8 -> add dex -> zipalign -> apksigner.
# Toolchain lives in ~/workspace/tools (JDK 17 + Android SDK 34).
set -euo pipefail
cd "$(dirname "$0")"

TOOLS_DIR="${TOOLS_DIR:-$HOME/workspace/tools}"
export JAVA_HOME="$TOOLS_DIR/jdk"
export PATH="$JAVA_HOME/bin:$PATH"
SDK="$TOOLS_DIR/android-sdk"
BT="$SDK/build-tools/34.0.0"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"

VERSION_CODE=2
VERSION_NAME="1.1.0"
KEYSTORE="keystore/wesam-router.jks"
KS_ALIAS="wesamrouter"
KS_PASS="wesam-router-2026"   # user's own key — documented in BUILD.md

BUILD=build
rm -rf "$BUILD"
mkdir -p "$BUILD/compiled" "$BUILD/gen" "$BUILD/classes" "$BUILD/dex" assets

# Always bundle the current web app, byte-for-byte.
cp ../index.html assets/index.html

echo "== aapt2 compile =="
"$BT/aapt2" compile --dir res -o "$BUILD/compiled/res.zip"

echo "== aapt2 link =="
"$BT/aapt2" link -o "$BUILD/app-unsigned.apk" \
    -I "$ANDROID_JAR" \
    --manifest AndroidManifest.xml \
    --java "$BUILD/gen" \
    -A assets \
    "$BUILD/compiled/res.zip"

echo "== javac =="
find src "$BUILD/gen" -name '*.java' > "$BUILD/sources.txt"
javac -encoding UTF-8 -source 8 -target 8 \
    -cp "$ANDROID_JAR" \
    -d "$BUILD/classes" @"$BUILD/sources.txt"

echo "== d8 =="
"$JAVA_HOME/bin/jar" cf "$BUILD/classes.jar" -C "$BUILD/classes" .
"$BT/d8" --release --lib "$ANDROID_JAR" --output "$BUILD/dex" "$BUILD/classes.jar"

echo "== add classes.dex to APK =="
APK_ABS="$(pwd)/$BUILD/app-unsigned.apk"
( cd "$BUILD/dex" && "$JAVA_HOME/bin/jar" uf "$APK_ABS" classes.dex )

echo "== zipalign =="
"$BT/zipalign" -f -p 4 "$BUILD/app-unsigned.apk" "$BUILD/app-aligned.apk"

echo "== apksigner sign =="
"$BT/apksigner" sign \
    --ks "$KEYSTORE" --ks-key-alias "$KS_ALIAS" \
    --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
    --out "$BUILD/WESAM-Router-Control.apk" \
    "$BUILD/app-aligned.apk"

echo "== verify =="
"$BT/apksigner" verify --print-certs "$BUILD/WESAM-Router-Control.apk"
"$BT/aapt2" dump badging "$BUILD/WESAM-Router-Control.apk" | head -3
ls -la "$BUILD/WESAM-Router-Control.apk"
echo "OK: $BUILD/WESAM-Router-Control.apk"
