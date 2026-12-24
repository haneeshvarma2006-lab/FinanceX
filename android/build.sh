#!/usr/bin/env bash
# Builds the Android app with the tools Ubuntu ships; no Android Studio, no Gradle.
#
#   sudo apt-get install -y aapt apksigner zipalign dalvik-exchange default-jdk-headless
#   KEYSTORE=key.jks KEYSTORE_PASSWORD=… android/build.sh            the app
#   … android/build.sh --no-alerts                                   without reading notifications
#   ORIGIN=http://127.0.0.1:3100 … android/build.sh --test           against a local server
#
# Always sign with the same key: a phone refuses an update signed with another.
set -euo pipefail
cd "$(dirname "$0")"

VERSION=1
OUT=build
NAME=nested-flow
ANDROID=14-robolectric-10818077
SHA256=6be2218c6a53fe3c57bc22ebdc723edcb7270a8a6f187545708aa5c0ed813977
JAR=${ANDROID_JAR:-$HOME/.cache/nested-flow/android-all-$ANDROID.jar}

if [ ! -f "$JAR" ]; then
  mkdir -p "$(dirname "$JAR")"
  curl -fsS -o "$JAR.part" "https://repo.maven.apache.org/maven2/org/robolectric/android-all/$ANDROID/android-all-$ANDROID.jar"
  mv "$JAR.part" "$JAR"
fi
echo "$SHA256  $JAR" | sha256sum -c --quiet

rm -rf "$OUT/work" && mkdir -p "$OUT/work"/{classes,gen,test}
cp -r res AndroidManifest.xml "$OUT/work"
CONFIG=$OUT/work/res/values/config.xml
MANIFEST=$OUT/work/AndroidManifest.xml
DEBUG=()
case "${1:-}" in
  --no-alerts)
    NAME=nested-flow-no-alerts
    sed -i '/<!-- alerts:/,/<!-- \/alerts -->/d' "$MANIFEST"
    sed -i 's|>true</bool>|>false</bool>|' "$CONFIG"
    ;;
  --test)
    NAME=nested-flow-test
    DEBUG=(--debug-mode)
    sed -i "s|https://[^<]*|$ORIGIN|" "$CONFIG"
    sed -i 's|<application|<application android:usesCleartextTraffic="true"|' "$MANIFEST"
    ;;
esac

aapt2 compile --dir "$OUT/work/res" -o "$OUT/work/res.zip"
aapt2 link -o "$OUT/work/app.apk" -I "$JAR" --manifest "$MANIFEST" --java "$OUT/work/gen" \
  --min-sdk-version 29 --target-sdk-version 34 --version-code "$VERSION" --version-name "$VERSION.0" \
  "${DEBUG[@]}" "$OUT/work/res.zip"

# dx turns Java 8 classes into Android's, but not lambdas: the code uses none.
javac -nowarn -Xlint:-options --release 8 -cp "$JAR" -d "$OUT/work/classes" \
  $(find src "$OUT/work/gen" -name '*.java')
javac -cp "$OUT/work/classes" -d "$OUT/work/test" test/AlertTextTest.java
java -cp "$OUT/work/classes:$OUT/work/test" dev.workers.skrally.nestedflow.AlertTextTest

dalvik-exchange --dex --min-sdk-version=29 --output="$OUT/work/classes.dex" "$OUT/work/classes"
(cd "$OUT/work" && zip -q app.apk classes.dex)
zipalign -f 4 "$OUT/work/app.apk" "$OUT/$NAME.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASSWORD "$OUT/$NAME.apk"
apksigner verify "$OUT/$NAME.apk"
echo "Built android/$OUT/$NAME.apk"
