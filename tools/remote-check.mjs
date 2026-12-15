import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
const host = new URL(process.argv[2]);
assert(
  host.protocol === "https:" &&
    (host.hostname.endsWith(".pages.dev") || host.hostname === "nevared.com") &&
    !host.username &&
    !host.password,
);
const files = readdirSync("dist", { recursive: true }).filter(
  (p) => statSync("dist/" + p).isFile() && !p.startsWith("_"),
);
const sha = (b) => createHash("sha256").update(b).digest("hex");
for (const file of files) {
  const route = "/" + file.replace(/index\.html$/, "");
  const r = await fetch(new URL(route, host), {
    signal: AbortSignal.timeout(18000),
  });
  const body = Buffer.from(await r.arrayBuffer());
  assert.equal(new URL(r.url).origin, host.origin);
  assert(
    [200, ...(file === "404.html" ? [404] : [])].includes(r.status),
    route + " " + r.status,
  );
  assert.equal(
    sha(body),
    sha(readFileSync("dist/" + file)),
    route + " content mismatch",
  );
  if (file.endsWith(".html")) {
    assert.match(
      r.headers.get("content-security-policy") || "",
      /frame-ancestors 'none'/,
    );
    assert.match(r.headers.get("x-robots-tag") || "", /noindex/);
  }
  console.log(file, body.length);
}
const miss = await fetch(new URL("/page-unavailable-nevared/", host));
assert.equal(miss.status, 404);
console.log("Verified public files, headers and 404 on", host.origin);
