import { filmResponse } from "../store/film-response.js";
import { localDb } from "./local-db.mjs";
import { handle } from "../commerce/http.js";
import http from "node:http";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { extname } from "node:path";
const mime = {
  ".pdf": "application/pdf",
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".gz": "application/gzip",
  ".mp4": "video/mp4",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
  ".xml": "application/xml",
};
export function preview(dir = "dist", file = ":memory:", managerDigest, lab) {
  const db = lab?.db || localDb(file);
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
  return http
    .createServer(async (req, res) => {
      const host = "127.0.0.1:" + req.socket.localPort;
      if (lab && req.headers.host === host && (await lab.route(req, res, host)))
        return;
      if (
        req.headers.host === host &&
        req.url.startsWith("/api/") &&
        req.method === "POST"
      ) {
        const request = new Request("http://" + host + req.url, {
          method: "POST",
          headers: req.headers,
          body: req,
          duplex: "half",
        });
        const r = await handle(
          request,
          lab?.env || { DB: db, PREVIEW_ADMIN_DIGEST: managerDigest },
          null,
          lab?.waitUntil,
          true,
          lab?.provider,
        );
        if (lab && (await lab.redirect(req, r, res, host))) return;
        res.writeHead(r.status, Object.fromEntries(r.headers));
        return res.end(await r.text());
      }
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
        res.writeHead(308, {
          Location: path + "/" + (query ? "?" + query : ""),
        });
        return res.end();
      }
      const file = dir + path + (path.endsWith("/") ? "index.html" : "");
      const ok =
        safe &&
        Object.hasOwn(mime, extname(file)) &&
        fs.existsSync(file) &&
        fs.lstatSync(file).isFile();
      if (ok && extname(file) === ".mp4") {
        const movie = await filmResponse(
          new Request("http://" + host + req.url, {
            method: req.method,
            headers: req.headers,
          }),
          () =>
            new Response(fs.readFileSync(file), {
              headers: {
                ...headers,
                "Cache-Control": "no-store",
                "Content-Type": "video/mp4",
                "Content-Length": String(fs.statSync(file).size),
              },
            }),
        );
        res.writeHead(movie.status, Object.fromEntries(movie.headers));
        return res.end(
          req.method === "HEAD"
            ? undefined
            : Buffer.from(await movie.arrayBuffer()),
        );
      }
      res.writeHead(ok ? 200 : 404, {
        ...headers,
        "Cache-Control": "no-store",
        "Content-Type": ok ? mime[extname(file)] : "text/html",
      });
      res.end(fs.readFileSync(ok ? file : "dist/404.html"));
    })
    .on("close", () => db.close());
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4533);
  fs.mkdirSync(".local", { recursive: true, mode: 0o700 });
  preview("dist", ".local/v3-preview.db").listen(port, "127.0.0.1", () =>
    console.log("NevaRed http://127.0.0.1:" + port + "/"),
  );
}
