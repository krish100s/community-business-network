// Local preview: `npm run dev`. Mirrors vercel.json routing, always talks to the
// Firebase emulators (never production) and reloads the browser after a rebuild.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT || 4173);

process.env.FIREBASE_PROJECT_ID = "demo-growcommunitybiz";
process.env.FIRESTORE_EMULATOR_HOST ||= "127.0.0.1:18181";
process.env.SITE_URL = `http://localhost:${port}`;

const built = fs.existsSync(path.join(root, "scripts", "build.mjs"));
if (built) await import("./build.mjs");
const handler = built ? (await import("../api/page.mjs")).default : null;
const publicDir = built ? path.join(root, "dist") : root;
const { rewrites = [] } = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
const toFunction = rewrites.map(({ source }) => new RegExp(`^${source.replace(/:\w+/g, "[^/]+").replace(/\.(?!\*)/g, "\\.")}$`));

const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".avif": "image/avif", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json"
};
const devConfig = `window.FIREBASE_CONFIG = ${JSON.stringify({
  apiKey: "demo-key", authDomain: "localhost", projectId: "demo-growcommunitybiz", appId: "demo",
  emulators: { auth: 19199, firestore: 18181, functions: 15101 }
})};\n`;
const reload = `<script>(()=>{let up=false;const s=new EventSource("/__reload");s.onopen=()=>{if(up)location.reload();up=true}})()</script></body>`;

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === "/__reload") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
    res.write("retry: 400\n\n");
    return;
  }
  if (pathname === "/js/firebase-config.js") {
    res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-store" });
    return res.end(devConfig);
  }
  if (built && pathname.endsWith(".html")) {
    res.writeHead(308, { location: (pathname.slice(0, -5).replace(/\/index$/, "") || "/") + url.search });
    return res.end();
  }
  const wanted = path.join(publicDir, pathname === "/" ? "index.html" : pathname);
  const file = [wanted, `${wanted}.html`].find((f) => f.startsWith(publicDir) && fs.existsSync(f) && fs.statSync(f).isFile());
  if (!file && handler && toFunction.some((pattern) => pattern.test(pathname))) {
    const end = res.end.bind(res);
    res.end = (body) => end(typeof body === "string" ? body.replace("</body>", reload) : body);
    return handler(req, res);
  }

  if (/^\/seed\/\w+\.webp$/.test(pathname)) return fs.createReadStream(path.join(root, "scripts", "seed-images", path.basename(pathname))).on("error", () => { res.writeHead(404); res.end(); }).pipe(res);

  const target = file || path.join(publicDir, "404.html");
  const isHtml = target.endsWith(".html");
  res.writeHead(file ? 200 : 404, { "content-type": types[path.extname(target)] || "application/octet-stream", "cache-control": "no-store" });
  res.end(isHtml ? fs.readFileSync(target, "utf8").replace("</body>", reload) : fs.readFileSync(target));
}).listen(port, "127.0.0.1", () => console.log(`Preview on http://localhost:${port}`));
