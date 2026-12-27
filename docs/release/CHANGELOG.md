# Tasakara 1.2.0 (4)

- Added a separate React DOM interface for the web with a responsive weekly planner, desktop navigation, animated calendar and clock, completion ring and light and dark themes.
- Connected the website and Android app to the same account-scoped Firebase records, including workout checklists, cycle history and completed Focus sessions. Added browser sync status, offline queuing and notification permission controls.
- Added visual cycle progress, a recent interval chart, direct navigation to the next estimate and a last-day control. Kept private reminders local to each device.
- The Website folder includes a production React build, a Node.js local server and the source project.

## 1.1.1 (3)

- Forced a source build of expo-notifications. The previous precompiled module skipped the Android deadline guard. Added a DEX check and verified suppression of a delayed reminder on 1.2.0.

## 1.1.0 (2)

- Fixed the original native authentication startup failure. Added encrypted native credentials and planner snapshots, session migration, account isolation, a persistent sync queue and device-only use.
- Reworked Home, Tasks, Focus, Cycle, Settings and account forms with the existing logo, pastel themes, dark variants, safer keyboard handling and navigation.
- Added task search, filters, sorting, checklist progress, repeat, duplication, undo, native date and time selection and privacy controls.
- Added the first deadline check. Skip expired, completed, deleted or muted tasks, reconcile scheduled alarms and expire Android notifications at the task deadline.
- Added a three-day gym schedule, two training volumes, selectable time, workout checklists, progress and optional advance reminders.
- Improved timer recovery from background and restart and protected against duplicate sessions.
- Added recorded duration highlighting, cycle history editing, estimate recalculation, optional private cycle alarms and a configurable time. Estimates are explicitly labeled.
- Removed the AI assistant from the app at the user's request. Preserved dormant source separately.
- Restricted Android permissions, disabled backup and production cleartext, updated compatible packages and added candidate per-account Realtime Database validations. No production rule changes were applied.
