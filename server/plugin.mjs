import { handleApi } from "../src/lib/http.mjs";

export function apiPlugin() {
  return {
    name: "cek-dulu-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url ?? "";
        if (!path.includes("/api/")) return next();
        try {
          const request = await toRequest(req);
          const response = await handleApi(request);
          if (!response) return next();
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch {
          res.statusCode = 500;
          res.end('{"class":"error"}');
        }
      });
    },
  };
}

async function toRequest(req) {
  const host = req.headers.host ?? "localhost";
  const url = `http://${host}${req.url}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  headers.set("x-cek-dulu-peer", req.socket?.remoteAddress ?? "");
  const method = req.method ?? "GET";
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
