const fs = require("node:fs");
const path = "android/app/build.gradle";
let s = fs.readFileSync(path, "utf8");
if (!s.includes("TASAKARA_EMULATORS")) {
  s = s
    .replace(
      "signingConfigs {",
      `signingConfigs {
        if (System.getenv('TASAKARA_STORE_PASS')) {
            privateRelease {
                storeFile file(System.getenv("TASAKARA_STORE"))
                storePassword System.getenv("TASAKARA_STORE_PASS")
                keyAlias "tasakara"
                keyPassword System.getenv("TASAKARA_STORE_PASS")
            }
        }`,
    )
    .replace(
      /(release\s*\{[^{}]*?)signingConfig signingConfigs.debug/,
      '$1signingConfig System.getenv("TASAKARA_EMULATORS") == "1" ? signingConfigs.debug : signingConfigs.findByName("privateRelease")',
    )
    .replace(
      "defaultConfig {",
      `defaultConfig {
        if (System.getenv("TASAKARA_EMULATORS") == "1") applicationIdSuffix ".qa"`,
    )
    .replace(
      'bundleCommand = "export:embed"',
      'bundleCommand = "export:embed"\n    extraPackagerArgs = ["--max-workers","2","--reset-cache"]',
    );
  s +=
    '\n// Rebundle when switching between the isolated QA backend and production.\ntasks.matching { it.name == "createBundleReleaseJsAndAssets" }.configureEach { outputs.upToDateWhen { false } }\n';
}
if (!s.includes('findByName("privateRelease")'))
  throw Error("Unexpected Android signing template");
fs.writeFileSync(path, s);
const manifest = "android/app/src/main/AndroidManifest.xml";
const xml = fs
  .readFileSync(manifest, "utf8")
  .replace(/ android:usesCleartextTraffic="(?:true|false)"/g, "")
  .replace(
    "<application ",
    '<application android:usesCleartextTraffic="' +
      (process.env.TASAKARA_EMULATORS === "1") +
      '" ',
  );
fs.writeFileSync(manifest, xml);

// Android may defer inexact alarms while the JS process is asleep. Enforce
// each task's own expiry at presentation and remove it from the tray at due time.
// Fail the build if the installed Expo implementation no longer matches.
const notifications =
  "node_modules/expo-notifications/android/src/main/java/expo/modules/notifications/";
function addExpiryGuard(file, anchor, guard) {
  const target = notifications + file;
  const source = fs.readFileSync(target, "utf8");
  if (source.includes("// Tasakara deadline")) return;
  if (!source.includes(anchor))
    throw Error("Review Expo notification handling in " + file);
  fs.writeFileSync(
    target,
    source.replace(anchor, "// Tasakara deadline\n" + guard + "\n" + anchor),
  );
}
addExpiryGuard(
  "service/delegates/ExpoPresentationDelegate.kt",
  "      NotificationManagerCompat.from(context).notify(",
  `
      val expiresAt = notification.notificationRequest.content.body?.optLong("expiresAt", 0L) ?: 0L
      if (expiresAt > 0 && System.currentTimeMillis() >= expiresAt) {
        Log.d("Tasakara", "Tasakara expired reminder suppressed")
        return@launch
      }
`,
);
addExpiryGuard(
  "notifications/presentation/builders/ExpoNotificationBuilder.kt",
  "    return builder.build()",
  `
    val expiresAt = content.body?.optLong("expiresAt", 0L) ?: 0L
    if (expiresAt > 0) builder.setTimeoutAfter((expiresAt - System.currentTimeMillis()).coerceAtLeast(1L))
`,
);
