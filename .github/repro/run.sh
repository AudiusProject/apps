#!/bin/bash
set -u
v="$1"; device="$2"
tmp="${RUNNER_TEMP:?}"
out="$tmp/results/$v"; mkdir -p "$out"
(cd .github/repro && xcodegen generate)
app=$(ls -d ~/repro-app/*.app | head -1)
id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
pick() {
  xcrun simctl list runtimes -j | jq -r --arg re "$1" '[.runtimes[]|select(.platform=="iOS" and .isAvailable)|. as $r|.supportedDeviceTypes[]|select(.name|test($re))|"\($r.identifier) \(.identifier)"]|last // empty'
}
case "$device" in duo) target=$(pick 'Duo');; *) target=$(pick '^iPhone 1[78] Pro$');; esac
state="$tmp/state"; mkdir -p "$state/shots"
curl -s -d x localhost:8099/ping >/dev/null || { nohup python3 .github/repro/server.py "$state" >/dev/null 2>&1 & sleep 2; }
echo "app $app $id: $target"
cp -R "$app" "$tmp/$v.app"
cp -R ~/repro-bundles/"$v"/. "$tmp/$v.app/"
python3 .github/repro/patch-bundle.py "$tmp/$v.app/main.jsbundle" "$v" "${4:-denied}"
codesign --force --sign - "$tmp/$v.app"
xcodebuild build-for-testing -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$tmp/ui" CODE_SIGNING_ALLOWED=NO > "$out/build.log" 2>&1 || tail -40 "$out/build.log"
runtime="${target%% *}"; type="${target##* }"; name="$v-${type##*.}"
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false
udid=$(xcrun simctl create "$name" "$type" "$runtime")
xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
xcrun simctl install "$udid" "$tmp/$v.app"
xcrun simctl privacy "$udid" grant all "$id"
for t in $3; do
  echo "===== $name $t"
  xcrun simctl terminate "$udid" "$id" >/dev/null 2>&1
  TEST_RUNNER_APP_ID="$id" TEST_RUNNER_KEY="$name" TEST_RUNNER_STATE_DIR="$state" xcodebuild test-without-building -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
    -destination "id=$udid" -derivedDataPath "$tmp/ui" -only-testing "UITests/TabBarTests/$t" \
    -test-timeouts-enabled YES -default-test-execution-time-allowance 420 -maximum-test-execution-time-allowance 420 2>&1 \
    | tee "$out/$t.log" | grep --line-buffered -E '^E2E\||Test Case .*(passed|failed)|error:'
  echo "--- timeline $t"; tail -90 "$state/$name.timeline"; rm -f "$state/$name.timeline"
done
cd "$state/shots" && for f in "$v"-*.png; do
  sips -s format jpeg -s formatOptions 45 -Z 520 "$f" --out "${f%.png}.jpg" >/dev/null 2>&1
  echo "SHOT|${f%.png}|$(base64 -i "${f%.png}.jpg" | tr -d '\n')"
done
exit 0
