// Expo generates a fresh browser entry on every production export.
const fs = require("node:fs");
const path = require("node:path");
const dir = path.resolve("web-build");
const file = path.join(dir, "index.html");
const original = fs.readFileSync(file, "utf8");
if (!/<title>Taskara<\/title>/.test(original))
  throw Error("Confirm the Expo app name and web entry");
const origin = "https://tasakara.vercel.app";
const version = require("../app.json").expo.version;
const commit = process.env.VERCEL_GIT_COMMIT_SHA || "";
const source = /^[a-f0-9]{40}$/.test(commit)
  ? '<meta name="taskara-commit" content="' + commit + '" />'
  : "";
const description =
  "Plan weekly tasks, schedule workouts and run a focus timer with Taskara. Sync your planner across Android and the web or keep it on one device.";
const preview = "docs/images/taskara-social.png";
const hasPreview = fs.existsSync(preview);
fs.copyFileSync("assets/logo.png", path.join(dir, "taskara.png"));
if (hasPreview) fs.copyFileSync(preview, path.join(dir, "taskara-social.png"));
const image = hasPreview ? "taskara-social.png" : "taskara.png";
const html = original.replace(
  "</head>",
  `
    <meta name="description" content="${description}" />
    <meta name="taskara-version" content="${version}" />
    ${source}
    <meta name="application-name" content="Taskara" />
    <meta name="theme-color" content="#9f3150" />
    <link rel="canonical" href="${origin}/" />
    <link rel="apple-touch-icon" href="/taskara.png" />
    <link rel="manifest" href="/site.webmanifest" />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="${origin}/" />
    <meta property="og:title" content="Taskara · Plan your day" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${origin}/${image}" />
    <meta property="og:image:alt" content="Taskara for Android and the web" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Taskara" />
    <meta name="twitter:image" content="${origin}/${image}" />
  </head>`,
);
fs.writeFileSync(file, html);
fs.writeFileSync(
  path.join(dir, "site.webmanifest"),
  JSON.stringify(
    {
      name: "Taskara",
      short_name: "Taskara",
      description,
      start_url: "/",
      display: "standalone",
      theme_color: "#9f3150",
      background_color: "#fff8ef",
      icons: [{ src: "/taskara.png", type: "image/png", sizes: "800x800" }],
    },
    null,
    2,
  ) + "\n",
);
const bundle = fs.readFileSync(
  path.join(dir, html.match(/<script src="([^"]+\.js)"/)[1]),
  "utf8",
);
if (
  !bundle.includes("taskara-ac750") ||
  bundle.includes("demo-tasakara") ||
  !bundle.includes(
    "https://github.com/oussama-salem/tasakara/releases/latest/download/Taskara.apk",
  ) ||
  bundle.includes("Enter Tasakara")
)
  throw Error("Wrong website configuration or download URL");
