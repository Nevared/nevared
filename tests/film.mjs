import { test } from "node:test";
import assert from "node:assert/strict";
import { filmResponse } from "../store/film-response.js";
import { onRequest } from "../functions/_middleware.js";

const uri = "https://v3.nevared.pages.dev/studio/rental-600.mp4";
function movie() {
  return new Response("abcdefghij", {
    headers: {
      "content-type": "video/mp4",
      etag: '"version"',
      "x-robots-tag": "noindex",
    },
  });
}
test("full movie, Safari probe, Chrome seek, suffix, clipped end and out of bounds", async () => {
  for (const [range, status, body, section] of [
    ["", 200, "abcdefghij", null],
    ["bytes=0-1", 206, "ab", "bytes 0-1/10"],
    ["bytes=5-", 206, "fghij", "bytes 5-9/10"],
    ["bytes=-3", 206, "hij", "bytes 7-9/10"],
    ["bytes=8-25", 206, "ij", "bytes 8-9/10"],
    ["bytes=99-", 416, "", "bytes */10"],
    ["bytes=2-0", 416, "", "bytes */10"],
    ["bytes=0-2,7-9", 200, "abcdefghij", null],
  ]) {
    const response = await filmResponse(
      new Request(uri, { headers: { range } }),
      movie,
    );
    assert.equal(response.status, status);
    assert.equal(response.headers.get("accept-ranges"), "bytes");
    assert.equal(response.headers.get("content-range"), section);
    assert.equal(response.headers.get("x-robots-tag"), "noindex");
    assert.equal(await response.text(), body);
  }
});
test("all film sizes support chapter seeks", async () => {
  for (const size of [600, 900, 1320]) {
    const response = await filmResponse(
      new Request(uri.replace("600", size), {
        headers: { range: "bytes=2-5" },
      }),
      movie,
    );
    assert.equal(response.status, 206);
    assert.equal(await response.text(), "cdef");
  }
});
test("range requests cannot bypass protection or change unrelated assets", async () => {
  const headers = { range: "bytes=0-1" };
  const request = new Request(uri, { headers });
  let called = false;
  const gate = await onRequest({
    request,
    env: {},
    next: () => {
      called = true;
      return movie();
    },
  });
  assert.equal(gate.status, 401);
  assert.equal(called, false);
  const reply = movie();
  assert.equal(
    await filmResponse(new Request(uri + "x", { headers }), () => reply),
    reply,
  );
  const partial = new Response("ab", { status: 206 });
  assert.equal(await filmResponse(request, () => partial), partial);
  const changed = await filmResponse(
    new Request(uri, { headers: { ...headers, "if-range": '"old"' } }),
    movie,
  );
  assert.equal(changed.status, 200);
  assert.equal(await changed.text(), "abcdefghij");
});
