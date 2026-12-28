# Building and releasing Taskara on Windows

Run commands from the project root containing package.json and tools. The tested setup used Node 24.11, npm 11.6, Android Studio JBR 21, Android SDK and Build Tools 36, NDK 27.1 and the Gradle wrapper. The Expo native directory is generated locally.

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
Get-FileHash -Algorithm SHA256 .expo\Taskara.apk
```

The package configuration forces expo-notifications to compile from source. tools/verify.ps1 checks the deadline guard in the final DEX. The build script runs Android prebuild, configures release signing and cleartext policy, inserts the expiry checks in the installed Android notification module and builds three ABIs. Use this script after every fresh dependency install. Plain Gradle, EAS and Expo Go do not apply these local steps automatically. A change to the Expo module may require rechecking the two insertion points. For the same generated native project, -SkipPrebuild avoids regeneration.

The script uses a local release keystore and Windows DPAPI-protected password under the user's profile. Preserve that signing identity securely for future updates. The build stops if the existing keystore or protected password is missing, or if the certificate fingerprint changes. Restore the original signing environment before retrying. No signing secrets are included with this release. A clean rebuild may differ byte-for-byte. Verify its signature and generate a fresh checksum.

## Publishing a stable release

Use the Windows signing profile with Git Credential Manager signed in to the repository. Run from a clean checkout of `tasakara-android-release`. Review and commit the product changes first. Include a short English entry such as `## 1.2.2 (6)` in the [changelog](CHANGELOG.md) or let the script collect commit subjects since the last stable tag. Commit messages used for release notes must be suitable for public readers.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/release.ps1 -Version 1.2.2
```

Choose a fresh stable version. The script checks the remote, version history and signing identity, updates the manifests, installs locked dependencies, runs tests, builds both clients and verifies the signed APK. It stages only the version files and changelog. The APK, versioned copy, notes and checksums go to the Windows Desktop under **Taskara-Release**. A second copy of **Taskara.apk** goes directly on the Desktop.

The script pushes the tested commit and tag, checks Vercel and verifies the release assets against local bytes before publishing. The permanent download is checked after publication. For review, append `-DraftOnly` to stop after the private draft is verified. The branch and tag will already be public.

After a network interruption or to publish a reviewed draft, keep the same checkout, tag and ignored `.expo/releases` directory. Resolve the reported issue and run the same command with `-Resume`. Without a checkpoint, rerun the original command. A conflicting tag, release or asset stops the operation. Do not repoint a published tag. Use a new version for a changed binary.

Use `git push origin tasakara-android-release` for ordinary website updates. Documentation edits alone do not need an APK release. Review the branch diff and fast-forward the default branch for changes that should appear on the GitHub homepage.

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

This QA build uses a separate package, debug certificate and localhost configuration. Rebuild production using the first procedure after QA. The APK for distribution is .expo\Taskara.apk. Never distribute emulator-test.apk.

## React web application

With dependencies installed, set TASAKARA_EMULATORS to 0, then run `npm.cmd run build:website` and `npm.cmd run website`. Open [Taskara](http://127.0.0.1:4190/). The delivered prebuilt **Website** directory also supports `npm.cmd start` with Node.js and no package installation. Use only one server per port. See WEBSITE.md for browser limitations and sync.

For QA only, start the demo emulators, set TASAKARA_EMULATORS to 1 and export with `npx.cmd expo export --platform web --clear --output-dir .expo/react-test`. Serve the test build with `node tools/web-server.cjs .expo/react-test 4191`. Restore TASAKARA_EMULATORS to 0 before making production exports.

## Realtime Database rollout

The release folder includes the proposed database.rules.json. The repository's firebase.json selects that same file for Realtime Database. Save the currently deployed rules and review a diff before any change. Check existing clients and representative anonymized records on staging. Existing legacy cycle keys can be read, moved and deleted. Older app versions creating fresh push-ID cycle records may be rejected by the new date-key validation. Coordinate the rollout with app upgrades.

In the correct Firebase project's Realtime Database instance, the **Rules** editor expects the full JSON document including the outer rules object. Keep a rollback copy, use the simulator, then publish only with authorization and monitor denied writes. No automatic production deployment is included. See [Firebase's database rules guide](https://firebase.google.com/docs/database/security).
