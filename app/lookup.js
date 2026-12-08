// Finding an album by its name, and reading it.
//
// Deezer's public catalogue gives the search, the genre, the tracks with
// their length, tempo and loudness, and the cover (read on this device for
// its colours, never drawn on the poster nor stored). MusicBrainz gives the
// tags listeners voted on, for the album and the artist: the general
// consensus on what the music is like. Only the album's name and artist
// leave the device, to those two services; no key, no account.
import { readCharacter } from "./engine/character.js"
import { extractPalette } from "./engine/palette.js"

const DEEZER = "https://api.deezer.com"
const MB = "https://musicbrainz.org/ws/2"

// Deezer answers browsers through JSONP only
let jsonpId = 0
function jsonp(url, timeout = 9000) {
  return new Promise((resolve, reject) => {
    const name = `__ap_cb${++jsonpId}`
    const s = document.createElement("script")
    const done = (fn, v) => { clearTimeout(t); delete window[name]; s.remove(); fn(v) }
    const t = setTimeout(() => done(reject, new Error("timeout")), timeout)
    window[name] = (data) => (data?.error ? done(reject, new Error(data.error.message || "error")) : done(resolve, data))
    s.onerror = () => done(reject, new Error("network"))
    s.src = `${url}${url.includes("?") ? "&" : "?"}output=jsonp&callback=${name}`
    document.head.append(s)
  })
}

// MusicBrainz asks for at most one request a second: its calls wait their turn
let mbQueue = Promise.resolve()
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
function mb(url) {
  const run = mbQueue.then(async () => {
    try {
      return await json(url)
    } catch (e) {
      if (String(e.message) !== "503") throw e
      await pause(1600)
      return await json(url)
    } finally {
      await pause(1100)
    }
  })
  mbQueue = run.catch(() => {})
  return run
}

async function json(url, timeout = 6000) {
  const c = new AbortController()
  const t = setTimeout(() => c.abort(), timeout)
  try {
    const r = await fetch(url, { signal: c.signal, headers: { Accept: "application/json" } })
    if (!r.ok) throw new Error(r.status)
    return await r.json()
  } finally {
    clearTimeout(t)
  }
}

const clean = (title) => title.replace(/\s*[([](?:[^)\]]*?(?:remaster|deluxe|edition|anniversary|expanded|version|bonus)[^)\]]*?)[)\]]/gi, "").trim()

/** @returns {Promise<{id:number, title:string, artist:string, tracks:number, cover:string}[]>} */
export async function searchAlbums(q) {
  if (!q.trim()) return []
  const r = await jsonp(`${DEEZER}/search/album?q=${encodeURIComponent(q.trim())}&limit=8`)
  const seen = new Set()
  return (r.data ?? [])
    .filter((a) => a.record_type !== "single" || a.nb_tracks > 3)
    .map((a) => ({ id: a.id, title: clean(a.title), artist: a.artist?.name ?? "", tracks: a.nb_tracks, cover: a.cover_small }))
    .filter((a) => { const k = `${a.title}␟${a.artist}`.toLowerCase(); return !seen.has(k) && seen.add(k) })
}

async function coverPalette(src) {
  const img = new Image()
  img.crossOrigin = "anonymous"
  img.src = src
  await img.decode()
  const c = document.createElement("canvas")
  c.width = c.height = 64
  const g = c.getContext("2d", { willReadFrequently: true })
  g.drawImage(img, 0, 0, 64, 64)
  return extractPalette(g.getImageData(0, 0, 64, 64).data, 5).slice(0, 5).map((p) => ({ hex: p.hex, weight: +p.weight.toFixed(3) }))
}

// tags already read are kept on this device: MusicBrainz is asked once per album
const TAGS = "album-poster/tags/v1"
const tagCache = (() => { try { return JSON.parse(localStorage.getItem(TAGS)) || {} } catch { return {} } })()

async function mbTags(title, artist) {
  const key = `${title}␟${artist}`.toLowerCase()
  if (tagCache[key]) return tagCache[key]
  const q = (s) => `"${s.replace(/["\\]/g, "")}"`
  const tags = new Map()
  const add = (list, k) => { for (const t of list ?? []) tags.set(t.name, (tags.get(t.name) ?? 0) + t.count * k) }
  try {
    const rg = await mb(`${MB}/release-group/?query=${encodeURIComponent(`releasegroup:${q(title)} AND artist:${q(artist)}`)}&limit=1&fmt=json`)
    const hit = rg["release-groups"]?.[0]
    if (hit && hit.score >= 80) add(hit.tags, 2)
  } catch {}
  try {
    const ar = await mb(`${MB}/artist/?query=${encodeURIComponent(`artist:${q(artist)}`)}&limit=1&fmt=json`)
    const hit = ar.artists?.[0]
    if (hit && hit.score >= 90) add(hit.tags, 1)
  } catch {}
  const out = [...tags].map(([name, count]) => ({ name, count }))
  if (out.length) {
    tagCache[key] = out
    try { localStorage.setItem(TAGS, JSON.stringify(tagCache)) } catch {}
  }
  return out
}

async function trackFacts(tracks) {
  const pick = tracks.slice(0, 12)
  const out = []
  for (let i = 0; i < pick.length; i += 4) {
    const batch = await Promise.all(pick.slice(i, i + 4).map((t) => jsonp(`${DEEZER}/track/${t.id}`).catch(() => null)))
    out.push(...batch.filter(Boolean))
  }
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
  return {
    tempo: avg(out.map((t) => t.bpm).filter((b) => b > 30)),
    loudness: avg(out.map((t) => t.gain).filter((g) => Number.isFinite(g) && g !== 0)),
  }
}

/**
 * Everything the poster can know about an album, from its Deezer id.
 * @param {(stage:string)=>void} onStage  progress words for the interface
 */
export async function readAlbum(id, onStage = () => {}) {
  onStage("Reading the album")
  const a = await jsonp(`${DEEZER}/album/${id}`)
  const tracks = a.tracks?.data ?? []
  const seconds = tracks.reduce((s, t) => s + (t.duration || 0), 0) || a.duration || 0
  const title = clean(a.title), artist = a.artist?.name ?? ""
  onStage("Reading the cover's colours")
  const [palette, tags, facts] = await Promise.all([
    coverPalette(a.cover_medium).catch(() => []),
    (onStage("Reading what listeners say"), mbTags(title, artist)),
    trackFacts(tracks),
  ])
  const genres = (a.genres?.data ?? []).map((g) => g.name)
  const length = tracks.length ? seconds / tracks.length : null
  const character = readCharacter({ genres, tags, tempo: facts.tempo, loudness: facts.loudness, length })
  return {
    title,
    artist,
    year: a.release_date ? +a.release_date.slice(0, 4) : null,
    tracks: tracks.length || a.nb_tracks || null,
    // listened once, unless the person says otherwise
    plays: null,
    minutes: null,
    albumMinutes: Math.round(seconds / 60),
    genres,
    tags: tags.sort((x, y) => y.count - x.count).slice(0, 12),
    tempo: Number.isFinite(facts.tempo) ? +facts.tempo.toFixed(1) : null,
    loudness: Number.isFinite(facts.loudness) ? +facts.loudness.toFixed(1) : null,
    length: length ? Math.round(length) : null,
    character,
    palette,
    source: { deezer: id },
  }
}
