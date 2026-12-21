// Read-only checks for the two public hostnames and the approved redirect.
import assert from "node:assert/strict";
const apex = "https://nevared.com";
const path = "/pricing/?plan=starter&qty=1";
const get = (url) => fetch(url, {
  redirect: "manual",
  signal: AbortSignal.timeout(15000),
});
for (const from of ["http://nevared.com","http://www.nevared.com","https://www.nevared.com"]) {
  const response = await get(from + path);
  assert.equal(response.status, 301, from);
  assert.equal(response.headers.get("location"), apex + path);
  await response.body?.cancel();
  const challenge = await get(from + "/.well-known/acme-challenge/nevared-check");
  assert.equal(challenge.status, 404, "Unissued challenge should reach Pages");
  await challenge.body?.cancel();
  console.log(from, "301 to HTTPS apex with path and query intact");
}
const target = await get(apex + path);
assert.equal(target.status, 200);
assert.match(await target.text(), /NevaRed/);
for (const name of ["nevared.com","www.nevared.com"]) {
  const result = await get("https://dns.google/resolve?type=A&do=1&name=" + name);
  assert.equal(result.status, 200);
  const {Status, AD, Answer} = await result.json();
  assert.equal(Status, 0);
  assert.equal(AD, true, "DNSSEC validation unavailable for " + name);
  assert(Answer.some((rr) => rr.type === 1));
  console.log("Validated DNSSEC for", name);
}
