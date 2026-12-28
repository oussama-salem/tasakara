# Taskara 1.2.1 verification

| Check | Result |
| --- | --- |
| TypeScript and Expo dependency compatibility | Passed |
| Jest | 84 tests in 12 suites passed |
| Time zone regressions | Casablanca, New York, Tokyo, Honolulu and Paris passed |
| Firebase Auth and Realtime Database emulators | 42 checks passed, including cross-account access denial, legacy records, checklist updates, cycle history and workouts |
| Web production export | Passed. Edge exercised desktop and narrow layouts, device-only tasks, workouts, weekly navigation and full-screen focus. |
| Android release | Gradle assembled a standalone release with a production Hermes bundle. Signature, alignment, permissions, packaged assets, configuration and native notification deadline checks passed. |
| Android upgrade | Installed 1.2.1 over signed 1.2.0 on an isolated Android 16 x86-64 emulator. A saved task survived the update. The installed base APK matched the release SHA-256. |
| Device-only mode | Android retained the planner and sample cycle history after an offline cold start. |
| Android and web sync | A 1.2.1 Android QA build and a 1.2.1 React export shared a demo account. A web-created task appeared on Android. Completion on Android and reopening on the web reached the other client live. |
| Browser sync | Two separate Edge profiles exchanged completion and reopening events against the local emulators. The signed-in session and task survived a reload. |

These checks used synthetic records. They do not exercise production user accounts, change deployed database rules or establish performance on physical phones. Android reminder delivery also depends on permissions and system scheduling. Dependency compatibility checks do not replace dependency security review.

See [build and test commands](BUILD_INSTRUCTIONS.md) and [artifact details](FINAL_REPORT.md).
