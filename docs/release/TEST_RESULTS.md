# Tasakara test record

## Automated scope

| Suite | Passed | Failed | Scope |
|---|---:|---:|---|
| Jest, 11 suites | 81 | 0 | Unit and component tests, mocked integrations, retained offline parser tests |
| Firebase Emulator Suite | 42 | 0 | Synthetic auth, access rules, atomic patches, legacy records, workouts, sync |
| Time zones | 5 | 0 | Casablanca, New York, Tokyo, Honolulu, Paris |
| Total | 128 | 0 | Latest passing runs, excluding repeats and the 19-test baseline |

The count excludes device walkthroughs, build gates, and previously failed attempts. The original app failed to launch with its native Firebase adapter despite passing its 19 tests. A later 1.1.0 real-time alarm check on the emulator caught an expired task alert at 19:20:05 for a 19:20 deadline. That file is superseded. Gradle selected the published notification library and bypassed the patched Kotlin. From 1.1.1 the project compiles expo-notifications from source and checks the DEX for the native suppression branch.

## Test environments

The production-signed APK uses the actual Firebase project configuration. Testing used airplane mode with Wi-Fi and data disabled, a synthetic device-only planner, no Metro, and Android Debug Bridge on a read-only Pixel 9a Android 16 API 36 x86_64 emulator. The separate QA client used local Auth and Database emulators with ADB reverse and synthetic accounts. No calls to production user records were used for testing.

In the QA client, login persisted across force-stop, offline edits survived relaunch, the pending count dropped to zero when the database connection returned and the second account had a separate list. A later QA build preserved that signed-in account during migration to encrypted persistence and returned to login after sign-out. The QA client is excluded from delivery. Emulator password reset tests cover the request, not a live inbox.

## Signed build 1.2.0 (4)

- The Pixel 9a cold launch took 1,884 ms in one offline run. The installed base APK had the same SHA-256 as the build and both Desktop copies. Android apksigner v2, 16 KB ZIP alignment, DEX deadline check, embedded Hermes bundle, font and image checks passed.
- The device-only planner survived an upgrade. Checked priority changes, completion, reopening and removal, as well as adding the three workout checklists. A paused timer retained 24:57 across force-stop. The elapsed timer was checked after backgrounding. A prior candidate completed a real short break and saved one history record.
- A synthetic 6 December start and 10 December last day gave five days and an estimate of 3 January. Checked the private reminders for 1 and 3 January at 09:00. These future alarms were inspected as schedules.
- A task notification appeared at 00:29:50 and cleared at its 00:30 deadline. Another alarm for a 00:35 deadline arrived at 00:35:57.073. Android Logcat recorded native suppression and the expired alert was absent. Automatic checks cover completed, deleted, expired and disabled reminders.
- Checked portrait, landscape, larger type (1.3) and tablet-sized views on the same AVD. Configurations included 720×1560, 1080×2160 and 1280×1920. No app crash or app ANR was found in the final review. Android System UI briefly stalled under load earlier. One PSS sample was 103,886 KiB. This is a snapshot, not a sustained performance measurement.
- TypeScript and Expo ESLint passed. Expo Doctor reported 18 of 18 checks in the compatibility run. Dependency audit findings are documented in FINAL_REPORT.md.

## Browser and synchronization

These end-to-end observations are separate from the numeric total. Microsoft Edge ran the production React export on loopback, using a temporary browser profile and device-only data. Tested selected agenda dates, task editing, checklist state, duplication, deletion and undo, back and forward navigation, two cycle records and interval display, Gym scheduling, timer pause and resume across reload, dark mode, search and local erase. Reviewed desktop and mobile screenshots. Checked all six routes at widths 320, 390, 768 and 1024 and the desktop layout at 1440 pixels.

The QA web export and separate Android QA package used the same isolated synthetic account. A React-created task appeared on Android. Checking it off on Android immediately updated the open browser. Reopening it on the web updated Android. The browser recovered the account and the shared tracker and Gym records after reload, then cleared its cache and signed out. A fresh web signup showed an empty planner. A saved task came back from the emulator after clearing the cache and signing in again. The synthetic test account was then deleted from the emulator. No production database writes were needed. Real mail delivery, sleeping-tab notifications and multi-user contention under load remain unverified.

## Acceptance checklist

| Criterion | Result | Evidence and scope |
|---|---|---|
| Application launches | PASS | Signed file cold-started offline on API 36 |
| No startup crashes | PASS | Repeated launches and Android crash buffer review |
| No infinite loading | PASS | Login and local planner became interactive in the tested runs |
| No critical TypeScript errors | PASS | TypeScript no-emit check |
| Existing tests | PASS | Original suites retained |
| New regressions | PASS | Planner, dates, UI, storage, reminders, cycles and Gym |
| Authentication | PASS | Isolated Auth registration, login, invalid inputs, duplicate and password checks |
| Authentication persists | PASS | Android QA force-stop, relaunch and migration |
| Logout | PASS | QA app plus Auth emulator |
| User isolation | PASS | Cross-UID reads and writes denied, separate account checked |
| Create task | PASS | Android title, time and advance reminder saved |
| Edit task | PASS | Android task editor plus automated task changes |
| Delete task | PASS | Android removal and database deletion |
| Complete task | PASS | Complete, reopen, recurrence checked in Android walkthroughs |
| Reminders | PASS | Android schedule, delivery, expiry checks and mocked cancellation |
| Notification permission | PASS | Android refusal and grant on earlier candidate, simulated revocation |
| Pomodoro pause and resume | PASS | Android and timer tests |
| Pomodoro background | PASS | Background break, timer deadline recovery |
| Pomodoro history | PASS | Android history row and duplicate prevention tests |
| AI fallback | BLOCKED | Superseded by explicit removal. Dormant parser tests do not represent an APK feature |
| Period tracker | PASS | Android synthetic calendar, duration, reminders, changes and rules |
| Calendar accuracy | PASS | Local date tests, leap day, invalid dates, five time zones |
| Persistent settings | PASS | Theme and tracker settings restored after relaunch and upgrade |
| Themes | PASS | Theme selection and rendering observed |
| Offline functionality | PASS | Production local planner plus separate QA reconnect |
| Navigation | PASS | Main destinations and back navigation during walkthrough |
| No visible placeholder | PASS | Reviewed main routes. Assistant entry removed |
| No obvious layout problem | PASS | Reviewed the tested window sizes and main screens |
| Keyboard overlap | PASS | Task save action remained above the keyboard |
| Private API keys | PASS | Targeted artifact scan, source map and configuration review |
| Unnecessary permissions | PASS | Manifest exclusions and final permission review |
| No known critical data loss | PASS | Tested pending changes, separation, restoration, interrupted work and storage failures. Multi-client contention was not stress-tested |
| Release build | PASS | Gradle assembleRelease |
| Signature | PASS | Android apksigner verification |
| Standalone install | PASS | Exact signed file installed and opened without Metro |
| Desktop delivery | PASS | File presence and size checked using Windows DesktopDirectory |
| Desktop checksum | PASS | Compared APK in build output, verified file, emulator and both copies |
| Reports | PASS | Release notes, test matrix, build instructions, website notes and changelog |

The updated AI requirement passes. The assistant and provider calls are absent from the runtime. The original fallback row stays marked BLOCKED so it cannot be mistaken for a tested feature.
