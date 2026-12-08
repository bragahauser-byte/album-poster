// Album Poster — public gallery API. A Cloudflare Worker over a D1 database
// (both on Cloudflare's free plan: no card, no billing). It stores, for each
// published poster, only: id, display name, poster image, optional month and
// year, publication date and algorithm version. No listening data, no
// e-mail, no account.
//
//   GET    /posters?limit=24&before=<cursor>   newest first, hidden ones left out
//   GET    /posters/:id/image                  the image, immutable
//   POST   /posters                            multipart: name, year?, month?,
//                                              algorithm, image, website (honeypot),
//                                              elapsed (ms the form was open)
//   POST   /posters/:id/report                 one report per connection;
//                                              3 reports hide the poster
//   DELETE /posters/:id                        Authorization: Bearer ADMIN_TOKEN
//
// Secrets (wrangler secret put): ADMIN_TOKEN, IP_SALT.
// Vars (wrangler.toml): ALLOWED_ORIGINS, HOURLY_LIMIT, DAILY_CAP.

export const LIMITS = {
  nameMax: 40,
  imageMax: 900 * 1024,
  bodyMax: 1200 * 1024,
  minElapsed: 3000,
  reportsToHide: 3,
  pageMax: 48,
}

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } })
const fail = (code, status) => json({ error: code }, status)

/** the name as shown: NFC, no control or direction characters, single spaces */
export function cleanName(s) {
  return String(s ?? "").normalize("NFC").replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩﻿]/g, "").replace(/\s+/g, " ").trim()
}
/** letters, marks, digits, spaces and simple punctuation; no links, no e-mail */
export function validName(name) {
  if (name.length < 1 || name.length > LIMITS.nameMax) return false
  if (!/^[\p{L}\p{M}\p{N} .,'’\-_&()!?]+$/u.test(name)) return false
  if (!/[\p{L}\p{N}]/u.test(name)) return false
  if (/(https?|www\.|\.(com|net|org|br|io|xyz|ru)\b)/i.test(name)) return false
  return true
}

/** width and height of a WebP or JPEG, read from its bytes; null if neither */
export function imageInfo(b) {
  const u32le = (i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)
  if (b.length > 30 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") {
    const kind = String.fromCharCode(...b.slice(12, 16))
    if (kind === "VP8X") return { mime: "image/webp", w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) }
    if (kind === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) return { mime: "image/webp", w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff }
    if (kind === "VP8L" && b[20] === 0x2f) {
      const v = u32le(21) >>> 0
      return { mime: "image/webp", w: (v & 0x3fff) + 1, h: ((v >>> 14) & 0x3fff) + 1 }
    }
    return null
  }
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    let i = 2
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null
      const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3]
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { mime: "image/jpeg", h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8] }
      i += 2 + len
    }
  }
  return null
}
/** a poster: A3 proportions (297 × 420) within 2 %, 600 to 2000 px wide */
export const posterShaped = ({ w, h }) => w >= 600 && w <= 2000 && Math.abs(h / w - 420 / 297) < 0.03 * (420 / 297)

