// Run only after the owner has approved this precise reviewed revision.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const [mode, sha] = process.argv.slice(2);
assert(
  ["--check", "--publish-approved"].includes(mode),
  "Use --check or --publish-approved followed by the reviewed full commit ID",
);
assert.equal(
  git("status", "--porcelain"),
  "",
  "Commit only reviewed changes before release",
);
assert.equal(
  git("rev-parse", "HEAD"),
  sha,
  "Use the full reviewed HEAD commit ID",
);
assert.equal(
  git("branch", "--show-current"),
  "main",
  "Review and merge into main first",
);
execFileSync(process.execPath, ["tools/audit.mjs"], { stdio: "inherit" });
execFileSync(process.execPath, ["tools/verify.mjs"], { stdio: "inherit" });
assert.equal(git("status", "--porcelain"), "");
assert.equal(git("rev-parse", "HEAD"), sha);
if (mode === "--publish-approved") {
  const origin = git("remote", "get-url", "--push", "origin");
  assert(
    /^(git@github\.com:|https:\/\/github\.com\/)[a-z0-9-]+\/nevared(\.git)?$/i.test(
      origin,
    ),
    "Unexpected release remote",
  );
  git("fetch", "origin", "main");
  assert.equal(
    git("rev-parse", "origin/main"),
    sha,
    "Push reviewed main and verify its preview before promotion",
  );
  console.log(git("push", "origin", sha + ":refs/heads/production"));
} else console.log("Verified locally. No publication requested.");
