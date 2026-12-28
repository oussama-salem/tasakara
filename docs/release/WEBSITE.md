# Taskara · React web edition

Visit [Taskara on the web](https://tasakara.vercel.app) or open [Taskara on this computer](http://127.0.0.1:4190/) in Edge. The server listens only on this computer. If it is stopped, open PowerShell in the delivered **Taskara-Release\Website** folder and run `npm.cmd start`. This uses the installed Node.js runtime and the included production build. No package installation is needed for the prebuilt site. Keep that terminal open while using the site.

## Connecting Android

1. Choose **Sync with my phone** on the website and enter the same email and password used with the Android app.
2. Look for **Synced**. A connected planner exchanges changes automatically. Offline changes queue on that device. Leave the app or browser open after reconnecting until queued writes complete.
3. In **Settings**, enable **Show period & cycle tracker** to add Cycle to navigation. Both devices can edit the same history. Each device controls its own private notifications.

| Shared through the signed-in account | Local to a device or browser profile |
| --- | --- |
| Tasks, priority, recurrence, checklists, reminder times and workout completion | Notification permission, private cycle alert choices and task title visibility |
| Profile, color theme, default priority, tracker visibility and master reminder preference | Light or dark appearance, navigation language and system sound settings |
| Focus settings and completed history, cycle starts, duration and cycle preferences | Running or paused timer and unsent changes |

**Use on this device** keeps an independent, local planner. It has no automatic account migration. Signing out of that planner erases it. For local data use the same browser profile and address, including the port. Use one tab for offline edits. Wait for sync before signing out or clearing data. Avoid simultaneous edits to the same item offline, as the most recent accepted write can replace earlier changes.

A browser needs permission and an open page for reminders. Sleeping tabs and device power settings can delay them. On Android, the app maintains its own alarm schedule after receiving changes. An offline or force-stopped phone cannot immediately see a change made on the website. The browser cache lacks Android's native encrypted storage. Use a trusted browser profile.

## Source and production export

The delivered **Taskara-React-Source.zip** includes the React 19 and TypeScript project with shared domain logic. The browser interface uses React DOM in `src/navigation/AppNavigator.web.tsx`, `src/navigation/Welcome.web.tsx` and `src/web`. It includes a separate desktop navigation layout, weekly agenda, task editor, Focus dial, Gym, Cycle, Settings and responsive styles. Expo and Metro compile these components and the shared data layer. The small index file in the build is the React application's browser entry point. Open the HTTP address above.

To build from source, extract the ZIP into a separate folder and run these commands from its project root with Node.js and npm installed.

```powershell
npm.cmd ci
$env:TASAKARA_EMULATORS = '0'
npm.cmd run build:website
npm.cmd run website
```

The source server also uses port 4190. Run one server at a time. `npm.cmd run web` starts the development environment. For public hosting, only the production export in **site** (or **web-build** in the project) belongs on an HTTPS host. Review Firebase rules, API restrictions and authorized domains before deployment. Vercel builds the production branch with `npm ci` and `npm run build:website`, serving `web-build`. The download button always links to the latest stable GitHub asset named `Taskara.apk`.

## Verification

Microsoft Edge tested local mode against the production export. Separate QA builds used Firebase Auth and Realtime Database emulators under demo-tasakara. Two independent browser profiles exchanged completion and reopening events. In the Android interoperability test, a web-created task appeared on Android. Completing it on Android updated the open website. Reopening it on the website updated the phone. The browser retained the session after reloading. Separate rule checks covered workout and cycle records. No production user accounts were used.
