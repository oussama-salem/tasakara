const fs = require("fs");
const ts = require("typescript");
const assert = require("node:assert/strict");
require.extensions[".ts"] = (module, path) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    path,
  );
const { periodPatch } = require("../src/services/periodService");
const { combineDateAndTime } = require("../src/utils/date");
for (const tz of [
  "Africa/Casablanca",
  "America/New_York",
  "Asia/Tokyo",
  "Pacific/Honolulu",
  "Europe/Paris",
]) {
  process.env.TZ = tz;
  assert.equal(Intl.DateTimeFormat().resolvedOptions().timeZone, tz);
  const record = periodPatch({}, { date: "2024-04-14" })[
    "period/startDates/2024-04-14"
  ];
  assert.equal(record.date, "2024-04-14");
  assert.equal(new Date(record.timestamp).getDate(), 14);
  assert.equal(
    new Date(combineDateAndTime("2024-12-31", "23:59")).getDate(),
    31,
  );
  if (tz === "America/New_York")
    assert.equal(combineDateAndTime("2026-03-08", "02:30"), null);
  if (tz === "Africa/Casablanca")
    assert.equal(combineDateAndTime("2024-04-14", "02:30"), null);
  console.log(tz, "PASS");
}
