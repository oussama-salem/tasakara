// GitHub release operations. The token stays in this process and is sent only to GitHub.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const repo = "oussama-salem/tasakara";
const api = "https://api.github.com/repos/" + repo;
const production = "https://tasakara.vercel.app";
const branch = "tasakara-android-release";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const check = (ok, reason) => {
  if (!ok) throw Error(reason);
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const digest = (data) => createHash("sha256").update(data).digest("hex");
function credentials() {
  const response = execFileSync("git", ["credential", "fill"], {
    input: "protocol=https\nhost=github.com\npath=" + repo + ".git\n\n",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "Never" },
    stdio: ["pipe", "pipe", "ignore"],
    encoding: "utf8",
  });
  const token = response.match(/^password=([^\r\n]+)/m)?.[1];
  check(token, "Sign into GitHub with Git Credential Manager.");
  return token;
}
let token;
async function request(route, method = "GET", payload) {
  const upload = Buffer.isBuffer(payload);
  const url =
    (upload ? api.replace("api.github.com", "uploads.github.com") : api) +
    route;
  const response = await fetch(url, {
    method,
    redirect: "error",
    headers: {
      "User-Agent": "Taskara-Release",
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + (token ??= credentials()),
      "Content-Type": upload
        ? route.endsWith(".apk")
          ? "application/vnd.android.package-archive"
          : "text/plain"
        : "application/json",
    },
    body: upload ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(upload ? 600000 : 60000),
  });
  check(
    response.ok,
    method + " " + route.split("?")[0] + " returned " + response.status,
  );
  return response.json();
}
async function download(url, asset = false) {
  // Never forward GitHub credentials to the signed storage URL.
  const headers = asset
    ? {
        Accept: "application/octet-stream",
        Authorization: "Bearer " + (token ??= credentials()),
      }
    : {};
  const signal = AbortSignal.timeout(360000);
  let r = await fetch(url, {
    headers,
    redirect: asset ? "manual" : "follow",
    signal,
  });
  if (asset && r.status === 302) {
    const location = new URL(r.headers.get("location"));
    check(
      location.protocol === "https:" &&
        location.hostname.endsWith(".githubusercontent.com"),
      "Unexpected asset redirect",
    );
    r = await fetch(location, { signal });
  }
  check(r.ok && r.body, "Asset download returned " + r.status);
  const hash = createHash("sha256");
  let size = 0;
  for await (const chunk of r.body) {
    hash.update(chunk);
    size += chunk.length;
  }
  return { size, sha: hash.digest("hex") };
}
async function listReleases() {
  const all = [];
  for (let page = 1; ; page++) {
    const part = await request("/releases?per_page=100&page=" + page);
    all.push(...part);
    if (part.length < 100) return all;
  }
}
const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
function compare(a, b) {
  const A = a.split(".").map(Number),
    B = b.split(".").map(Number);
  return A[0] - B[0] || A[1] - B[1] || A[2] - B[2];
}
function remote(ref) {
  return git("ls-remote", "origin", ref).split(/\s/)[0];
}
async function preflight(version, sha, resume = false) {
  check(stable.test(version), "Use a stable major.minor.patch version.");
  check(git("branch", "--show-current") === branch, "Switch to " + branch);
  check(
    [
      "https://github.com/" + repo + ".git",
      "https://github.com/" + repo,
      "git@github.com:" + repo + ".git",
    ].includes(git("remote", "get-url", "--push", "origin")),
    "Wrong GitHub origin",
  );
  const metadata = await request("");
  check(metadata.permissions?.push, "The GitHub identity needs write access.");
  const releases = await listReleases(),
    tag = "v" + version;
  const tags = git("ls-remote", "--tags", "--refs", "origin")
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("refs/tags/")[1]);
  const refs = [
    ...tags,
    ...git("tag", "--list").split("\n"),
    ...releases.map((r) => r.tag_name),
  ];
  for (const ref of refs) {
    const name = ref.replace(/^v/, "");
    if (!stable.test(name)) continue;
    check(
      compare(name, version) < 0 || (ref === tag && resume),
      "Existing or newer tag/release " + ref,
    );
  }
  const release = releases.find((r) => r.tag_name === tag);
  if (resume) {
    check(
      sha === git("rev-parse", "HEAD"),
      "Resume from the recorded release commit.",
    );
    if (tags.includes(tag))
      check(remote("refs/tags/" + tag) === sha, "Remote tag conflict");
    if (git("tag", "--list", tag))
      check(git("rev-parse", "refs/tags/" + tag) === sha, "Local tag conflict");
    if (release)
      check(
        release.target_commitish === sha || remote("refs/tags/" + tag) === sha,
        "Release commit mismatch",
      );
  }
  console.log("Verified origin, write access and release history for " + tag);
  return release;
}
async function website(sha) {
  const until = Date.now() + 900000;
  let state = "pending",
    last = "";
  do {
    const response = await request("/commits/" + sha + "/status?per_page=100");
    const vercel = response.statuses.filter((s) =>
      /^vercel\b/i.test(s.context),
    );
    if (vercel.length) {
      check(
        !vercel.some((s) => ["failure", "error"].includes(s.state)),
        "Vercel failed. Inspect the deployment before publishing.",
      );
      state = vercel.every((s) => s.state === "success")
        ? "success"
        : "pending";
    }
    if (last !== state) {
      console.log("Vercel " + state, vercel[0]?.target_url || "");
      last = state;
    }
    if (state === "success") {
      const response = await fetch(production + "/?release=" + sha, {
        signal: AbortSignal.timeout(30000),
      });
      const head = await response.text();
      const script = head.match(
        /<script src="(\/_expo\/static\/js\/web\/[^"]+\.js)"/,
      )?.[1];
      const commit = head.match(
        /name="taskara-commit" content="([a-f0-9]+)"/,
      )?.[1];
      const current = head.includes(
        'name="taskara-version" content="' +
          require("../app.json").expo.version +
          '"',
      );
      if (
        current &&
        (!commit || commit === sha) &&
        response.ok &&
        script &&
        head.includes("<title>Taskara</title>")
      ) {
        const js = await (await fetch(production + script)).text();
        if (
          js.includes("Download Android APK") &&
          js.includes(
            "https://github.com/" +
              repo +
              "/releases/latest/download/Taskara.apk",
          ) &&
          !js.includes("demo-tasakara")
        ) {
          console.log("Verified production landing entry and download link.");
          return;
        }
      }
    }
    await pause(12000);
  } while (Date.now() < until);
  throw Error(
    "Timed out waiting for the Vercel deployment and production site.",
  );
}
async function publish(dir, version, sha, draftOnly) {
  const tag = "v" + version;
  const fresh = await preflight(version, sha, true);
  check(
    remote("refs/heads/" + branch) === sha &&
      remote("refs/tags/" + tag) === sha,
    "Commit/tag verification failed.",
  );
  const names = ["Taskara.apk", "Taskara-" + tag + ".apk", "SHA256SUMS.txt"];
  const local = names.map((name) => {
    const file = path.join(dir, name),
      bytes = fs.readFileSync(file);
    return { name, file, sha: digest(bytes), size: bytes.length };
  });
  check(
    local[0].sha === local[1].sha && local[0].size > 1000000,
    "APK copies differ.",
  );
  const sums = fs.readFileSync(local[2].file, "utf8").trim().split(/\r?\n/);
  check(
    sums.length === 2 &&
      local.slice(0, 2).every((f) => sums.includes(f.sha + "  " + f.name)),
    "Invalid checksum manifest",
  );
  let release =
    fresh ||
    (await request("/releases", "POST", {
      tag_name: tag,
      target_commitish: sha,
      name: "Taskara " + tag,
      body: fs.readFileSync(path.join(dir, "notes.md"), "utf8"),
      draft: true,
      prerelease: false,
    }));
  check(!release.prerelease, "Unexpected prerelease");
  const route = "/releases/" + release.id;
  const matches = (r) =>
    r.tag_name === tag &&
    r.name === "Taskara " + tag &&
    !r.prerelease &&
    r.body?.replace(/\r/g, "").trim() ===
      fs.readFileSync(path.join(dir, "notes.md"), "utf8").trim();
  check(
    matches(release),
    "Release title or notes changed. Review the release before continuing.",
  );
  const verified = new Map();
  const assets = await request(route + "/assets");
  check(
    assets.every((a) => names.includes(a.name)),
    "Unexpected assets. Review the draft.",
  );
  for (const file of local) {
    let asset = assets.find((a) => a.name === file.name);
    if (!asset) {
      check(release.draft, "Refusing to change a published release.");
      asset = await request(
        route + "/assets?name=" + file.name,
        "POST",
        fs.readFileSync(file.file),
      );
    }
    check(
      asset.state === "uploaded" &&
        asset.name === file.name &&
        asset.size === file.size &&
        (!asset.digest || asset.digest === "sha256:" + file.sha),
      "Asset metadata mismatch: " + file.name,
    );
    const copy = await download(api + "/releases/assets/" + asset.id, true);
    check(
      copy.sha === file.sha && copy.size === file.size,
      "Asset bytes mismatch: " + file.name,
    );
    verified.set(file.name, asset.id);
    console.log("Verified GitHub asset", file.name, file.size, file.sha);
  }
  if (draftOnly) {
    check(release.draft, "Release already published");
    return;
  }
  if (release.draft) {
    const current = await request(route);
    check(
      current.draft &&
        matches(current) &&
        current.assets.length === 3 &&
        current.assets.every((a) => verified.get(a.name) === a.id) &&
        remote("refs/heads/" + branch) === sha &&
        remote("refs/tags/" + tag) === sha,
      "Draft or tag changed.",
    );
    release = await request(route, "PATCH", {
      draft: false,
      prerelease: false,
      make_latest: "true",
    });
  }
  console.log("Published", release.html_url);
  const permanent =
    "https://github.com/" + repo + "/releases/latest/download/Taskara.apk";
  for (let i = 0; i < 10; i++) {
    try {
      const latest = await request("/releases/latest");
      if (latest.id === release.id) {
        const result = await download(permanent);
        if (result.size === local[0].size && result.sha === local[0].sha) {
          console.log("Latest APK verified", permanent);
          return;
        }
      }
    } catch (err) {
      if (i === 9) throw err;
    }
    await pause(7000);
  }
  throw Error("Latest public download has not converged. Resume verification.");
}
module.exports = {
  preflight,
  request,
  compare,
  website,
  publish,
  download,
  remote,
};
