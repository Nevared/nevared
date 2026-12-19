// Some static hosts ignore Range. Only these bounded, silent films need byte seeking.
// Call from the authorized static-file handler so the preview review gate stays outermost.
export async function filmResponse(request, next) {
  const asset = await next();
  if (
    asset.status !== 200 ||
    !/^video\/mp4\b/.test(asset.headers.get("content-type") || "") ||
    !/^\/studio\/rental-(600|900|1320)\.mp4$/.test(
      new URL(request.url).pathname,
    ) ||
    asset.headers.has("content-encoding")
  )
    return asset;

  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") || "");
  const match = request.headers.get("if-range");
  if (
    request.method !== "GET" ||
    !range ||
    !(range[1] || range[2]) ||
    (match &&
      match !== headers.get("etag") &&
      match !== headers.get("last-modified"))
  )
    return new Response(asset.body, { headers });

  const data = await asset.arrayBuffer();
  const size = data.byteLength;
  const start = range[1]
    ? Number(range[1])
    : Math.max(0, size - Number(range[2]));
  const end =
    range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
  if (start > end) {
    headers.set("Content-Range", "bytes */" + size);
    headers.set("Content-Length", "0");
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  headers.set("Content-Length", String(end - start + 1));
  return new Response(data.slice(start, end + 1), { status: 206, headers });
}
