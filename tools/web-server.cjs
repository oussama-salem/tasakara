// Local static server. The resolved root must contain only a web export.
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const root = fs.realpathSync(
  process.argv[2] || path.join(__dirname, "../web-build"),
);
const port = Number(process.argv[3] || 4190);
const host = "127.0.0.1";
const assets = {
  ".png": "image/png",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".css": "text/css",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".js": "text/javascript",
  ".html": "text/html; charset=utf-8",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
  ".wasm": "application/wasm",
};
if (!fs.existsSync(path.join(root, "index.html")))
  throw Error("Missing web export");
http
  .createServer((req, res) => {
    const fail = (status) => {
      res.writeHead(status);
      res.end();
    };
    if (!["GET", "HEAD"].includes(req.method)) return fail(405);
    if (
      req.headers.host !== host + ":" + port &&
      req.headers.host !== "localhost:" + port
    )
      return fail(400);
    let file;
    try {
      const name = decodeURIComponent(
        new URL(req.url, "http://localhost/").pathname,
      );
      if (/[\\:\x00]/.test(name)) return fail(400);
      file = fs.realpathSync(
        path.resolve(root, name === "/" ? "index.html" : "." + name),
      );
      if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile())
        return fail(404);
    } catch {
      return fail(404);
    }
    const type = assets[path.extname(file).toLowerCase()];
    if (!type) return fail(404);
    res.writeHead(200, {
      "Content-Type": type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-cache",
      "Referrer-Policy": "no-referrer",
      "X-Taskara": "planner",
      "X-Frame-Options": "DENY",
    });
    if (req.method === "HEAD") res.end();
    else
      fs.createReadStream(file)
        .on("error", () => res.destroy())
        .pipe(res);
  })
  .listen(port, host, () =>
    console.log("Taskara running at http://" + host + ":" + port),
  );
