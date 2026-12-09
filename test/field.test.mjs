// Field (0.4.0, layouts and reach in 0.5.0), the default form: time, intensity and pigment, nothing invented.
import { test } from "node:test"
import assert from "node:assert/strict"
import { ALGORITHM, DEFAULT_SETTINGS, compose } from "../app/engine/compose.js"
import { chooseGround, readListening } from "../app/engine/field.js"
import { posterSvg } from "../app/engine/render.js"
import { fieldBlueprint } from "../app/engine/blueprint.js"
import { DEMO_RECIPE } from "../app/demo-data.js"
import { DEMO_GALLERY, demoRecipe } from "../app/demo-gallery.js"

const recipe = (albums, extra = {}) => ({ seed: 7, data: { year: 2026, month: 11, albums }, settings: { ...DEFAULT_SETTINGS }, ...extra })
const A = (title, o = {}) => ({ title, artist: "X (demo)", palette: [{ hex: "#C8553D", weight: 1 }], ...o })
const codes = (c) => c.stats.notices.map((n) => n.code)

test("Field is the default form and version 0.5.0", () => {
  assert.equal(ALGORITHM, "0.5.0")
  assert.equal(DEFAULT_SETTINGS.family, "field")
  assert.equal(compose(structuredClone(DEMO_RECIPE)).kind, "field")
})

test("same data, seed and version: the same poster, line for line", () => {
  const a = compose(structuredClone(DEMO_RECIPE)), b = compose(structuredClone(DEMO_RECIPE))
  assert.equal(a.field.lines.length, b.field.lines.length)
  assert.deepEqual(Array.from(a.field.lines[123].pts), Array.from(b.field.lines[123].pts))
  assert.equal(a.field.ground, b.field.ground)
  const c = compose({ ...structuredClone(DEMO_RECIPE), seed: 8 })
  assert.notDeepEqual(Array.from(a.field.lines[123].pts), Array.from(c.field.lines[123].pts))
  // the seed never changes what the data measured
  assert.equal(c.field.turbulence.T, a.field.turbulence.T)
  assert.equal(c.field.ground, a.field.ground)
})

test("no counts: equal weights, and it is said", () => {
  const c = compose(recipe([A("a", { days: [1] }), A("b", { days: [2] })]))
  assert.ok(codes(c).includes("noCounts"))
  const L = c.field.listening
  assert.equal(L.albums[0].weight, L.albums[1].weight)
})

test("no dates: one column per album, no day invented", () => {
  const c = compose(recipe([A("a", { minutes: 100 }), A("b", { minutes: 10 }), A("c", { minutes: 1 })]))
  assert.equal(c.field.grid.mode, "albums")
  assert.equal(c.field.grid.cols, 3)
  assert.ok(c.field.events.every((e) => e.day === null))
  assert.ok(codes(c).includes("noDates"))
})

test("some albums undated: they go to their own column", () => {
  const c = compose(recipe([A("a", { minutes: 100, days: [3, 4] }), A("b", { minutes: 50 })]))
  assert.equal(c.field.grid.cols, 31)
  assert.ok(codes(c).includes("undated"))
  assert.ok(c.field.events.some((e) => e.col === 30 && e.day === null))
})

test("log normalisation: an album played 100× more does not erase the others", () => {
  const L = readListening(recipe([A("big", { minutes: 6000 }), A("small", { minutes: 60 })]))
  assert.equal(L.albums[0].weight, 1)
  assert.ok(L.albums[1].weight > 0.5, `small weight ${L.albums[1].weight}`)
})

test("more listening gives more lines; lines start where their events are", () => {
  const c = compose(recipe([A("big", { minutes: 600, days: [5] }), A("small", { minutes: 20, days: [20] })]))
  const per = (r) => c.field.lines.filter((l) => l.album === r).length
  assert.ok(per(0) > per(1) * 1.5)
  const ev = c.field.events.find((e) => e.album === 0)
  const near = c.field.lines.filter((l) => l.album === 0).some((l) => { for (let i = 0; i < l.pts.length; i += 2) if (Math.hypot(l.pts[i] - ev.x, l.pts[i + 1] - ev.y) < 7) return true; return false })
  assert.ok(near)
})

test("turbulence comes from the data: switches and uneven weeks raise it", () => {
  const calm = compose(recipe([A("a", { minutes: 300, days: Array.from({ length: 30 }, (_, i) => i + 1) })])).field.turbulence
  const busy = compose(recipe([A("a", { minutes: 300, days: [1, 3, 5, 7] }), A("b", { minutes: 300, days: [2, 4, 6, 8] })])).field.turbulence
  assert.ok(calm.measured < 0.15, `calm ${calm.measured}`)
  assert.equal(busy.switching, 1)
  assert.ok(busy.measured > calm.measured + 0.3)
})

