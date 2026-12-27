import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleApi, siteBase } from "../src/lib/http.mjs";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const rootDir = resolve(root);
const rootLimit = rootDir + sep;
const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
};

function localPath(pathname) {
  const base = siteBase();
  const stripped = pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\//, "");
  const safe = normalize(stripped).replace(/^(\.\.(\/|\\|$))+/, "");
  const full = join(root, safe);
  if (full !== rootDir && !full.startsWith(rootLimit)) return "";
  return full;
}

function sendFile(res, file, status = 200) {
  const type = types[extname(file)] ?? "application/octet-stream";
  res.statusCode = status;
  res.setHeader("Content-Type", type);
  createReadStream(file).pipe(res);
}

const port = Number(process.env.PORT || 8080);
const server = createServer(async (req, res) => {
  try {
    const host = req.headers.host ?? `127.0.0.1:${port}`;
    const request = await nodeRequest(req, host);
    const api = await handleApi(request);
    if (api) {
      res.statusCode = api.status;
      api.headers.forEach((value, key) => res.setHeader(key, value));
      res.end(Buffer.from(await api.arrayBuffer()));
      return;
    }
    const url = new URL(req.url ?? "/", `http://${host}`);
    const base = siteBase();
    if (url.pathname === base.replace(/\/$/, "")) {
      res.statusCode = 301;
      res.setHeader("Location", `${base}${url.search}`);
      res.end();
      return;
    }
    let file = localPath(url.pathname);
    if (!file) {
      res.statusCode = 404;
      res.end("Halaman ini tidak ketemu");
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!url.pathname.endsWith("/")) {
        res.statusCode = 301;
        res.setHeader("Location", `${url.pathname}/${url.search}`);
        res.end();
        return;
      }
      file = join(file, "index.html");
    }
    if (!existsSync(file)) {
      file = join(root, "404.html");
      if (!existsSync(file)) {
        res.statusCode = 404;
        res.end("Halaman ini tidak ketemu");
        return;
      }
      sendFile(res, file, 404);
      return;
    }
    sendFile(res, file);
  } catch {
    res.statusCode = 500;
    res.end('{"class":"error"}');
  }
});

server.listen(port, () => {
  console.log(`Cek Dulu server on ${port}`);
});

async function nodeRequest(req, host) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  headers.set("x-cek-dulu-peer", req.socket?.remoteAddress ?? "");
  const method = req.method ?? "GET";
  const url = `http://${host}${req.url}`;
  if (method === "GET" || method === "HEAD") return new Request(url, { method, headers });
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) break;
    chunks.push(chunk);
  }
  return new Request(url, { method, headers, body: Buffer.concat(chunks) });
}
