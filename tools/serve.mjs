import http from "node:http";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { extname } from "node:path";
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".png": "image/png",
  ".txt": "text/plain",
};
export function preview(dir = "dist") {
  const headers = Object.fromEntries(
    fs
      .readFileSync("public/_headers", "utf8")
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => {
        const i = line.indexOf(":");
        return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
      }),
  );
  return http.createServer((req, res) => {
    const host = "127.0.0.1:" + req.socket.localPort;
    if (req.headers.host !== host || !["GET", "HEAD"].includes(req.method)) {
      res.writeHead(403);
      return res.end();
    }
    const [path, query] = req.url.split("?");
    const safe =
      /^\/(?:[a-z0-9.-]+\/)*[a-z0-9.-]*$/i.test(path) &&
      !path.includes("..") &&
      !path.includes("/.");
    if (
      safe &&
      !path.endsWith("/") &&
      fs.existsSync(dir + path + "/index.html")
    ) {
      res.writeHead(308, { Location: path + "/" + (query ? "?" + query : "") });
      return res.end();
    }
    const file = dir + path + (path.endsWith("/") ? "index.html" : "");
    const ok =
      safe &&
      Object.hasOwn(mime, extname(file)) &&
      fs.existsSync(file) &&
      fs.lstatSync(file).isFile();
    res.writeHead(ok ? 200 : 404, {
      ...headers,
      "Cache-Control": "no-store",
      "Content-Type": ok ? mime[extname(file)] : "text/html",
    });
    res.end(fs.readFileSync(ok ? file : "dist/404.html"));
  });
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4519);
  preview().listen(port, "127.0.0.1", () =>
    console.log("NevaRed http://127.0.0.1:" + port + "/"),
  );
}
