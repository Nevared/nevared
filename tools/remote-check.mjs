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
const headers = {};
if (
  process.env.REVIEW === "1" &&
  ["https://v3.nevared.pages.dev", "https://main.nevared.pages.dev"].includes(
    host.origin,
  )
) {
  const r = await fetch(new URL("/unlock", host), {
    method: "POST",
    body: new URLSearchParams({
      key: readFileSync(".local/v3/review.txt", "utf8"),
    }),
    redirect: "manual",
  });
  assert.equal(r.status, 303);
  headers.cookie = r.headers.get("set-cookie").split(";")[0];
}
// Email obfuscation stays disabled. Strip only Cloudflare's official Web Analytics beacon on nevared.com.
function authoredBytes(file, body) {
  if (host.hostname !== "nevared.com" || !file.endsWith(".html")) return body;
  const html = body
    .toString()
    .replace(
      /<!-- Cloudflare Pages Analytics --><script defer src='https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js' data-cf-beacon='[^']*'><\/script><!-- Cloudflare Pages Analytics -->|<script[^>]+src=["']https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js(?:\/[^"']*)?["'][^>]*><\/script>/g,
      "",
    );
  return Buffer.from(html);
}

const files = readdirSync("dist", { recursive: true }).filter(
  (p) => statSync("dist/" + p).isFile() && !p.startsWith("_"),
);
const sha = (b) => createHash("sha256").update(b).digest("hex");
for (const file of files) {
  const route = "/" + file.replace(/index\.html$/, "");
  const isAccessGated =
    host.hostname === "nevared.com" && /^manage(?:\/|$)/.test(file);
  const r = await fetch(new URL(route, host), {
    signal: AbortSignal.timeout(18000),
    headers,
    redirect: isAccessGated
      ? "manual"
      : file === "404.html"
        ? "follow"
        : "error",
  });
  if (isAccessGated) {
    assert.equal(r.status, 302, route + " expected Access redirect");
    const loc = new URL(r.headers.get("location") || "");
    assert.equal(
      loc.origin,
      "https://nevared.cloudflareaccess.com",
      route + " unexpected redirect target",
    );
    await r.body?.cancel();
    console.log(file, "Access 302 OK");
    continue;
  }
  const body = Buffer.from(await r.arrayBuffer());
  assert.equal(new URL(r.url).origin, host.origin);
  assert(
    [200, ...(file === "404.html" ? [404] : [])].includes(r.status),
    route + " " + r.status,
  );
  assert.equal(
    sha(authoredBytes(file, body)),
    sha(readFileSync("dist/" + file)),
    route + " content mismatch",
  );
  if (file.endsWith(".html")) {
    assert.match(
      r.headers.get("content-security-policy") || "",
      /frame-ancestors 'none'/,
    );
    assert.equal(
      /noindex/.test(r.headers.get("x-robots-tag") || ""),
      host.hostname !== "nevared.com" ||
        readFileSync("dist/" + file, "utf8").includes("noindex"),
      file,
    );
  }
  console.log(file, body.length);
}
const miss = await fetch(new URL("/page-unavailable-nevared/", host), {
  headers,
  redirect: "error",
});
assert.equal(miss.status, 404);
console.log("Verified public files, headers and 404 on", host.origin);