async function sha256(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("")
}
function sameSecret(a, b) {
  if (!a || !b || a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}
const newId = () => {
  const b = crypto.getRandomValues(new Uint8Array(12))
  return [...b].map((x) => x.toString(36).padStart(2, "0")).join("").slice(0, 16)
}

function cors(req, env) {
  const origin = req.headers.get("origin")
  const allowed = String(env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean)
  if (!origin || !allowed.includes(origin)) return {}
  return { "access-control-allow-origin": origin, vary: "origin", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    const c = cors(req, env)
    const withCors = (res) => { for (const [k, v] of Object.entries(c)) res.headers.set(k, v); res.headers.set("x-content-type-options", "nosniff"); return res }
    if (req.method === "OPTIONS") return withCors(new Response(null, { status: 204 }))
    try {
      return withCors(await route(req, env, url, c))
    } catch (e) {
      console.error(e)
      return withCors(fail("server", 500))
    }
  },
}

async function route(req, env, url, c) {
  const parts = url.pathname.replace(/\/+$/, "").split("/").filter(Boolean)
  const ip = req.headers.get("cf-connecting-ip") ?? "local"
  const ipHash = () => sha256(`${env.IP_SALT ?? env.ADMIN_TOKEN ?? "album-poster"}|${ip}`)

  if (parts[0] !== "posters") return fail("notFound", 404)

  // ── list ──────────────────────────────────────────────────────────────────
  if (req.method === "GET" && parts.length === 1) {
    const limit = Math.min(LIMITS.pageMax, Math.max(1, +url.searchParams.get("limit") || 24))
    const before = url.searchParams.get("before")
    let rows
    if (before && /^\d{4}-[\d\-T:.Z]+\|[a-z0-9]+$/.test(before)) {
      const [created, id] = before.split("|")
      rows = (await env.DB.prepare("SELECT id, name, year, month, algorithm, created FROM posters WHERE hidden = 0 AND (created < ?1 OR (created = ?1 AND id < ?2)) ORDER BY created DESC, id DESC LIMIT ?3").bind(created, id, limit + 1).all()).results
    } else {
      rows = (await env.DB.prepare("SELECT id, name, year, month, algorithm, created FROM posters WHERE hidden = 0 ORDER BY created DESC, id DESC LIMIT ?1").bind(limit + 1).all()).results
    }
    const more = rows.length > limit
    const posters = rows.slice(0, limit)
    const last = posters.at(-1)
    return json({ posters, next: more && last ? `${last.created}|${last.id}` : null }, 200, { "cache-control": "public, max-age=30" })
  }

  // ── image ─────────────────────────────────────────────────────────────────
  if (req.method === "GET" && parts.length === 3 && parts[2] === "image") {
    const row = await env.DB.prepare("SELECT image, mime FROM posters WHERE id = ?1 AND hidden = 0").bind(parts[1]).first()
    if (!row) return fail("notFound", 404)
    const bytes = row.image instanceof Uint8Array ? row.image : new Uint8Array(row.image)
    return new Response(bytes, { headers: {
      "content-type": row.mime === "image/jpeg" ? "image/jpeg" : "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
      "cross-origin-resource-policy": "cross-origin",
    } })
  }

  // ── publish ───────────────────────────────────────────────────────────────
  if (req.method === "POST" && parts.length === 1) {
    if (!c["access-control-allow-origin"]) return fail("origin", 403)
    if (+(req.headers.get("content-length") ?? 0) > LIMITS.bodyMax) return fail("image", 413)
    let form
    try { form = await req.formData() } catch { return fail("image", 400) }
    if (String(form.get("website") ?? "") !== "" || !(+form.get("elapsed") >= LIMITS.minElapsed)) return fail("spam", 400)
    const name = cleanName(form.get("name"))
    if (!validName(name)) return fail("name", 400)
    const algorithm = String(form.get("algorithm") ?? "")
    if (!/^\d{1,2}\.\d{1,2}\.\d{1,3}$/.test(algorithm)) return fail("server", 400)
    let year = form.get("year"), month = form.get("month")
    year = year == null || year === "" ? null : +year
    month = month == null || month === "" ? null : +month
    if ((year == null) !== (month == null)) return fail("server", 400)
    if (year != null && !(Number.isInteger(year) && year >= 2000 && year <= 2100 && Number.isInteger(month) && month >= 1 && month <= 12)) return fail("server", 400)
    const file = form.get("image")
    if (!file || typeof file.arrayBuffer !== "function" || file.size > LIMITS.imageMax) return fail("image", 413)
    const bytes = new Uint8Array(await file.arrayBuffer())
    const info = imageInfo(bytes)
    if (!info || !posterShaped(info)) return fail("image", 415)

    const who = await ipHash()
    const hourAgo = new Date(Date.now() - 3600e3).toISOString()
    const dayAgo = new Date(Date.now() - 86400e3).toISOString()
    const mine = await env.DB.prepare("SELECT COUNT(*) AS n FROM submissions WHERE ip_hash = ?1 AND created > ?2").bind(who, hourAgo).first()
    if (mine.n >= (+env.HOURLY_LIMIT || 3)) return fail("rate", 429)
    const all = await env.DB.prepare("SELECT COUNT(*) AS n FROM submissions WHERE created > ?1").bind(dayAgo).first()
    if (all.n >= (+env.DAILY_CAP || 300)) return fail("full", 503)

    const id = newId()
    const created = new Date().toISOString()
    await env.DB.batch([
      env.DB.prepare("INSERT INTO posters (id, name, year, month, algorithm, created, image, mime, size) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)").bind(id, name, year, month, algorithm, created, bytes, info.mime, bytes.length),
      env.DB.prepare("INSERT INTO submissions (ip_hash, created) VALUES (?1, ?2)").bind(who, created),
      env.DB.prepare("DELETE FROM submissions WHERE created < ?1").bind(dayAgo),
    ])
    return json({ id, name, year, month, algorithm, created }, 201)
  }

  // ── report ────────────────────────────────────────────────────────────────
  if (req.method === "POST" && parts.length === 3 && parts[2] === "report") {
    if (!c["access-control-allow-origin"]) return fail("origin", 403)
    const id = parts[1]
    const exists = await env.DB.prepare("SELECT id FROM posters WHERE id = ?1").bind(id).first()
    if (!exists) return fail("notFound", 404)
    const who = await ipHash()
    await env.DB.prepare("INSERT OR IGNORE INTO reports (poster_id, ip_hash, created) VALUES (?1, ?2, ?3)").bind(id, who, new Date().toISOString()).run()
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM reports WHERE poster_id = ?1").bind(id).first()).n
    await env.DB.prepare("UPDATE posters SET reports = ?2, hidden = CASE WHEN ?2 >= ?3 THEN 1 ELSE hidden END WHERE id = ?1").bind(id, n, LIMITS.reportsToHide).run()
    return json({ ok: true })
  }

  // ── remove (owner of the gallery only) ───────────────────────────────────
  if (req.method === "DELETE" && parts.length === 2) {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "")
    if (!sameSecret(token, env.ADMIN_TOKEN)) return fail("forbidden", 403)
    await env.DB.batch([
      env.DB.prepare("DELETE FROM reports WHERE poster_id = ?1").bind(parts[1]),
      env.DB.prepare("DELETE FROM posters WHERE id = ?1").bind(parts[1]),
    ])
    return json({ ok: true })
  }

  return fail("notFound", 404)
}
