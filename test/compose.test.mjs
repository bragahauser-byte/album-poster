import assert from "node:assert/strict"
import { test } from "node:test"
import { compose, normalize } from "../app/engine/compose.js"
import { extractPalette, hexToRgb, oklabToRgb, rgbToHex, rgbToOklab } from "../app/engine/palette.js"
import { DEMO_RECIPE as DEMO } from "../app/demo-data.js"
// these tests are about the marbling engine; the default form is now Waves (test/waves.test.mjs)
const DEMO_RECIPE = { ...DEMO, settings: { family: "auto" } }

const clone = (o) => structuredClone(o)
const geometry = (r) => r.surface.inks.map((k) => k.color + (k.clear ? "c" : "") + k.pts.map((v) => v.toFixed(6)).join(",")).join("|")

test("same data, seed and version give the same geometry", () => {
  assert.equal(geometry(compose(clone(DEMO_RECIPE))), geometry(compose(clone(DEMO_RECIPE))))
})

test("another seed is a variation of the same month, not the same poster", () => {
  const a = compose(clone(DEMO_RECIPE))
  const b = compose({ ...clone(DEMO_RECIPE), seed: 2 })
  assert.notEqual(geometry(a), geometry(b))
  assert.deepEqual(a.stats, b.stats) // same music
  assert.deepEqual(a.palette, b.palette)
})

test("the data drive the composition", () => {
  const base = compose(clone(DEMO_RECIPE))
  const more = clone(DEMO_RECIPE)
  more.data.albums[0].minutes *= 3
  const moreListening = compose(more)
  assert.ok(moreListening.stats.coverage > base.stats.coverage, "more listening covers more of the sheet")
  const reordered = clone(DEMO_RECIPE)
  reordered.data.albums.reverse()
  assert.notEqual(geometry(compose(reordered)), geometry(base), "preference order moves albums")
  const days = clone(DEMO_RECIPE)
  days.data.albums[1].days = [1, 2, 3]
  assert.notEqual(geometry(compose(days)), geometry(base), "when it was heard changes where it lands")
  const repeated = clone(DEMO_RECIPE)
  repeated.data.albums[2].plays = 120
  const rings = (r) => r.log.filter((l) => l.op === "drop" && l.album === "Night Ferry Tapes").map((l) => l.rings)
  assert.ok(Math.max(...rings(compose(repeated))) > Math.max(...rings(base)), "repetition adds rings")
})

test("each album paints with its own palette", () => {
  const r = compose(clone(DEMO_RECIPE))
  const used = new Set(r.surface.inks.filter((k) => !k.clear).map((k) => k.color))
  for (const a of DEMO_RECIPE.data.albums) assert.ok(a.palette.some((c) => used.has(c.hex)), a.title)
})

test("three families are behaviours of one engine", () => {
  const ops = (family) => {
    const r = compose({ ...clone(DEMO_RECIPE), settings: { family } })
    const count = (o) => r.log.filter((l) => l.op === o).length
    const turn = r.log.filter((l) => l.op === "breath").reduce((t, l) => t + Math.abs(l.angle), 0)
    return { drop: count("drop"), comb: count("comb"), breath: count("breath"), turn }
  }
  const flow = ops("flow"), rings = ops("rings"), cloud = ops("cloud")
  assert.equal(flow.drop, rings.drop) // same sessions in every family
  assert.ok(flow.comb > rings.comb)
  assert.ok(cloud.turn > 4 * flow.turn, "cloud breathes much harder")
  assert.equal(rings.breath, 0)
})

test("missing optional data is estimated, reported, and still makes a poster", () => {
  const r = compose({ seed: 1, data: { year: 2026, month: 2, albums: [{ title: "Only One", artist: "Someone" }] }, settings: { family: "auto" } })
  assert.ok(r.surface.inks.length > 0)
  assert.deepEqual(r.stats.estimated, ["Only One: faixas", "Only One: reproduções", "Only One: minutos", "Only One: paleta"])
  assert.equal(normalize({ data: { year: 2026, month: 2, albums: [] } }).daysInMonth, 28)
})

test("OKLab round trip and deterministic palette extraction", () => {
  for (const hex of ["#1F4E79", "#E9B44C", "#000000", "#FFFFFF"]) assert.equal(rgbToHex(oklabToRgb(rgbToOklab(hexToRgb(hex)))), hex)
  const px = new Uint8ClampedArray(64 * 64 * 4)
  for (let i = 0; i < 64 * 64; i++) {
    const c = i < 64 * 40 ? [200, 60, 40] : [30, 70, 120]
    px.set([...c, 255], i * 4)
  }
  const p1 = extractPalette(px, 4), p2 = extractPalette(px, 4)
  assert.deepEqual(p1, p2)
  assert.equal(p1[0].hex, "#C83C28")
  assert.ok(Math.abs(p1[0].weight - 40 / 64) < 0.01)
})
