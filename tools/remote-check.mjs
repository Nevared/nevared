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
// On the custom domain Cloudflare rewrites mailto markup at the edge.
// Validate both decoded strings against the build and allow exactly its mail script.
function authoredBytes(file, body) {
  if (host.hostname !== "nevared.com" || !file.endsWith(".html")) return body;
  const decode = (hex) => {
    const data = Buffer.from(hex, "hex");
    assert.equal(data.length * 2, hex.length);
    return Buffer.from(data.subarray(1).map((n) => n ^ data[0])).toString();
  };
  let links = 0;
  let html = body
    .toString()
    .replace(
      /<a href="\/cdn-cgi\/l\/email-protection#([0-9a-f]+)"><span class="__cf_email__" data-cfemail="([0-9a-f]+)">\[email&#160;protected\]<\/span><\/a>/g,
      (_, href, label) => {
        links++;
        assert.equal(decode(href), decode(label));
        return `<a href="mailto:${decode(href)}">${decode(label)}</a>`;
      },
    );
  if (links) {
    const script =
      /<script data-cfasync="false" src="\/cdn-cgi\/scripts\/[a-f0-9]+\/cloudflare-static\/email-decode\.min\.js"><\/script>/;
    assert.match(html, script);
    html = html.replace(script, "");
  }
  return Buffer.from(html);
}

const files = readdirSync("dist", { recursive: true }).filter(
  (p) => statSync("dist/" + p).isFile() && !p.startsWith("_"),
);
const sha = (b) => createHash("sha256").update(b).digest("hex");
for (const file of files) {
  const route = "/" + file.replace(/index\.html$/, "");
  const r = await fetch(new URL(route, host), {
    signal: AbortSignal.timeout(18000),
    headers,
    redirect: file === "404.html" ? "follow" : "error",
  });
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
