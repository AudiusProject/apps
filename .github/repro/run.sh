#!/bin/bash
set -u
v="$1"; device="$2"
tmp="${RUNNER_TEMP:?}"
out="$tmp/results/$v"; mkdir -p "$out"
(cd .github/repro && xcodegen generate)
app=$(ls -d ~/repro-app/*.app | head -1)
id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
lim() { perl -e 'alarm shift; exec @ARGV' "$@"; }
pick() {
  xcrun simctl list runtimes -j | jq -r --arg re "$1" '[.runtimes[]|select(.platform=="iOS" and .isAvailable)|. as $r|.supportedDeviceTypes[]|select(.name|test($re))|"\($r.identifier) \(.identifier)"]|last // empty'
}
case "$device" in duo) target=$(pick 'Duo');; *) target=$(pick '^iPhone 1[78] Pro$');; esac
state="$tmp/state"; mkdir -p "$state/shots"
curl -s -d x localhost:8099/ping >/dev/null || { nohup python3 .github/repro/server.py "$state" >/dev/null 2>&1 & sleep 2; }
echo "app $app $id: $target"
cp -R "$app" "$tmp/$v.app"
cp -R ~/repro-bundles/"$v"/. "$tmp/$v.app/"
python3 .github/repro/patch-bundle.py "$tmp/$v.app/main.jsbundle" "$v" "${4:-denied}" "${5:-closed}"
if [ "${5:-closed}" = land ]; then
  /usr/libexec/PlistBuddy -c 'Delete UISupportedInterfaceOrientations' -c 'Add UISupportedInterfaceOrientations array' \
    -c 'Add UISupportedInterfaceOrientations:0 string UIInterfaceOrientationPortrait' \
    -c 'Add UISupportedInterfaceOrientations:1 string UIInterfaceOrientationLandscapeLeft' \
    -c 'Add UISupportedInterfaceOrientations:2 string UIInterfaceOrientationLandscapeRight' "$tmp/$v.app/Info.plist"
fi
codesign --force --sign - "$tmp/$v.app"
xcodebuild build-for-testing -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$tmp/ui" CODE_SIGNING_ALLOWED=NO > "$out/build.log" 2>&1 || tail -40 "$out/build.log"
runtime="${target%% *}"; type="${target##* }"; name="$v-${type##*.}"
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
udid=$(xcrun simctl create "$name" "$type" "$runtime")
xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
xcrun simctl install "$udid" "$tmp/$v.app"
xcrun simctl privacy "$udid" grant all "$id"
mode="${5:-closed}"
case "$mode" in pin) nav=140;; open) nav=280;; land) nav=281;; *) nav=0;; esac
if [ "$mode" = open ]; then
  xcrun -sdk iphonesimulator clang -fobjc-arc -target arm64-apple-ios17.0-simulator -framework Foundation \
    -Wl,-sectcreate,__TEXT,__entitlements,.github/repro/hinge.plist -o "$tmp/hinge" .github/repro/hinge.m
  codesign --force --sign - "$tmp/hinge"
  lim 30 xcrun simctl io "$udid" enumerate | grep -iE 'display|screen|port|size|width|power' | head -60
  lim 40 xcrun simctl spawn "$udid" "$tmp/hinge" 180; echo "hinge exit $?"
  sleep 8
  lim 20 xcrun simctl io "$udid" screenshot --display=3 "$state/shots/$v-opened.png"
  sips -g pixelWidth -g pixelHeight "$state"/shots/*.png
fi
(
  while sleep 0.2; do for r in "$state"/shots/*.req; do [ -f "$r" ] && { rm -f "$r"; lim 10 xcrun simctl io "$udid" screenshot --display=3 "${r%.req}.png" >/dev/null 2>&1; }; done; done
) &
shooter=$!
(
  hot=0; taken=0
  while sleep 3; do
    line=$(ps -Ao pcpu,pid,comm -r | sed -n 2,4p | awk '{n=split($3" "$4,a,"/"); printf "%s %s | ", $1, a[n]}')
    pid=$(pgrep -f 'Audius Music.app/Audius Music' | head -1)
    cpu=$(ps -o pcpu= -p "${pid:-1}" | cut -d. -f1 | tr -d ' ')
    echo "$(date -u +%H:%M:%S)   CPU app=$cpu top: $line" >> "$state/$name.timeline"
    if [ "${cpu:-0}" -gt 85 ]; then hot=$((hot+1)); else hot=0; fi
    if [ $hot -ge 4 ] && [ $taken -lt 3 ]; then taken=$((taken+1)); hot=0; sample "$pid" 2 -file "$state/$name.sample$taken" >/dev/null 2>&1; echo "$(date -u +%H:%M:%S)   SAMPLE $taken" >> "$state/$name.timeline"; fi
  done
) &
sampler=$!
for t in $3; do
  echo "===== $name $t"
  xcrun simctl terminate "$udid" "$id" >/dev/null 2>&1
  TEST_RUNNER_APP_ID="$id" TEST_RUNNER_NAV="$nav" TEST_RUNNER_KEY="$name" TEST_RUNNER_STATE_DIR="$state" xcodebuild test-without-building -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
    -destination "id=$udid" -derivedDataPath "$tmp/ui" -only-testing "UITests/TabBarTests/$t" \
    -test-timeouts-enabled YES -default-test-execution-time-allowance 420 -maximum-test-execution-time-allowance 420 2>&1 \
    | tee "$out/$t.log" | grep --line-buffered -E '^E2E\||Test Case .*(passed|failed)|error:'
  echo "--- timeline $t"; tail -400 "$state/$name.timeline"; rm -f "$state/$name.timeline"
done
kill $sampler $shooter
for f in "$state/$name".sample*; do [ -f "$f" ] && { echo "--- $f"; sed -n '/Call graph/,/Total number/p' "$f" | cut -c1-170 | head -90; }; done
cd "$state/shots" && for f in "$v"-*.png; do
  sips -s format jpeg -s formatOptions 45 -Z 520 "$f" --out "${f%.png}.jpg" >/dev/null 2>&1
  echo "SHOT|${f%.png}|$(base64 -i "${f%.png}.jpg" | tr -d '\n')"
done
exit 0
