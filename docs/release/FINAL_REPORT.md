# Tasakara Android and React verification • 27 December 2026

The local verification package contains a signed standalone APK and a separate React website for testing. The 128 checks in the automated matrix passed. No cloud build, store upload, production Firebase deployment or live user record access was used. Production rollout remains subject to the limits below.

| Item | Verified result |
|---|---|
| Package | com.anonymous.tasakara |
| App | Tasakara 1.2.0, version code 4 |
| Minimum and target SDK | 24 and 36 |
| Size | 61,569,494 bytes (58.72 MiB) |
| CPU architectures | arm64-v8a, armeabi-v7a, x86_64 |
| Signing | APK Signature Scheme v2, CN=Tasakara Android Release |
| Certificate SHA-256 | 406f345b37cbde74c34e091005143260e2b04dc5ee2e0ed2347aa046892d2a26 |
| APK SHA-256 | e5bae6114c5f12b7cb9c3f16ff01eefa0f1c9fe5edb2f6e8fe6166a618d80b30 |
| Main file | Tasakara.apk |
| Second copy | Tasakara-Release\Tasakara.apk |

The build, verified file, installed base APK and both Desktop copies matched. The 16 KB zip alignment check passed. The APK includes a 3,212,280-byte Hermes bundle, 22 font files, 282 PNG/WebP resources and launcher icon metadata. The manifest denies backup and cleartext. Permissions cover Internet, network state, notifications, vibration, wake lock, boot rescheduling and an internal non-exported receiver permission. No storage access, overlay, biometric or advertising ID permission was found.

## What changed

The original checkout was preserved on a separate local branch. The baseline passed 19 tests but its original JS crashed at native Auth initialization on the emulator. Native persistence, the offline queue, dates, timers and reminders were reworked. The AI feature was removed from the runtime per the updated request. No assistant screen or chatbot service appeared in the release source map. See CHANGELOG.md and TEST_RESULTS.md for coverage.

The previous Android candidate once displayed an expired reminder after OS batching. The release now compiles the notification code from source. The signed APK includes the native expiry check. In testing it suppressed a reminder delivered 57 seconds after its deadline. The Android cycle screen includes an animated overview, a last-day shortcut, a link to the next estimate and recent interval history.

## React website

Open [Tasakara on this computer](http://127.0.0.1:4190/). The website uses React DOM, a desktop sidebar, weekly agenda, an animated calendar and clock, a Focus panel and separate responsive pages for tasks, Gym, Cycle and Settings. The release includes the production export and project ZIP under Website. See WEBSITE.md for startup and sync details.

Use **Sync with my phone** with the same Firebase account on both devices. Live changes in both directions were confirmed with synthetic accounts in local emulators. Active timers, display preferences and private alert choices remain device-specific. The browser needs notification permission and an open tab. Local planners are independent. No public website or Firebase rule update was deployed.

## Planner features

Open **Home → Gym plan** to preview three sessions and add them as editable tasks. This beginner preset includes two schedule choices and one or two sets. It leaves a recovery day between sessions and advises qualified adult supervision for minors. See [Mayo Clinic guidance](https://www.mayoclinic.org/healthy-lifestyle/tween-and-teen-health/in-depth/strength-training/art-20047758).

Enable the cycle tracker in Settings. Log a start in Cycle and choose Private reminders, an advance interval and a time. Start day and ovulation alerts are optional. Notification text omits cycle details. Predictions cover the next estimated cycle and depend on the recorded date and chosen length. They are unsuitable for contraception or diagnosis. In account mode, cycle records synchronize to the owner's database. Device-only mode avoids cloud sync and erases its planner on explicit erase/sign-out.

## Firebase and security

The configured client key matched the registered Web app. A [Firebase client API key](https://firebase.google.com/docs/projects/api-keys) identifies the project and may be distributed with Firebase apps. Authorization depends on Auth and [Realtime Database rules](https://firebase.google.com/docs/database/security). Admin credentials, signing secrets and paid provider keys must stay outside the app. The release checks found no private credential file or tested secret marker. This was a targeted review.

The proposed database.rules.json was checked with a local demo project. Before rollout, compare it with the deployed rules, test client upgrades on staging and review API restrictions, quotas and App Check. Test both native and browser access when changing client restrictions.

The app encrypts native planner snapshots and Firebase session values with authenticated encryption and a key protected through SecureStore. Synced data does not have end-to-end encryption. Web persistence and system notification metadata have different protections. Titles are hidden in task alerts by default.

The production dependency audit dropped from 30 package findings (4 critical) to 17 (9 high, 8 moderate, 0 critical). The remaining groups include Expo tooling, SVG dependencies, Firestore gRPC and archive or image tooling. An npm finding alone does not establish exploitability in the signed app. Test SDK changes separately.

## Remaining boundaries

Only a virtual Pixel 9a on Android 16 was available. The signed file was exercised offline. Account, recovery, database rules and reconnect tests used emulators and a separate QA build. Production account flows, email delivery, physical ARM devices, manufacturer-specific power management, older Android versions, iOS and browsers other than Edge remain unverified. The web edition was tested locally. Compare the local signing certificate with any previously distributed app before attempting an in-place upgrade.

Android can batch local reminders. The app checks expiry at display and uses a tray timeout. Force-stopping can suspend alarms until reopening. Cross-device changes reach a phone after sync. The app schedules up to 60 upcoming entries at a time. Account deletion involves separate database and authentication operations. A French navigation option is available. Other screens remain primarily in English.
