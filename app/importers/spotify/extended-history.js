// Spotify listening history, from the person's own data download
// (spotify.com/account/privacy → "Extended streaming history"), read on the
// device. No Spotify API is called and nothing is uploaded.
//
// Extended streaming history: JSON arrays of streams, one object per stream,
// with (among others) ts (UTC end time), ms_played,
// master_metadata_track_name, master_metadata_album_artist_name,
// master_metadata_album_album_name, spotify_track_uri, skipped. Podcast
// streams have no track name and are left out.
// The yearly "Streaming history" (StreamingHistory_music_*.json: endTime,
// artistName, trackName, msPlayed) has no album: its tracks and artists are
// read, and the albums are reported as missing rather than guessed.
//
// Rules (documented in docs/IMPORTERS.md):
//   - a stream counts as a play from 30 s on (the threshold Spotify uses for
//     a stream); every millisecond counts towards listening time
//   - the day of a stream is its local date in `timeZone` (default: this
//     device's), so a night session stays on the night it happened
//   - favourites of an album = its most played tracks (up to 3, at least
//     3 plays): derived, and labelled so
//   - this is the whole history of the month, not Spotify's "top tracks"
import { emptyImport } from "../normalized.js"

export const PLAY_MS = 30_000

/** a stream in a common shape, or null for podcasts and unknown records */
function readStream(r) {
  if (r && typeof r === "object" && "ms_played" in r) {
    if (!r.master_metadata_track_name) return null
    return {
      end: new Date(r.ts),
      ms: +r.ms_played || 0,
      track: r.master_metadata_track_name,
      artist: r.master_metadata_album_artist_name ?? null,
      album: r.master_metadata_album_album_name ?? null,
      uri: r.spotify_track_uri ?? null,
    }
  }
  if (r && typeof r === "object" && "msPlayed" in r && r.trackName) {
    // "2026-11-03 21:14" is UTC in the yearly export
    return { end: new Date(String(r.endTime).replace(" ", "T") + ":00Z"), ms: +r.msPlayed || 0, track: r.trackName, artist: r.artistName ?? null, album: null, uri: null }
  }
  return null
}

function localParts(date, timeZone) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]))
  return { year: +p.year, month: +p.month, day: +p.day }
}

/** every stream of one or more export files (each an array) */
export function readExport(files) {
  const out = []
  let skipped = 0
  for (const arr of files) {
    if (!Array.isArray(arr)) throw new Error("This file is not a Spotify streaming history (expected a JSON list).")
    for (const r of arr) {
      const s = readStream(r)
      if (s && !Number.isNaN(s.end.getTime())) out.push(s)
      else skipped++
    }
  }
  return { streams: out, skipped }
}

/** the months present in the history, most recent first, with their minutes */
export function monthsIn(streams, { timeZone } = {}) {
  const m = new Map()
  for (const s of streams) {
    const { year, month } = localParts(s.end, timeZone)
    const k = `${year}-${String(month).padStart(2, "0")}`
    m.set(k, (m.get(k) ?? 0) + s.ms / 60000)
  }
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, minutes]) => ({ year: +k.slice(0, 4), month: +k.slice(5), minutes: Math.round(minutes) }))
}

/**
 * One month of the history, grouped by album, artist and track.
 * @param {object[]} streams from readExport
 * @param {{year:number, month:number, timeZone?:string, files?:string[]}} opt
 */
export function monthFromHistory(streams, { year, month, timeZone, files } = {}) {
  const imp = emptyImport("spotify-extended-history", "Spotify streaming history", { month, year })
  imp.source.files = files ?? []
  imp.confidence = "exact"
  const albums = new Map(), artists = new Map(), tracks = new Map()
  let totalMs = 0, plays = 0, noAlbum = 0
  for (const s of streams) {
    const d = localParts(s.end, timeZone)
    if (d.year !== year || d.month !== month) continue
    const play = s.ms >= PLAY_MS ? 1 : 0
    totalMs += s.ms
    plays += play
    const ar = artists.get(s.artist) ?? { name: s.artist, ms: 0, plays: 0 }
    ar.ms += s.ms; ar.plays += play
    artists.set(s.artist, ar)
    const tk = `${s.track}␟${s.artist}␟${s.album ?? ""}`
    const t = tracks.get(tk) ?? { title: s.track, artist: s.artist, album: s.album, ms: 0, plays: 0 }
    t.ms += s.ms; t.plays += play
    tracks.set(tk, t)
    if (!s.album) { noAlbum++; continue }
    const ak = `${s.album}␟${s.artist}`
    const a = albums.get(ak) ?? { title: s.album, artist: s.artist, ms: 0, plays: 0, days: new Set(), dayMs: {}, tracks: new Map() }
    a.ms += s.ms; a.plays += play
    if (play) a.days.add(d.day)
    a.dayMs[d.day] = (a.dayMs[d.day] ?? 0) + s.ms
    a.tracks.set(s.track, (a.tracks.get(s.track) ?? 0) + play)
    albums.set(ak, a)
  }
  imp.albums = [...albums.values()]
    .map((a) => ({
      title: a.title,
      artist: a.artist,
      minutes: +(a.ms / 60000).toFixed(1),
      plays: a.plays,
      days: [...a.days].sort((x, y) => x - y),
      // minutes on each day the album was played (exact, from the streams)
      dayMinutes: Object.fromEntries([...a.days].sort((x, y) => x - y).map((d) => [d, +(a.dayMs[d] / 60000).toFixed(1)])),
      tracksHeard: a.tracks.size,
      favorites: [...a.tracks.entries()].filter(([, n]) => n >= 3).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([title, n]) => ({ title, plays: n, confidence: "derived" })),
      source: "spotify-extended-history",
      confidence: "exact",
    }))
    .sort((x, y) => y.minutes - x.minutes)
  imp.artists = [...artists.values()].map((a) => ({ name: a.name, minutes: +(a.ms / 60000).toFixed(1), plays: a.plays })).sort((x, y) => y.minutes - x.minutes)
  imp.tracks = [...tracks.values()].map((t) => ({ title: t.title, artist: t.artist, album: t.album, minutes: +(t.ms / 60000).toFixed(1), plays: t.plays })).sort((x, y) => y.plays - x.plays || y.minutes - x.minutes)
  imp.playCounts.total = plays
  imp.listeningDuration.minutes = +(totalMs / 60000).toFixed(1)
  imp.genres = [] // the export has no genres: they come from the album reading (MusicBrainz, Deezer)
  // notes are codes; the interface words them in its language
  if (noAlbum) imp.notes.push({ code: "noAlbum", n: noAlbum })
  if (!imp.albums.length && !imp.tracks.length) imp.notes.push({ code: "emptyMonth" })
  imp.notes.push({ code: "favouritesDerived" })
  return imp
}
