import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, lstatSync } from "node:fs";
const paths = execFileSync(
  "git",
  ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  { encoding: "utf8" },
)
  .split("\0")
  .filter(Boolean);
for (const path of paths) {
  // Only generated product sheets, the venue guide and blank schedules may be public.
  if (
    /^store\/downloads\/(nevared-(4|8|12|16|24|32|48)|venue-guide|(venue|service|equipment)-schedule)\.pdf$/.test(
      path,
    )
  ) {
    assert(
      lstatSync(path).isFile() &&
        readFileSync(path).subarray(0, 5).toString() === "%PDF-",
      path,
    );
    continue;
  }
  assert(
    !/(^|\/)(\.env|\.local|private|node_modules|\.dev.vars|dist\/.*\.mjs)|\.(db|sqlite|pdf|xlsx|csv|key|pem|log|zip|har|tar)$/i.test(
      path,
    ),
    path,
  );
  assert(lstatSync(path).isFile(), path);
  if (/\.(webp|png)$/.test(path)) continue;
  const value = readFileSync(path, "utf8");
  assert(
    !/(?:sk|rk)_(?:test|live)_[a-zA-Z0-9]{16,}|whsec_[a-zA-Z0-9]{16,}|gh[pousr]_[a-zA-Z0-9]{20,}|github_pat_[a-zA-Z0-9_]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|\/Users\/|@gmail\.com/i.test(
      value,
    ),
    "Review sensitive data in " + path,
  );
}
console.log("Reviewed file list and secret patterns:", paths.length, "files");
