import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";

const root = fileURLToPath(new URL(".", import.meta.url));
const host = "127.0.0.1";
const port = Number(process.env.CALENDARIO_PORT || 8734);
const types = {
  ".html": "text/html;charset=utf-8", ".css": "text/css;charset=utf-8",
  ".js": "text/javascript;charset=utf-8", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif"
};

const server = createServer(async (request, response) => {
  try {
    if (!["GET","HEAD"].includes(request.method)) {
      response.writeHead(405).end();
      return;
    }
    const url = new URL(request.url, "http://" + host);
    const pathname = decodeURIComponent(url.pathname);
    const path = resolve(root, "." + (pathname === "/" ? "/index.html" : pathname));
    const type = types[extname(path).toLowerCase()];
    if (!path.startsWith(resolve(root) + sep) || !type) {
      response.writeHead(404).end();
      return;
    }
    const data = await readFile(path);
    response.writeHead(200, {"Content-Type": type, "Cache-Control": "no-cache", "X-Content-Type-Options": "nosniff"});
    response.end(request.method === "HEAD" ? undefined : data);
  } catch {
    response.writeHead(404).end();
  }
});
server.on("error", error => {
  console.error(error.code === "EADDRINUSE" ? "Ya se está usando el puerto " + port + "." : error.message);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  const url = "http://" + host + ":" + server.address().port + "/";
  console.log("Calendario abierto en " + url);
  console.log("Deja esta ventana abierta mientras trabajas. Pulsa Ctrl+C para cerrar el servidor.");
  if (process.argv.includes("--abrir") && process.platform === "win32") execFile("explorer.exe", [url], () => {});
});