test("favourites become attractors on the album's busiest day", () => {
  const c = compose(recipe([A("a", { minutes: 300, days: [2, 9], dayMinutes: { 2: 50, 9: 250 }, favorites: [{ title: "x", plays: 9 }] })]))
  const f = c.field.attractors.find((a) => a.kind === "favourite")
  assert.equal(f.day, 9)
})

test("the ground follows the pigments: light for dark covers, dark for light ones", () => {
  const dark = chooseGround([{ hex: "#10002B", weight: 1 }, { hex: "#22223B", weight: 1 }])
  const light = chooseGround([{ hex: "#F4EDE4", weight: 1 }, { hex: "#D7A6C8", weight: 1 }])
  assert.ok(dark.contrast >= 0.3 && ["tone", "lightNeutral", "complement"].includes(dark.kind))
  assert.ok(light.contrast >= 0.3)
  const L = (hex) => parseInt(hex.slice(1, 3), 16)
  assert.ok(L(dark.hex) > 180 && L(light.hex) < 80)
})

test("the twelve-plus demonstrations are all different", () => {
  assert.ok(DEMO_GALLERY.length >= 12)
  const sig = new Set(DEMO_GALLERY.map((d) => { const r = demoRecipe(d); r.settings = { ...DEFAULT_SETTINGS, ...r.settings }; const c = compose(r); return c.kind === "field" ? `${c.field.ground}/${c.field.events.length}/${c.field.lines.length}` : c.kind === "waves" ? `waves/${c.waves.ground}/${c.waves.count}` : `${d.family}/${c.palette?.map?.((p) => p.hex ?? p).join(",")}` }))
  assert.equal(sig.size, DEMO_GALLERY.length)
  // real records: every album names its artist, its release year and its track count
  for (const d of DEMO_GALLERY) for (const a of d.data.albums) {
    assert.ok(a.artist.trim() && !/demo/i.test(a.artist), a.title)
    assert.ok(Number.isInteger(a.released) && a.released >= 1950 && a.released <= 2026, a.title)
    assert.ok(Number.isInteger(a.tracks) && a.tracks > 0, a.title)
  }
})

test("the blueprint is vectors only and names its nine parts", () => {
  const c = compose(structuredClone(DEMO_RECIPE))
  const { svg, items } = fieldBlueprint(c, { t: (k) => k, monthName: "November" })
  assert.doesNotMatch(svg, /<image|<img|data:image|<foreignObject|url\(/i)
  assert.deepEqual(items.map((i) => i.key), ["period", "layers", "events", "repeated", "pigments", "attractors", "flow", "turbulence", "final"])
  assert.equal((svg.match(/class="bp-leader"/g) ?? []).length, 9)
})

test("the vector export draws every line", () => {
  const c = compose(structuredClone(DEMO_RECIPE))
  const svg = posterSvg(c, { display: "serif", text: "sans" })
  assert.equal((svg.match(/<path /g) ?? []).length, c.field.lines.length)
})

// ── 0.5.0: layouts, reach, lines free to the edges ─────────────────────────
import { LAYOUTS, PLOT, layoutOf, layoutPoint } from "../app/engine/field.js"
import { STREAMS } from "../app/engine/compose.js"

const withSettings = (s) => {
  const r = demoRecipe(DEMO_GALLERY[0])
  r.settings = { ...DEFAULT_SETTINGS, ...s }
  return compose(r)
}

test("every layout keeps the events and moves only where they sit", () => {
  const drift = withSettings({ layout: "drift" })
  for (const k of LAYOUTS) {
    const c = withSettings({ layout: k })
    assert.equal(c.field.layout.kind, k)
    assert.equal(c.field.events.length, drift.field.events.length)
    assert.deepEqual(c.field.events.map((e) => e.w), drift.field.events.map((e) => e.w))
    assert.ok(c.field.events.every((e) => e.x > 0 && e.x < 297 && e.y > 0 && e.y < 420), k)
  }
  // drift is the identity: the original placement
  const lay = layoutOf("drift", { w: 297, h: 420 })
  assert.deepEqual(layoutPoint(lay, PLOT.x0, PLOT.y1), [PLOT.x0, PLOT.y1])
})

test("lines are no longer stopped by the grid: reach carries some of them to the sheet's edge", () => {
  const touches = (c) => c.field.lines.filter((l) => { for (let i = 0; i < l.pts.length; i += 2) if (l.pts[i] < 1 || l.pts[i] > 296 || l.pts[i + 1] < 1 || l.pts[i + 1] > 419) return true; return false }).length
  const none = withSettings({ reach: 0 }), far = withSettings({ reach: 1 })
  assert.ok(touches(far) > touches(none))
  assert.ok(touches(far) > 0)
  // reach draws from its own stream: the ordinary strokes start where they did
  const src = (l) => [l.pts[l.src * 2], l.pts[l.src * 2 + 1]]
  assert.deepEqual(src(none.field.lines[0]), src(far.field.lines[0]))
})

test("the version moves to 0.5.0 without reseeding: streams keep the 0.4.0 key", () => {
  assert.equal(STREAMS, "0.4.0")
})
