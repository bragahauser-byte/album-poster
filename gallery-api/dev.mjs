// Local gallery API on http://127.0.0.1:8787, with a SQLite file in
// gallery-api/.local/. For trying the publish flow without Cloudflare:
//   node gallery-api/dev.mjs
//   open http://127.0.0.1:8766/?api=http://127.0.0.1:8787
import { createServer } from "node:http"
import { mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import worker from "./worker.js"
import { openD1 } from "./d1-shim.mjs"

mkdirSync(new URL("./.local/", import.meta.url), { recursive: true })
const env = {
  DB: openD1(fileURLToPath(new URL("./.local/gallery.sqlite", import.meta.url))),
  ADMIN_TOKEN: process.env.ADMIN_TOKEN ?? "dev-admin",
  IP_SALT: "dev",
  ALLOWED_ORIGINS: "http://127.0.0.1:8766,http://localhost:8766",
  HOURLY_LIMIT: process.env.HOURLY_LIMIT ?? "3",
}
createServer(async (req, res) => {
  const chunks = []
  for await (const c of req) chunks.push(c)
  const body = chunks.length ? Buffer.concat(chunks) : undefined
  const r = await worker.fetch(new Request(`http://127.0.0.1:8787${req.url}`, { method: req.method, headers: req.headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body }), env)
  res.writeHead(r.status, Object.fromEntries(r.headers))
  res.end(Buffer.from(await r.arrayBuffer()))
}).listen(8787, "127.0.0.1", () => console.log("gallery API on http://127.0.0.1:8787"))
