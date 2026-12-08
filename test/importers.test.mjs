import assert from "node:assert/strict"
import { test } from "node:test"
import { monthFromHistory, monthsIn, readExport } from "../app/importers/spotify/extended-history.js"
import { parsePieText } from "../app/importers/spotify-pie/screenshot.js"
import { fromRecipe } from "../app/importers/manual/manual.js"
import { toRecipeAlbums } from "../app/importers/normalized.js"
import { compose } from "../app/engine/compose.js"

// invented streams, in the shape of Spotify's extended streaming history
const S = (ts, ms, track, artist, album) => ({ ts, ms_played: ms, master_metadata_track_name: track, master_metadata_album_artist_name: artist, master_metadata_album_album_name: album, spotify_track_uri: "spotify:track:x" })
const FILE = [
  S("2026-11-03T21:00:00Z", 200000, "One", "Test Artist", "Test Album"),
  S("2026-11-03T21:04:00Z", 180000, "One", "Test Artist", "Test Album"),
  S("2026-11-04T10:00:00Z", 190000, "One", "Test Artist", "Test Album"),
  S("2026-11-04T10:04:00Z", 12000, "Two", "Test Artist", "Test Album"), // skipped: not a play
  S("2026-11-05T10:00:00Z", 240000, "Other", "Second", "Second Album"),
  S("2026-12-01T02:30:00Z", 240000, "Late", "Second", "Second Album"), // 30 Nov in São Paulo
  S("2026-10-20T10:00:00Z", 240000, "Old", "Second", "Second Album"),
  { ts: "2026-11-06T10:00:00Z", ms_played: 900000, master_metadata_track_name: null, episode_name: "A podcast" },
]

test("the Spotify history: one month, grouped by album, plays from 30 s", () => {
  const { streams, skipped } = readExport([FILE])
  assert.equal(skipped, 1, "the podcast is left out")
  const imp = monthFromHistory(streams, { year: 2026, month: 11, timeZone: "UTC" })
  assert.equal(imp.confidence, "exact")
  const a = imp.albums.find((x) => x.title === "Test Album")
  assert.equal(a.plays, 3)
  assert.equal(a.minutes, +((200000 + 180000 + 190000 + 12000) / 60000).toFixed(1), "every millisecond counts as time")
  assert.deepEqual(a.days, [3, 4])
  assert.deepEqual(a.dayMinutes, { 3: +((200000 + 180000) / 60000).toFixed(1), 4: +((190000 + 12000) / 60000).toFixed(1) })
  assert.deepEqual(a.favorites, [{ title: "One", plays: 3, confidence: "derived" }])
  assert.equal(imp.playCounts.total, 4)
  assert.deepEqual(imp.genres, [], "the export has no genres; none are invented")
})

test("the day of a stream is its local date", () => {
  const { streams } = readExport([FILE])
  const sp = monthFromHistory(streams, { year: 2026, month: 11, timeZone: "America/Sao_Paulo" })
  assert.deepEqual(sp.albums.find((x) => x.title === "Second Album").days, [5, 30])
  assert.deepEqual(monthsIn(streams, { timeZone: "UTC" }).map((m) => `${m.year}-${m.month}`), ["2026-12", "2026-11", "2026-10"])
})

test("the yearly export has no album: albums are reported missing, not guessed", () => {
  const { streams } = readExport([[{ endTime: "2026-11-02 20:00", artistName: "A", trackName: "T", msPlayed: 100000 }]])
  const imp = monthFromHistory(streams, { year: 2026, month: 11, timeZone: "UTC" })
  assert.equal(imp.albums.length, 0)
  assert.equal(imp.tracks.length, 1)
  assert.ok(imp.notes.some((n) => n.code === "noAlbum"))
})

test("a file that is not a history is refused", () => {
  assert.throws(() => readExport([{ hello: 1 }]))
})

test("Spotify Pie: lines copied from the screenshot become genres and artists to review", () => {
  const imp = parsePieText("Top genres\n1. Indie Pop 32%\n2) dream pop 18,5 %\n• shoegaze\nTop artists\n2Pac\n100 gecs\nspotify-pie.com")
  assert.deepEqual(imp.genres.map((g) => [g.name, g.share]), [["indie pop", 0.32], ["dream pop", 0.185], ["shoegaze", null]])
  assert.deepEqual(imp.artists.map((a) => a.name), ["2Pac", "100 gecs"])
  assert.equal(imp.confidence, "manual")
  assert.equal(imp.albums.length, 0)
})

test("an import becomes albums of a poster, and the poster is made from it", () => {
  const { streams } = readExport([FILE])
  const imp = monthFromHistory(streams, { year: 2026, month: 11, timeZone: "UTC" })
  const albums = toRecipeAlbums(imp)
  const recipe = { seed: 1, data: { year: 2026, month: 11, albums }, settings: {} }
  const c = compose(recipe)
  assert.equal(c.stats.albums, 2)
  assert.ok(!c.stats.estimated.some((e) => /minutos|reproduções/.test(e)), "minutes and plays come from the history")
  assert.equal(fromRecipe(recipe).albums[0].source, "spotify-extended-history")
})
