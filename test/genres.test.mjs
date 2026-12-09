// Genres: every genre builds a poster in the current families, with real
// layers, its own form, and a pulse that follows the weekdays of the month.
import { test } from "node:test"
import assert from "node:assert/strict"
import { GENRES, genreRecipe } from "../app/genres.js"
import { DEFAULT_SETTINGS, compose } from "../app/engine/compose.js"
import { posterText } from "../app/engine/render.js"

const full = (r) => ({ ...r, settings: { ...DEFAULT_SETTINGS, ...r.settings } })

test("heavy metal and Brazilian funk are among the genres, each with its own form", () => {
  const keys = GENRES.map((g) => g.key)
  for (const k of ["metal", "funk", "samba", "mpb", "rock", "indie", "electronic", "brasil"]) assert.ok(keys.includes(k), k)
  // form, settings and pigments together: no two genres are the same poster
  const sig = (g) => JSON.stringify([g.family, g.settings, g.layers[0].palette])
  assert.equal(new Set(GENRES.map(sig)).size, GENRES.length)
  assert.ok(new Set(GENRES.map((g) => g.family)).size === 2, "both Field and Waves are used")
})

test("every genre composes in the current families (Field or Waves), never marbling", () => {
  for (const g of GENRES) {
    assert.ok(["field", "waves"].includes(g.family), g.key)
    const comp = compose(full(genreRecipe(g, 2026, 3)))
    assert.equal(comp.kind, g.family, g.key)
    assert.equal(comp.month.albums.length, g.layers.length, g.key)
  }
})

test("the pulse sits on the weekdays: Brazilian funk lives on Friday to Sunday", () => {
  const r = genreRecipe(GENRES.find((g) => g.key === "funk"), 2026, 3)
  const carioca = r.data.albums[0]
  const weekday = (d) => (new Date(Date.UTC(2026, 2, d)).getUTCDay() + 6) % 7
  assert.ok(carioca.days.length >= 12)
  assert.ok(carioca.days.every((d) => weekday(d) >= 4))
})

test("a genre's key names its currents, counts them, and claims no hours or tracks", () => {
  const comp = compose(full(genreRecipe(GENRES.find((g) => g.key === "metal"), 2026, 3)))
  const t = posterText(comp)
  assert.equal(t.line1, "3 genre currents")
  assert.deepEqual(t.albums, ["01  Heavy metal", "02  Thrash metal", "03  Doom metal"])
})

test("a song is one track, keyed with its artist", () => {
  const r = { seed: 1, settings: { ...DEFAULT_SETTINGS }, data: { year: 2026, month: 3, albums: [
    { id: "s1", kind: "song", title: "Construção", artist: "Chico Buarque", tracks: 1, length: 384, days: [3, 9], plays: 6 },
    { id: "a1", title: "AM", artist: "Arctic Monkeys", tracks: 12, days: [4], plays: 12 },
  ] } }
  const t = posterText(compose(r))
  assert.match(t.line1, /^1 album · 1 song · 12 tracks/)
  assert.equal(t.albums[0], "01  Construção — Chico Buarque")
})
