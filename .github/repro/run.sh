#!/bin/bash
set -u
tmp="${RUNNER_TEMP:?}"
out="$tmp/results"; mkdir -p "$out"
(cd .github/repro && xcodegen generate)
app=$(ls -d ~/repro-app/*.app | head -1)
id=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
echo "app $app $id"
runtime=$(xcrun simctl list runtimes -j | jq -r '[.runtimes[]|select(.platform=="iOS" and .isAvailable)]|last|.identifier')
duo=$(xcrun simctl list devicetypes -j | jq -r '[.devicetypes[]|select(.name|test("Duo"))]|last|.identifier // empty')
phone=$(xcrun simctl list devicetypes -j | jq -r '[.devicetypes[]|select(.name|test("^iPhone 1[78] Pro$"))]|last|.identifier')
for v in base fix; do
  cp -R "$app" "$tmp/$v.app"
  cp -R "$tmp/bundles/$v/." "$tmp/$v.app/"
  codesign --force --sign - "$tmp/$v.app"
  for type in $phone $duo; do
    name="$v-${type##*.}"
    udid=$(xcrun simctl create "$name" "$type" "$runtime") || continue
    xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
    xcrun simctl install "$udid" "$tmp/$v.app" || continue
    TEST_RUNNER_APP_ID="$id" xcodebuild test -project .github/repro/TabBarRepro.xcodeproj -scheme UITests \
      -destination "id=$udid" -derivedDataPath "$tmp/ui" -resultBundlePath "$tmp/$name.xcresult" \
      CODE_SIGNING_ALLOWED=NO > "$out/$name.log" 2>&1
    echo "===== $name"
    grep '^E2E|' "$out/$name.log" | head -500
    grep -E "Test Case .*(passed|failed)|error:" "$out/$name.log" | head -20
    xcrun xcresulttool export attachments --path "$tmp/$name.xcresult" --output-path "$out/$name-shots" >/dev/null 2>&1
    xcrun simctl shutdown "$udid"
  done
done
exit 0
