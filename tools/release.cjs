const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  preflight,
  compare,
  publish,
  website,
  remote,
} = require("./github-release.cjs");
const [version, ...flags] = process.argv.slice(2);
const branch = "tasakara-android-release";
const tag = "v" + version;
const check = (value, reason) => {
  if (!value) throw Error(reason);
};
check(
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version),
  "Use a stable x.y.z version.",
);
const dir = path.resolve(".expo/releases", tag);
const progress = path.join(dir, "progress.json");
const json = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const write = (file, data) => {
  const tmp = file + ".tmp-" + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
  fs.renameSync(tmp, file);
};
const hash = (p) =>
  createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const run = (command, ...args) =>
  execFileSync(command, args, { stdio: "inherit" });
const ps = (file, ...args) =>
  run(
    "powershell.exe",
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    file,
    ...args,
  );
const cmd = (script) =>
  run(
    "powershell.exe",
    "-NoProfile",
    "-Command",
    script + "\nexit $LASTEXITCODE",
  );
const versionFiles = [
  "app.json",
  "package.json",
  "package-lock.json",
  "docs/release/CHANGELOG.md",
];
const apk = path.join(dir, "Taskara.apk");
const versioned = path.join(dir, "Taskara-" + tag + ".apk");
const sha = () => git("rev-parse", "HEAD");
// Check the commits that will become public, including files removed in later commits.
function reviewOutgoing(upstream, head) {
  for (const commit of git("rev-list", upstream + ".." + head)
    .split("\n")
    .filter(Boolean)) {
    const files = git(
      "diff-tree",
      "--no-commit-id",
      "--name-only",
      "-r",
      "-m",
      "--diff-filter=ACMR",
      commit,
    ).split("\n");
    check(
      !files.some((f) =>
        /(^|\/)(\.env(?!\.example$)|service[-_]?account|credentials\.json|CODEX_PROGRESS\.md)|\.(key|jks|p12|pem|keystore|pfx|dpapi|apk|aab)$/i.test(
          f,
        ),
      ),
      "Sensitive file or build artifact in outgoing history. Review before release.",
    );
    const scan = spawnSync(
      "git",
      [
        "grep",
        "-I",
        "-q",
        "-E",
        "(-----BEGIN ([A-Z ]+ )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,}|gsk_[A-Za-z0-9]{24,}|sk-or-v1-[A-Za-z0-9]{24,})",
        commit,
        "--",
      ],
      { stdio: "ignore" },
    );
    check(
      scan.status === 1,
      "Potential private key, token or failed Git scan. Inspect locally.",
    );
  }
}
function history() {
  const versions = git("log", "--all", "--format=%H", "--", "app.json").split(
    "\n",
  );
  return versions.map((c) => JSON.parse(git("show", c + ":app.json")).expo);
}
function metadata() {
  const app = json("app.json").expo,
    lock = json("package-lock.json");
  check(
    app.android.package === "com.anonymous.tasakara" && app.name === "Taskara",
    "Unexpected app identity.",
  );
  check(
    [
      app.version,
      json("package.json").version,
      lock.version,
      lock.packages[""].version,
    ].every((v) => v === version),
    "Version files disagree.",
  );
  check(
    Number.isInteger(app.android.versionCode) &&
      app.android.versionCode > 0 &&
      app.android.versionCode <= 2100000000,
    "Invalid Android version code",
  );
  return app.android.versionCode;
}
function prepare(state) {
  const app = json("app.json"),
    pkg = json("package.json"),
    lock = json("package-lock.json");
  check(compare(version, app.expo.version) >= 0, "Refusing a downgrade.");
  const prior = history();
  check(
    prior.every((x) => !x.version || compare(x.version, version) <= 0),
    "A newer application version exists in Git history.",
  );
  const highest = Math.max(0, ...prior.map((x) => x.android?.versionCode || 0));
  if (app.expo.version !== version) {
    check(
      !flags.includes("--tested"),
      "Prepared APK requires the already committed version.",
    );
    app.expo.version =
      pkg.version =
      lock.version =
      lock.packages[""].version =
        version;
    app.expo.android.versionCode = highest + 1;
    write("app.json", app);
    write("package.json", pkg);
    write("package-lock.json", lock);
  }
  const code = metadata();
  check(
    prior.every(
      (x) => x.version === version || (x.android?.versionCode || 0) < code,
    ),
    "Android version code must increase.",
  );
  const file = versionFiles[3];
  const log = fs.readFileSync(file, "utf8");
  if (!log.includes("## " + version + " ")) {
    const last = state.previous;
    const commits = git(
      "log",
      "--no-merges",
      "--format=- %s",
      last + "..HEAD",
      "--",
      "src",
      "App.tsx",
      "app.json",
      "tools",
      "package.json",
    );
    check(
      commits,
      "Prepare a changelog entry covering the actual app changes.",
    );
    check(/^# /m.test(log), "Missing changelog title");
    fs.writeFileSync(
      file,
      log.replace(
        /^(# [^\n]+\n)/,
        "$1\n## " + version + " (" + code + ")\n\n" + commits + "\n",
      ),
    );
  }
  check(
    fs.readFileSync(file, "utf8").includes("## " + version + " (" + code + ")"),
    "Changelog version mismatch",
  );
  state.code = code;
  state.files = Object.fromEntries(versionFiles.map((p) => [p, hash(p)]));
  write(progress, state);
}
function notes(state) {
  const text = fs.readFileSync(versionFiles[3], "utf8");
  const section = text.split(/^## /m).find((s) => s.startsWith(version + " "));
  check(
    section?.startsWith(version + " (" + state.code + ")"),
    "Changelog must include version and Android version code.",
  );
  const intro =
    "Taskara " +
    tag +
    " brings the Android planner and its [web companion](https://tasakara.vercel.app) together. Use one account for sync, or keep a planner on a single device.";
  const gallery = "docs/images/taskara-social.png";
  const preview = fs.existsSync(gallery)
    ? "![Android and web preview](https://raw.githubusercontent.com/oussama-salem/tasakara/" +
      tag +
      "/" +
      gallery +
      ")\n\n"
    : "";
  return (
    intro +
    "\n\n" +
    preview +
    "## What's new\n\n" +
    section.slice(section.indexOf("\n")).trim() +
    "\n\n## Installation and upgrades\n\n" +
    "- Android 7.0 or newer, ARM64, ARMv7 and x86-64. Version code " +
    state.code +
    ".\n" +
    "- Download **Taskara.apk** or **Taskara-" +
    tag +
    ".apk** and compare its SHA-256 with SHA256SUMS.txt. Both downloads contain the same signed standalone app.\n" +
    "- Open the APK on Android. If prompted, allow installation for the download source and turn that permission back off afterwards.\n" +
    "- To upgrade, install over the earlier build signed with the same certificate. Keep the existing app installed to preserve local data.\n\n" +
    "**SHA-256**\n\n`" +
    state.hash +
    "`\n\n" +
    "## Known limitations\n\nAndroid may delay notifications. Expired task alerts are suppressed. Browser reminders need an open page. Active countdowns and private cycle alert choices stay on their device. Device-only planners do not sync. Cycle estimates are approximate.\n"
  );
}
function deliver(state) {
  check(hash(apk) === state.hash, "APK fingerprint mismatch");
  ps("tools/verify.ps1", "-Apk", apk);
  fs.copyFileSync(apk, versioned);
  const sums = ["Taskara.apk", path.basename(versioned)]
    .map((name) => state.hash + "  " + name + "\n")
    .join("");
  fs.writeFileSync(path.join(dir, "SHA256SUMS.txt"), sums);
  fs.writeFileSync(path.join(dir, "notes.md"), notes(state));
  const desktop = process.env.TASKARA_DESKTOP;
  const folder = path.join(desktop, "Taskara-Release");
  fs.mkdirSync(folder, { recursive: true });
  for (const [source, target] of [
    [apk, path.join(desktop, "Taskara.apk")],
    ...[
      apk,
      versioned,
      path.join(dir, "SHA256SUMS.txt"),
      path.join(dir, "notes.md"),
    ].map((p) => [p, path.join(folder, path.basename(p))]),
  ]) {
    if (fs.existsSync(target)) {
      if (hash(target) === hash(source)) continue;
      const backup = path.join(
        folder,
        "Backups",
        new Date().toISOString().replace(/[:.]/g, "-"),
      );
      fs.mkdirSync(backup, { recursive: true });
      fs.copyFileSync(
        target,
        path.join(backup, path.basename(target)),
        fs.constants.COPYFILE_EXCL,
      );
    }
    fs.copyFileSync(source, target);
    check(hash(source) === hash(target), "Desktop delivery mismatch");
  }
}

function verifyTree(state) {
  const status = git("status", "--porcelain=v1", "--untracked-files=all");
  for (const line of status.split("\n").filter(Boolean)) {
    const filename = line.trim().replace(/^M +/, "");
    check(
      !state.commit &&
        versionFiles.includes(filename) &&
        state.files?.[filename] === hash(filename),
      "Unexpected worktree change. Review before resuming.",
    );
  }
  check(
    Object.entries(state.files).every(([file, sum]) => hash(file) === sum),
    "Prepared release files changed.",
  );
}
async function main() {
  const resume = flags.includes("--resume");
  check(
    version.split(".").every((n) => Number.isSafeInteger(Number(n))),
    "Version segment too large.",
  );
  check(
    resume === fs.existsSync(progress),
    resume
      ? "No release checkpoint for this version."
      : "Release checkpoint exists. Use -Resume.",
  );
  const state = resume ? json(progress) : { base: sha(), version };
  check(state.version === version, "Wrong release checkpoint");
  await preflight(
    version,
    state.commit || state.base,
    resume && !!state.commit,
  );
  check(sha() === (state.commit || state.base), "Release baseline changed.");
  if (!resume) {
    check(
      !git("status", "--porcelain=v1", "--untracked-files=all"),
      "Review and commit intended changes first. The release task stages version files only.",
    );
    const upstream = remote("refs/heads/" + branch);
    git("fetch", "origin", "--tags", branch);
    git("merge-base", "--is-ancestor", upstream, sha());
    reviewOutgoing(upstream, sha());
    const latest = git("tag", "--sort=-v:refname", "--list", "v*")
      .split("\n")
      .find((t) => /^v\d+\.\d+\.\d+$/.test(t));
    const base = latest || upstream;
    state.previous = base;
    git("merge-base", "--is-ancestor", base, sha());
    const product = [
      "App.tsx",
      "app.json",
      "src/",
      "assets/",
      "index.ts",
      "tools/configure-android.cjs",
      "package-lock.json",
      "package.json",
      "metro.config.js",
    ];
    check(
      git("diff", "--name-only", base, "HEAD", "--", ...product),
      "No application changes since the last release. Use a normal push for documentation.",
    );
    fs.mkdirSync(dir, { recursive: true });
    prepare(state);
  }
  verifyTree(state);
  const code = metadata();
  check(code === state.code, "Recorded code is inconsistent.");
  check(
    !flags.includes("--tested") ||
      (state.base === sha() && git("status", "--porcelain") === ""),
    "Prepared APK requires a clean product commit.",
  );
  if (!state.hash) {
    const tested = flags.indexOf("--tested");
    if (tested === -1) cmd("npm.cmd ci --include=dev");
    else
      check(
        hash(".expo/Taskara.apk") === flags[tested + 1].toLowerCase(),
        "Reviewed APK SHA mismatch.",
      );
    cmd("npm.cmd run typecheck");
    cmd("npm.cmd test -- --runInBand");
    run("node", "tools/timezones.cjs");
    cmd("npx.cmd expo install --check");
    cmd("npm.cmd run build:website");
    if (tested === -1) ps("tools/android.ps1");
    ps("tools/verify.ps1");
    verifyTree(state);
    fs.copyFileSync(".expo/Taskara.apk", apk);
    state.hash = hash(apk);
    if (tested !== -1)
      check(
        state.hash === flags[tested + 1].toLowerCase(),
        "The reviewed APK changed during testing.",
      );
    write(progress, state);
  }
  deliver(state);
  if (!state.commit) {
    verifyTree(state);
    if (git("status", "--porcelain")) {
      git("add", "--", ...versionFiles);
      git("diff", "--cached", "--check");
      run(
        "git",
        "commit",
        "-m",
        "Release Taskara " + tag,
        "--",
        ...versionFiles,
      );
    }
    state.commit = sha();
    write(progress, state);
  }
  verifyTree(state);
  const ref = "refs/heads/" + branch,
    tagRef = "refs/tags/" + tag;
  const head = remote(ref);
  if (head !== state.commit) {
    git("merge-base", "--is-ancestor", head, state.commit);
    reviewOutgoing(head, state.commit);
    run("git", "push", "origin", state.commit + ":" + ref);
  }
  check(remote(ref) === state.commit, "Deployment branch mismatch");
  if (!git("tag", "--list", tag)) run("git", "tag", tag, state.commit);
  check(
    git("rev-parse", tagRef) === state.commit,
    "Tag already points elsewhere",
  );
  if (!remote(tagRef)) run("git", "push", "origin", tagRef);
  check(remote(tagRef) === state.commit, "Published tag conflict");
  const draftOnly = flags.includes("--draft");
  if (!draftOnly) await website(state.commit);
  await publish(dir, version, state.commit, draftOnly);
  console.log(
    draftOnly ? "Draft verified" : "Stable release verified",
    tag,
    "Android",
    code,
    state.commit,
    state.hash,
  );
  console.log(
    "APK bytes",
    fs.statSync(apk).size,
    "Release notes",
    path.join(dir, "notes.md"),
  );
  console.log("Desktop", path.join(process.env.TASKARA_DESKTOP, "Taskara.apk"));
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
