// The public gallery: a small client for the gallery API (gallery-api/, a
// Cloudflare Worker with D1). The address of the API is written into
// <meta name="album-poster-api"> when the site is published (repository
// variable GALLERY_API_URL). Without it the gallery shows only the
// demonstration posters and publishing says it is not available yet.
// On a local server (localhost / 127.0.0.1) ?api=… points to a local API.

const LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
const KEY = "album-poster/local-api"

function resolveApi() {
  if (LOCAL) {
    const q = new URLSearchParams(location.search).get("api")
    if (q) try { sessionStorage.setItem(KEY, q) } catch {}
    const s = q ?? (() => { try { return sessionStorage.getItem(KEY) } catch { return null } })()
    if (s) return s.replace(/\/$/, "")
  }
  const meta = document.querySelector('meta[name="album-poster-api"]')?.content?.trim() ?? ""
  return /^https:\/\//.test(meta) ? meta.replace(/\/$/, "") : ""
}
export const API = resolveApi()
export const galleryReady = Boolean(API)

export class GalleryError extends Error {
  constructor(code, status) {
    super(code)
    this.code = code
    this.status = status
  }
}

async function call(path, init) {
  let res
  try {
    res = await fetch(API + path, init)
  } catch {
    throw new GalleryError("network")
  }
  let body = null
  try { body = await res.json() } catch {}
  if (!res.ok) throw new GalleryError(body?.error ?? "server", res.status)
  return body
}

/** newest first; `before` is the cursor returned as `next` */
export async function listPosters({ before, limit = 24 } = {}) {
  if (!API) return { posters: [], next: null }
  const q = new URLSearchParams({ limit: String(limit) })
  if (before) q.set("before", before)
  const out = await call(`/posters?${q}`)
  return { posters: out.posters.map((p) => ({ ...p, image: `${API}/posters/${encodeURIComponent(p.id)}/image` })), next: out.next }
}

/**
 * @param {{name:string, period:{year:number, month:number}|null, algorithm:string, image:Blob, website?:string, elapsed:number}} p
 *   website is the honeypot (always empty for people); elapsed is the time the
 *   form was open, in ms (very fast submissions are refused)
 */
export async function publishPoster(p) {
  if (!API) throw new GalleryError("unavailable")
  const form = new FormData()
  form.set("name", p.name)
  if (p.period) {
    form.set("year", String(p.period.year))
    form.set("month", String(p.period.month))
  }
  form.set("algorithm", p.algorithm)
  form.set("website", p.website ?? "")
  form.set("elapsed", String(Math.round(p.elapsed)))
  form.set("image", p.image, "poster")
  return call("/posters", { method: "POST", body: form })
}

export async function reportPoster(id) {
  if (!API) throw new GalleryError("unavailable")
  return call(`/posters/${encodeURIComponent(id)}/report`, { method: "POST" })
}

/** the name as it will be shown: trimmed, single spaces, no control characters */
export function cleanName(s) {
  return String(s ?? "").normalize("NFC").replace(/[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁦-⁩]/g, "").replace(/\s+/g, " ").trim()
}
export const NAME_MAX = 40
