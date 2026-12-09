import assert from "node:assert/strict"
import { test } from "node:test"
import { compose } from "../app/engine/compose.js"
import { coverMetrics } from "../app/engine/waves.js"
import { posterSvg } from "../app/engine/render.js"
import { DEMO_RECIPE as DEMO } from "../app/demo-data.js"
// Waves is now an alternative form; the default is Field (test/field.test.mjs)
const DEMO_RECIPE = { ...DEMO, settings: { family: "waves" } }

const clone = (o) => structuredClone(o)
const shape = (c) => c.waves.rings.map((r) => r.colour + Array.from(r.pts, (v) => v.toFixed(4)).join(",")).join("|")
const radius = (r, c) => {
  let s = 0
  for (let k = 0; k < r.pts.length; k += 2) s += Math.hypot(r.pts[k] - c[0], r.pts[k + 1] - c[1])
  return s / (r.pts.length / 2)
}

test("Waves is deterministic", () => {
  const a = compose(clone(DEMO_RECIPE))
  assert.equal(a.kind, "waves")
  assert.equal(shape(a), shape(compose(clone(DEMO_RECIPE))))
  assert.notEqual(shape(a), shape(compose({ ...clone(DEMO_RECIPE), seed: 9 })), "another seed is a variation")
})

test("total listening sets how many loops the ribbon has", () => {
  const base = compose(clone(DEMO_RECIPE))
  const more = clone(DEMO_RECIPE)
  for (const a of more.data.albums) a.minutes *= 4
  assert.ok(compose(more).waves.count > base.waves.count)
})

test("the ring index is time: inner loops are the start of the month", () => {
  const c = compose(clone(DEMO_RECIPE))
  const { rings } = c.waves
  assert.equal(rings[0].day, 1)
  assert.equal(rings.at(-1).day, c.month.daysInMonth)
  const centre = c.waves.blueprint.centre
  assert.ok(radius(rings[0], centre) < radius(rings.at(-1), centre))
})

test("the ground is the dominant colour of the most listened album's cover", () => {
  const r = clone(DEMO_RECIPE)
  r.data.albums[1].minutes = 5000 // AM becomes the most listened
  const c = compose(r)
  const dom = r.data.albums[1].palette[0].hex
  // saturated a little, never another hue: the same OKLab hue angle
  const hue = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255] }
  const [r0, g0, b0] = hue(dom), [r1, g1, b1] = hue(c.waves.ground)
  assert.ok(Math.sign(r0 - b0) === Math.sign(r1 - b1) && Math.sign(r0 - g0) === Math.sign(r1 - g1))
})

test("each album colours the loops of the days it was heard", () => {
  // three albums in three separate blocks of the month, equally loved
  const r = clone(DEMO_RECIPE)
  r.data.albums.forEach((a, i) => { a.minutes = 300; a.days = Array.from({ length: 10 }, (_, d) => 1 + i * 10 + d) })
  const c = compose(r)
  const albumsSeen = new Set(c.waves.rings.map((r) => r.album))
  assert.equal(albumsSeen.size, c.month.albums.length)
})

test("energy deepens the lobes", () => {
  const calm = clone(DEMO_RECIPE), wild = clone(DEMO_RECIPE)
  for (const a of calm.data.albums) a.character.energy = 0.05
  for (const a of wild.data.albums) a.character.energy = 0.95
  const spread = (c) => {
    const r = c.waves.rings[Math.floor(c.waves.rings.length / 2)], ctr = c.waves.blueprint.centre
    const d = []
    for (let k = 0; k < r.pts.length; k += 2) d.push(Math.hypot(r.pts[k] - ctr[0], r.pts[k + 1] - ctr[1]))
    const m = d.reduce((s, v) => s + v, 0) / d.length
    return Math.sqrt(d.reduce((s, v) => s + (v - m) ** 2, 0) / d.length) / m
  }
  assert.ok(spread(compose(wild)) > spread(compose(calm)))
})

test("cover metrics: dominant, secondaries, saturation, luminance, contrast", () => {
  const grey = coverMetrics([{ hex: "#808080", weight: 0.6 }, { hex: "#8A8A8A", weight: 0.4 }])
  const vivid = coverMetrics([{ hex: "#FF2D55", weight: 0.6 }, { hex: "#0088FF", weight: 0.4 }])
  assert.equal(vivid.dominant, "#FF2D55")
  assert.deepEqual(vivid.secondaries, ["#0088FF"])
  assert.ok(vivid.saturation > grey.saturation)
  assert.ok(vivid.contrast > grey.contrast)
  assert.ok(coverMetrics([{ hex: "#F5F5F5" }]).luminance > coverMetrics([{ hex: "#101010" }]).luminance)
})

test("the vector export draws every loop", () => {
  const c = compose(clone(DEMO_RECIPE))
  const svg = posterSvg(c, { textFamily: "Instrument Sans", displayFamily: "Instrument Serif" })
  assert.equal((svg.match(/stroke-opacity="0.92"/g) || []).length, c.waves.count)
  assert.ok(svg.includes(c.waves.ground))
})
