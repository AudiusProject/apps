#!/bin/bash
set -u
v="$1"
tmp="${RUNNER_TEMP:?}"
out="$tmp/results/$v"; mkdir -p "$out"
(cd .github/repro && xcodegen generate)
app=$(ls -d ~/repro-app/*.app | head -1)
id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
runtime=$(xcrun simctl list runtimes -j | jq -r '[.runtimes[]|select(.platform=="iOS" and .isAvailable)]|last|.identifier')
duo=$(xcrun simctl list devicetypes -j | jq -r '[.devicetypes[]|select(.name|test("Duo"))]|last|.identifier // empty')
phone=$(xcrun simctl list devicetypes -j | jq -r '[.devicetypes[]|select(.name|test("^iPhone 1[78] Pro$"))]|last|.identifier')
echo "app $app $id on $runtime: $phone $duo"
cp -R "$app" "$tmp/$v.app"
cp -R ~/repro-bundles/"$v"/. "$tmp/$v.app/"
codesign --force --sign - "$tmp/$v.app"
xcodebuild build-for-testing -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath "$tmp/ui" CODE_SIGNING_ALLOWED=NO > "$out/build.log" 2>&1 || tail -40 "$out/build.log"
one() {
  type="$1"; name="$v-${type##*.}"
  udid=$(xcrun simctl create "$name" "$type" "$runtime") || return
  xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
  xcrun simctl install "$udid" "$tmp/$v.app" || return
  TEST_RUNNER_APP_ID="$id" xcodebuild test-without-building -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
    -destination "id=$udid" -derivedDataPath "$tmp/ui" -resultBundlePath "$tmp/$name.xcresult" \
    -test-timeouts-enabled YES -default-test-execution-time-allowance 480 -maximum-test-execution-time-allowance 480 \
    > "$out/$name.log" 2>&1
  xcrun xcresulttool export attachments --path "$tmp/$name.xcresult" --output-path "$out/$name-shots" >/dev/null 2>&1
  xcrun simctl shutdown "$udid"
}
for type in $phone $duo; do one "$type" & done
wait
for type in $phone $duo; do
  name="$v-${type##*.}"
  echo "===== $name"
  grep -A40 '^E2E|' "$out/$name.log" | grep '^E2E|' | head -600
  grep -E "Test Case .*(passed|failed)|error:" "$out/$name.log" | head -20
done
exit 0
