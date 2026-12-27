# Building Tasakara 1.2.0 on Windows

Use the tasakara repository directory with package.json and tools. The tested setup used Node 24.11, npm 11.6, Android Studio JBR 21, Android SDK and Build Tools 36, NDK 27.1 and the Gradle wrapper. The Expo native directory is generated locally.

## Check and build

Run in PowerShell under the same Windows user that owns the release signing key.

```powershell
npm.cmd ci
npm.cmd run typecheck
npm.cmd test -- --runInBand
node tools/timezones.cjs
npx.cmd expo install --check
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/verify.ps1
Get-FileHash -Algorithm SHA256 .expo\Tasakara.apk
```

The package configuration forces expo-notifications to compile from source. tools/verify.ps1 checks the deadline guard in the final DEX. The build script runs Android prebuild, configures release signing and cleartext policy, inserts the expiry checks in the installed Android notification module and builds three ABIs. Use this script after every fresh dependency install. Plain Gradle, EAS and Expo Go do not apply these local steps automatically. A change to the Expo module may require rechecking the two insertion points. For the same generated native project, -SkipPrebuild avoids regeneration.

The script uses a local release keystore and Windows DPAPI-protected password under the user's profile. Preserve that signing identity securely for future updates. On an unprepared user profile, the script creates a new key, which cannot update an app signed with a different key. No signing secrets are included with this release. A clean rebuild may differ byte-for-byte. Verify its signature and generate a fresh checksum.

## Isolated Firebase checks

Use a local Firebase CLI compatible with the installed JDK. Testing used CLI 14 with JBR 21. In one terminal run the following.

```powershell
firebase emulators:start --only auth,database --project demo-tasakara
```

In a second terminal run the following. Use an isolated AVD and select its serial for ADB.

```powershell
node tools/firebase-test.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/android.ps1 -Emulators
adb reverse tcp:9099 tcp:9099
adb reverse tcp:9000 tcp:9000
adb install -r .expo\emulator-test.apk
```

This QA build uses a separate package, debug certificate and localhost configuration. Rebuild production using the first procedure after QA. The APK for distribution is .expo\Tasakara.apk. Never distribute emulator-test.apk.

## React web application

With dependencies installed, set TASAKARA_EMULATORS to 0, then run `npm.cmd run build:website` and `npm.cmd run website`. Open [Tasakara](http://127.0.0.1:4190/). The delivered prebuilt **Website** directory also supports `npm.cmd start` with Node.js and no package installation. Use only one server per port. See WEBSITE.md for browser limitations and sync.

For QA only, start the demo emulators, set TASAKARA_EMULATORS to 1 and export with `npx.cmd expo export --platform web --clear --output-dir .expo/react-test`. Serve the test build with `node tools/web-server.cjs .expo/react-test 4191`. Restore TASAKARA_EMULATORS to 0 before making production exports.

## Realtime Database rollout

The release folder includes the proposed database.rules.json. The repository's firebase.json selects that same file for Realtime Database. Save the currently deployed rules and review a diff before any change. Check existing clients and representative anonymized records on staging. Existing legacy cycle keys can be read, moved and deleted. Older app versions creating fresh push-ID cycle records may be rejected by the new date-key validation. Coordinate the rollout with app upgrades.

In the correct Firebase project's Realtime Database instance, the **Rules** editor expects the full JSON document including the outer rules object. Keep a rollback copy, use the simulator, then publish only with authorization and monitor denied writes. No automatic production deployment is included. See [Firebase's database rules guide](https://firebase.google.com/docs/database/security).
