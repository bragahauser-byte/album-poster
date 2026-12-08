// The gallery API against a local SQLite stand-in for D1.
import { test } from "node:test"
import assert from "node:assert/strict"

let sqlite = true
try { await import("node:sqlite") } catch { sqlite = false }
const { default: worker, cleanName, validName, imageInfo } = await import("../gallery-api/worker.js")
const { openD1 } = sqlite ? await import("../gallery-api/d1-shim.mjs") : {}
const ORIGIN = "https://bragahauser-byte.github.io"
const env = () => ({ DB: openD1(), ADMIN_TOKEN: "secret-admin-token", IP_SALT: "s", ALLOWED_ORIGINS: ORIGIN, HOURLY_LIMIT: "3", DAILY_CAP: "5" })

/** a WebP header (VP8X) of w × h: enough for the size check */
function webp(w = 1000, h = 1414, pad = 200) {
  const b = new Uint8Array(30 + pad)
  b.set([..."RIFF"].map((c) => c.charCodeAt(0)), 0)
  b.set([..."WEBPVP8X"].map((c) => c.charCodeAt(0)), 8)
  b[16] = 10
  const W = w - 1, H = h - 1
  b.set([W & 255, (W >> 8) & 255, (W >> 16) & 255, H & 255, (H >> 8) & 255, (H >> 16) & 255], 24)
  return b
}
const call = (e, path, init = {}, ip = "1.1.1.1") => worker.fetch(new Request(`https://api.test${path}`, { ...init, headers: { origin: ORIGIN, "cf-connecting-ip": ip, ...(init.headers ?? {}) } }), e)
function form(over = {}) {
  const f = new FormData()
  const v = { name: "Ana B.", year: "2026", month: "11", algorithm: "0.4.0", website: "", elapsed: "9000", ...over }
  for (const [k, x] of Object.entries(v)) if (x != null) f.set(k, x)
  f.set("image", new Blob([over.image ?? webp()], { type: "image/webp" }), "poster")
  return f
}

test("names: cleaned and checked", () => {
  assert.equal(cleanName("  Ana​   Lima\n"), "Ana Lima")
  assert.ok(validName("Zoë O'Neill"))
  assert.ok(validName("João & Maria"))
  assert.ok(!validName(""))
  assert.ok(!validName("x".repeat(41)))
  assert.ok(!validName("visit www.spam.com"))
  assert.ok(!validName("<script>"))
  assert.ok(!validName("..."))
})

test("images: WebP and JPEG sizes are read from their bytes; anything else is refused", () => {
  assert.deepEqual(imageInfo(webp(1000, 1414)), { mime: "image/webp", w: 1000, h: 1414 })
  assert.equal(imageInfo(new TextEncoder().encode("<svg onload=alert(1)>")), null)
  assert.equal(imageInfo(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])), null)
})

test("publish, list newest first, read the image", { skip: !sqlite }, async () => {
  const e = env()
  const r1 = await call(e, "/posters", { method: "POST", body: form({ name: "First" }) })
  assert.equal(r1.status, 201)
  const r2 = await call(e, "/posters", { method: "POST", body: form({ name: "Second", year: "", month: "" }) }, "2.2.2.2")
  assert.equal(r2.status, 201)
  const list = await (await call(e, "/posters")).json()
  assert.deepEqual(list.posters.map((p) => p.name), ["Second", "First"])
  assert.equal(list.posters[0].year, null)
  assert.deepEqual(Object.keys(list.posters[0]).sort(), ["algorithm", "created", "id", "month", "name", "year"])
  const img = await call(e, `/posters/${list.posters[1].id}/image`)
  assert.equal(img.status, 200)
  assert.equal(img.headers.get("content-type"), "image/webp")
  assert.match(img.headers.get("content-security-policy"), /sandbox/)
  assert.equal((await img.arrayBuffer()).byteLength, webp().length)
})

test("pages: a cursor continues where the last page ended", { skip: !sqlite }, async () => {
  const e = env()
  for (let i = 0; i < 3; i++) assert.equal((await call(e, "/posters", { method: "POST", body: form({ name: `P${i}` }) }, `9.9.9.${i}`)).status, 201)
  const a = await (await call(e, "/posters?limit=2")).json()
  assert.equal(a.posters.length, 2)
  const b = await (await call(e, `/posters?limit=2&before=${encodeURIComponent(a.next)}`)).json()
  assert.equal(b.posters.length, 1)
  assert.equal(b.next, null)
  assert.equal(new Set([...a.posters, ...b.posters].map((p) => p.id)).size, 3)
})

test("refused: bad name, wrong file, wrong shape, too big, honeypot, too fast, other site", { skip: !sqlite }, async () => {
  const e = env()
  const status = async (over, init = {}) => (await call(e, "/posters", { method: "POST", body: form(over), ...init })).status
  assert.equal(await status({ name: "http://x.co" }), 400)
  assert.equal(await status({ image: new TextEncoder().encode("<html>") }), 415)
  assert.equal(await status({ image: webp(1000, 1000) }), 415)
  assert.equal(await status({ image: webp(1000, 1414, 950 * 1024) }), 413)
  assert.equal(await status({ website: "http://bot" }), 400)
  assert.equal(await status({ elapsed: "200" }), 400)
  const other = await worker.fetch(new Request("https://api.test/posters", { method: "POST", body: form(), headers: { origin: "https://evil.example" } }), e)
  assert.equal(other.status, 403)
  assert.equal(((await (await call(e, "/posters")).json()).posters.length), 0)
})

test("rate limit per connection, and a daily cap", { skip: !sqlite }, async () => {
  const e = env()
  for (let i = 0; i < 3; i++) assert.equal((await call(e, "/posters", { method: "POST", body: form() })).status, 201)
  const r = await call(e, "/posters", { method: "POST", body: form() })
  assert.equal(r.status, 429)
  assert.equal((await r.json()).error, "rate")
  assert.equal((await call(e, "/posters", { method: "POST", body: form() }, "3.3.3.3")).status, 201)
  assert.equal((await call(e, "/posters", { method: "POST", body: form() }, "4.4.4.4")).status, 201)
  assert.equal((await call(e, "/posters", { method: "POST", body: form() }, "5.5.5.5")).status, 503)
})

test("three reports from three connections hide a poster; the admin can delete", { skip: !sqlite }, async () => {
  const e = env()
  const { id } = await (await call(e, "/posters", { method: "POST", body: form() })).json()
  for (const ip of ["a", "a", "b"]) assert.equal((await call(e, `/posters/${id}/report`, { method: "POST" }, ip)).status, 200)
  assert.equal((await (await call(e, "/posters")).json()).posters.length, 1)
  await call(e, `/posters/${id}/report`, { method: "POST" }, "c")
  assert.equal((await (await call(e, "/posters")).json()).posters.length, 0)
  assert.equal((await call(e, `/posters/${id}/image`)).status, 404)
  assert.equal((await call(e, `/posters/${id}`, { method: "DELETE", headers: { authorization: "Bearer wrong" } })).status, 403)
  assert.equal((await call(e, `/posters/${id}`, { method: "DELETE", headers: { authorization: "Bearer secret-admin-token" } })).status, 200)
  assert.equal(e.DB.raw.prepare("SELECT COUNT(*) AS n FROM posters").get().n, 0)
})
