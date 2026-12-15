import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import assert from "node:assert/strict";
const protectedRecords = [
  "nevared.com NS",
  "nevared.com DS",
  "nevared.com MX",
  "nevared.com TXT",
  "zmail._domainkey.nevared.com TXT",
  "_dmarc.nevared.com TXT",
  "_acme-challenge.nevared.com TXT",
];
const snapshot = {};
for (const record of protectedRecords) {
  const records = execFileSync("dig", ["+short", ...record.split(" ")], {
    encoding: "utf8",
  })
    .trim()
    .split("\n")
    .sort();
  assert(records[0] && !records[0].startsWith(";"), "No data for " + record);
  snapshot[record] = createHash("sha256")
    .update(records.join("\n"))
    .digest("hex");
}
const file = ".local/protected-dns.json";
if (process.argv.includes("--baseline")) {
  fs.mkdirSync(".local", { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(snapshot, null, 2), {
    flag: "wx",
    mode: 0o600,
  });
  console.log(
    "Recorded hashes of " +
      protectedRecords.length +
      " protected DNS record sets",
  );
} else {
  assert.deepEqual(
    snapshot,
    JSON.parse(fs.readFileSync(file)),
    "DNS changed. Investigate before proceeding.",
  );
  console.log("Protected DNS checks match the local baseline");
}
