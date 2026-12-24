#!/bin/bash
set -u
v="$1"
tmp="${RUNNER_TEMP:?}"
out="$tmp/results/$v"; mkdir -p "$out"
(cd .github/repro && xcodegen generate)
app=$(ls -d ~/repro-app/*.app | head -1)
id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
pick() {
  xcrun simctl list runtimes -j | jq -r --arg re "$1" '[.runtimes[]|select(.platform=="iOS" and .isAvailable)|. as $r|.supportedDeviceTypes[]|select(.name|test($re))|"\($r.identifier) \(.identifier)"]|last // empty'
}
phone=$(pick '^iPhone 1[78] Pro$'); duo=$(pick 'Duo')
state="$tmp/state"; mkdir -p "$state/shots"
curl -s -d x localhost:8099/ping >/dev/null || { nohup python3 .github/repro/server.py "$state" >/dev/null 2>&1 & sleep 2; }
echo "app $app $id: $phone / $duo"
cp -R "$app" "$tmp/$v.app"
cp -R ~/repro-bundles/"$v"/. "$tmp/$v.app/"
codesign --force --sign - "$tmp/$v.app"
xcodebuild build-for-testing -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$tmp/ui" CODE_SIGNING_ALLOWED=NO > "$out/build.log" 2>&1 || tail -40 "$out/build.log"
one() {
  runtime="$1"; type="$2"; name="$v-${type##*.}"
  udid=$(xcrun simctl create "$name" "$type" "$runtime") || return
  xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
  xcrun simctl install "$udid" "$tmp/$v.app" || return
  TEST_RUNNER_APP_ID="$id" TEST_RUNNER_KEY="$name" TEST_RUNNER_STATE_DIR="$state" xcodebuild test-without-building -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
    -destination "id=$udid" -derivedDataPath "$tmp/ui" -resultBundlePath "$tmp/$name.xcresult" \
    -test-timeouts-enabled YES -default-test-execution-time-allowance 780 -maximum-test-execution-time-allowance 780 \
    > "$out/$name.log" 2>&1
  xcrun simctl shutdown "$udid"
}
one $phone & a=$!
one $duo & b=$!
wait $a $b
for type in "${phone##* }" "${duo##* }"; do
  name="$v-${type##*.}"
  echo "===== $name"
  grep '^E2E|' "$out/$name.log" | head -900
  grep -E "Test Case .*(passed|failed)|error:" "$out/$name.log" | head -20
done
cd "$state/shots" && for f in "$v"-*.png; do
  sips -s format jpeg -s formatOptions 45 -Z 520 "$f" --out "${f%.png}.jpg" >/dev/null 2>&1
  echo "SHOT|${f%.png}|$(base64 -i "${f%.png}.jpg" | tr -d '\n')"
done
exit 0
