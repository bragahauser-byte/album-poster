import assert from "node:assert/strict"
import { test } from "node:test"
import { compose } from "../app/engine/compose.js"
import { describeCharacter, readCharacter } from "../app/engine/character.js"
import { TYPE, blueprintSvg } from "../app/engine/render.js"
import { DEMO_RECIPE as DEMO } from "../app/demo-data.js"
// these tests are about the marbling engine; the default form is now Waves (test/waves.test.mjs)
const DEMO_RECIPE = { ...DEMO, settings: { family: "auto" } }

const clone = (o) => structuredClone(o)
const ops = (c, op) => c.log.filter((l) => l.op === op)

test("the reading follows the general consensus on a genre", () => {
  const grunge = readCharacter({ tags: [{ name: "grunge", count: 70 }, { name: "alternative rock", count: 31 }] })
  const ambient = readCharacter({ genres: ["Ambient"] })
  const disco = readCharacter({ genres: ["Disco"] })
  assert.ok(grunge.energy > 0.7 && grunge.valence < 0.35, JSON.stringify(grunge))
  assert.equal(grunge.gesture, "comb")
  assert.ok(ambient.energy < 0.2 && ambient.gesture === "breath")
  assert.ok(disco.valence > grunge.valence + 0.4)
  assert.equal(readCharacter({ genres: ["Alternativo"] }).genre, "alternative rock", "Deezer's localized names are understood")
})

test("mood tags, tempo and loudness move the reading", () => {
  const base = readCharacter({ genres: ["Pop"] })
  const sad = readCharacter({ genres: ["Pop"], tags: [{ name: "pop", count: 10 }, { name: "melancholic", count: 8 }] })
  const fast = readCharacter({ genres: ["Pop"], tempo: 170, loudness: -4 })
  const slow = readCharacter({ genres: ["Pop"], tempo: 70, loudness: -15 })
  assert.ok(sad.valence < base.valence - 0.15)
  assert.ok(fast.energy > slow.energy + 0.25)
  assert.deepEqual(describeCharacter({ energy: 0.9, valence: 0.2, length: 400 }), ["agitated", "dark", "long songs"])
  assert.deepEqual(readCharacter({}).sources, [], "nothing known, nothing claimed")
})

test("energy decides how hard an album combs the water", () => {
  const calm = clone(DEMO_RECIPE), agitated = clone(DEMO_RECIPE)
  calm.data.albums[1].energy = 0.1
  agitated.data.albums[1].energy = 1
  const strokes = (r) => ops(compose(r), "comb").filter((l) => l.album === "Ochre Season")
  const sum = (xs) => xs.reduce((t, l) => t + Math.abs(l.shift), 0)
  assert.ok(strokes(agitated).length > strokes(calm).length * 2)
  assert.ok(sum(strokes(agitated)) > sum(strokes(calm)) * 3)
})

test("valence turns an album's lines: joyful rises, melancholic sinks", () => {
  const dirs = (v) => {
    const r = clone(DEMO_RECIPE)
    r.data.albums[1].valence = v
    return compose(r).blueprint.albums[1].lines.map((l) => l.dir)
  }
  // album 2 comes from the right (moving left); rising means y < 0
  for (const [, y] of dirs(1)) assert.ok(y < -0.1)
  for (const [, y] of dirs(0)) assert.ok(y > 0.1)
})

test("each album has its own side; favourites are goals with a gravity field", () => {
  const c = compose(clone(DEMO_RECIPE))
  assert.deepEqual(c.blueprint.albums.map((a) => a.side), ["left", "right", "top"])
  assert.equal(ops(c, "gravity").length, DEMO_RECIPE.data.albums.reduce((t, a) => t + a.favorites.length, 0))
  assert.equal(c.blueprint.goals.length, ops(c, "gravity").length)
})

test("covers that contrast cut a seam, covers that agree merge", () => {
  const r = clone(DEMO_RECIPE)
  r.data.albums.forEach((a) => (a.days = [3, 4, 5]))
  const contrast = compose(r)
  const same = clone(r)
  same.data.albums.forEach((a) => (a.palette = [{ hex: "#B04A3A", weight: 1 }]))
  const agree = compose(same)
  assert.ok(ops(contrast, "seam").length > 0)
  assert.equal(ops(agree, "seam").length, 0)
  assert.ok(ops(agree, "merge").length > 0)
  assert.deepEqual(agree.palette.length, 1)
})

test("each cell is a day: drops land in their day's cell", () => {
  const c = compose(clone(DEMO_RECIPE))
  const g = c.blueprint.grid
  let inside = 0
  for (const d of c.blueprint.drops) {
    const i = c.month.firstWeekday + d.day - 1
    const cx = g.x0 + ((i % 7) + 0.5) * g.cw, cy = g.y0 + (Math.floor(i / 7) + 0.5) * g.ch
    if (Math.abs(d.x - cx) < g.cw && Math.abs(d.y - cy) < g.ch) inside++
  }
  assert.ok(inside / c.blueprint.drops.length > 0.9)
  assert.match(blueprintSvg(c, { labels: true }), /EACH CELL/)
  assert.doesNotMatch(blueprintSvg(c), /<text[^>]*bp-label/, "over the editor's poster the callouts stay off")
})

test("an album found by name: reading and palette shape the poster without listening data", () => {
  const r = { seed: 7, data: { year: 2026, month: 12, albums: [
    { id: "x", title: "Nevermind", artist: "Nirvana", tracks: 13, albumMinutes: 49, character: readCharacter({ tags: [{ name: "grunge", count: 70 }] }), palette: [{ hex: "#1F5FA8", weight: 0.7 }, { hex: "#E8E8E8", weight: 0.3 }] },
  ] }, settings: { family: "auto" } }
  const c = compose(r)
  assert.ok(c.surface.inks.length > 0)
  assert.equal(c.stats.minutes, 49, "heard once, start to end")
  assert.ok(!c.stats.estimated.some((e) => e.includes("paleta")))
})

test("the month and the year never touch", () => {
  // the month's descenders reach ~0.22 em below its baseline; the year's
  // capitals ~0.72 em above its own
  const gap = TYPE.monthToYear - 0.22 * TYPE.month - 0.72 * TYPE.year
  assert.ok(gap >= 4, `gap ${gap} mm`)
  assert.ok(TYPE.small >= 3.2, "the key is legible on A3")
})
