// Every language has every key, plural forms where English has them, the
// same {placeholders}, and every key the code asks for exists.
import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { LANGS, makeTr, matchLang } from "../app/i18n-core.js"
import { DEMO_GALLERY } from "../app/demo-gallery.js"
import { GENRES } from "../app/genres.js"
import { FAMILIES, PATHS } from "../app/engine/compose.js"
import { PAPERS } from "../app/engine/render.js"

const load = (l) => JSON.parse(readFileSync(new URL(`../locales/${l}.json`, import.meta.url), "utf8"))
const all = Object.fromEntries(LANGS.map((l) => [l, load(l)]))
const holes = (v) => [...JSON.stringify(v).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",")

test("the four languages have exactly the same keys", () => {
  const ref = Object.keys(all.en).sort()
  for (const l of LANGS) assert.deepEqual(Object.keys(all[l]).sort(), ref, l)
})

test("no translation is empty, and placeholders and plurals match English", () => {
  for (const l of LANGS) for (const [k, v] of Object.entries(all[l])) {
    assert.ok(typeof v === "object" ? v.other : v.trim(), `${l} ${k} empty`)
    assert.equal(typeof v, typeof all.en[k], `${l} ${k} plural shape`)
    const want = new Set(holes(all.en[k]).split(",")), got = new Set(holes(v).split(","))
    assert.deepEqual(got, want, `${l} ${k} placeholders`)
  }
})

test("every key the code uses exists", () => {
  const files = ["app/main.js", "app/engine/blueprint.js", "landing/landing.js", "app/index.html", "index.html"]
  const used = new Set()
  for (const f of files) {
    const s = readFileSync(new URL(`../${f}`, import.meta.url), "utf8")
    for (const m of s.matchAll(/\bt\("([\w.]+)"/g)) used.add(m[1])
    for (const m of s.matchAll(/data-i18n="([\w.]+)"/g)) used.add(m[1])
    for (const m of s.matchAll(/data-i18n-attr="([^"]+)"/g)) for (const p of m[1].split(";")) used.add(p.split(":")[1].trim())
  }
  // keys built from data
  for (const k of Object.keys(FAMILIES)) used.add(`form.${k}`).add(`form.${k}.blurb`)
  for (const k of Object.keys(PATHS)) used.add(`path.${k}`)
  for (const k of Object.keys(PAPERS)) used.add(`paper.${k}`)
  for (const d of DEMO_GALLERY) used.add(`gallery.${d.key}`).add(`persona.${d.key}`)
  for (const g of GENRES) used.add(`genre.${g.key}`).add(`genre.${g.key}.blurb`)
  for (const k of ["", "Song"]) used.add(`search.label${k}`).add(`search.placeholder${k}`).add(`search.aria${k}`)
  for (const k of ["albums", "songs", "genres", "tracks"]) used.add(`poster.${k}`)
  for (const k of ["period", "layers", "events", "repeated", "pigments", "attractors", "flow", "turbulence", "final"]) used.add(`bp.${k}`)
  for (const k of ["period", "layers", "events", "intensity", "repeated", "pigments", "ground", "attractors", "flow", "turbulence", "seed"]) used.add(`map.${k}.dt`).add(`map.${k}.dd`)
  for (const k of ["noCounts", "partialCounts", "noDates", "undated", "evenSplit", "paletteEstimated"]) used.add(`notice.${k}`)
  for (const k of ["noAlbum", "emptyMonth", "favouritesDerived", "pieReview"]) used.add(`importNote.${k}`)
  for (const k of ["tone", "complement", "lightNeutral", "darkNeutral"]) used.add(`color.ground.${k}`)
  for (const k of ["album", "cover", "tags"]) used.add(`reading.loading.${k}`)
  for (const k of ["network", "unavailable", "server", "name", "image", "rate", "full", "spam"]) used.add(`publish.error.${k}`)
  for (const w of ["agitated", "driving", "steady", "calm", "still", "joyful", "bright", "bittersweet", "melancholic", "dark", "long_songs", "short_songs"]) used.add(`char.${w}`)
  const missing = [...used].filter((k) => !(k in all.en))
  assert.deepEqual(missing, [])
})

test("language detection: browser first match, otherwise Portuguese", () => {
  assert.equal(matchLang(["fr-CA", "en"]), "fr")
  assert.equal(matchLang(["es-419"]), "es")
  assert.equal(matchLang(["pt-PT"]), "pt-BR")
  assert.equal(matchLang(["de-DE", "ja"]), "pt-BR")
  assert.equal(matchLang([]), "pt-BR")
})

test("plurals, numbers and months follow the language", () => {
  const pt = makeTr("pt-BR", all["pt-BR"]), fr = makeTr("fr", all.fr)
  assert.equal(pt.t("poster.albums", { n: 1 }), "1 álbum")
  assert.equal(pt.t("poster.albums", { n: 3 }), "3 álbuns")
  assert.equal(pt.month(11), "Novembro")
  assert.equal(fr.month(2), "Février")
  assert.match(makeTr("en", all.en).t("unit.plays", { n: 1200 }), /^1,200 plays$/)
})

test("locale files are the only ones in locales/", () => {
  assert.deepEqual(readdirSync(new URL("../locales/", import.meta.url)).sort(), LANGS.map((l) => `${l}.json`).sort())
})
