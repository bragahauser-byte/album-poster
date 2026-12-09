// From a month of listening to a sequence of gestures on water.
//
// The blueprint, after GenCup (Zeh Fernandes), with music in place of a match:
//
//   EACH CELL IS A DAY          the sheet is the month's calendar; each
//                               listening session drops ink in its day's cell
//   ALBUM LINES                 each album drags the water from its own side
//                               of the sheet (the first from the left, the
//                               second from the right, then top, bottom…);
//                               agitated albums comb hard and often, calm ones
//                               barely; joyful lines rise, melancholic ones sink
//   GOAL · GRAVITY FIELD        a favourite track is a goal: a saturated core
//                               and a field that turns the water around it
//   WAVES                       every week the music vibrates the surface;
//                               long songs make long waves
//   SEAM OR MERGE               two albums heard in the same week either cut
//                               a seam between them (covers that contrast) or
//                               melt into each other (covers that agree)
//   BRUSH DENSITY = DRAMA       the more you listened that week, the stronger
//                               every gesture of that week
//
// The colours come from the covers; the form comes from the music (its genre,
// energy, mood and song length: see character.js) and from when and how much
// it was heard. Every other number comes from a stream seeded by
// (seed, what it is about). See docs/GENERATION_SYSTEM.md.
import { Surface } from "./marble.js"
import { hash, stream } from "./rng.js"
import { describe, hexToRgb, oklabToRgb, rgbToHex, rgbToOklab, saturate } from "./palette.js"
import { composeWaves } from "./waves.js"
import { composeField } from "./field.js"

export const ALGORITHM = "0.5.0"
/** The key of the seeded random streams. It stays at 0.4.0 while a version
 *  only adds options (0.5.0: layouts, reach, span, anchor, lines free to the
 *  edges), so a seed keeps its shapes from one version to the next. */
export const STREAMS = "0.4.0"

/** Sheet in millimetres. Geometry is always computed on A3; larger A-series
 *  sizes have the same proportion and are scaled at export. */
export const SHEET = { w: 297, h: 420 }

/** How much of each gesture the water gets. "auto" lets each album's music
 *  choose (comb for agitated, rings for rhythmic, breath for calm music). */
export const FAMILIES = {
  field: { label: "Field" },
  waves: { label: "Waves / Contours" },
  auto: { label: "Marbling · from the music" },
  flow: { label: "Flow / Ribbon", tine: 1, wave: 0.5, vortex: 0.15, rings: 1.2, clear: 0.35, bleed: 0.45, spread: 0.7 },
  rings: { label: "Interference / Rings", tine: 0.05, wave: 1, vortex: 0, rings: 1.8, clear: 0.9, bleed: 0.3, spread: 1 },
  cloud: { label: "Cloud / Diffusion", tine: 0.3, wave: 0.35, vortex: 1, rings: 0.9, clear: 0.15, bleed: 1, spread: 1.2 },
}
const GESTURE_FAMILY = { comb: "flow", rings: "rings", breath: "cloud" }

export const PATHS = {
  calendar: "Calendar",
  descend: "Descend",
  diagonal: "Diagonal",
  spiral: "Spiral",
}

export const DEFAULT_SETTINGS = {
  family: "field",
  flow: 0.6, // comb strokes (album lines)
  vibration: 0.5, // waves from the music
  turbulence: 0.35, // breaths
  density: 0.6, // how much of the sheet the ink covers
  chroma: 1, // saturation of the extracted palettes
  bleed: 0.5, // pigment softening into the paper
  grain: 0.55, // sprayed granulation
  porosity: 0.4, // pigment not taken by the paper fibres
  paper: "warm",
  path: "calendar",
  border: 0, // mm of bare paper around the ink
  layout: "drift", // Field: where the grid of time × layers lies (field.js LAYOUTS)
  reach: 0.4, // Field: share of strokes carried on past the grid, to the edges
  span: 1, // Waves: size of the ribbon (above 1 it runs off the sheet)
  anchor: [0.5, 0.44], // Waves: centre of the ribbon, as fractions of the sheet
  text: true,
}

/** where each album's lines come from, in order of preference */
export const SIDES = [
  { name: "left", dir: [1, 0] },
  { name: "right", dir: [-1, 0] },
  { name: "top", dir: [0, 1] },
  { name: "bottom", dir: [0, -1] },
  { name: "top left", dir: [Math.SQRT1_2, Math.SQRT1_2] },
  { name: "bottom right", dir: [-Math.SQRT1_2, -Math.SQRT1_2] },
  { name: "top right", dir: [-Math.SQRT1_2, Math.SQRT1_2] },
  { name: "bottom left", dir: [Math.SQRT1_2, -Math.SQRT1_2] },
]

const positive = (v) => (Number.isFinite(+v) && +v > 0 ? +v : null)
const unit = (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : Math.min(1, Math.max(0, +v)))
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

/** A palette for an album without cover: hue from its name, moderate chroma.
 *  Deliberately not derived from genre or mood. */
function fallbackPalette(key) {
  const h0 = ((hash(key) % 360) * Math.PI) / 180
  return [0, 2.2, 4.1].map((dh, i) => {
    const h = h0 + dh
    const L = [0.62, 0.78, 0.48][i], C = [0.11, 0.07, 0.09][i]
    return { hex: rgbToHex(oklabToRgb([L, C * Math.cos(h), C * Math.sin(h)])), weight: [0.5, 0.3, 0.2][i] }
  })
}

/** Missing optional data gets a neutral, documented value, and is reported. */
export function normalize(recipe) {
  const { year, month } = recipe.data
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const firstWeekday = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7 // monday = 0
  const estimated = []
  const albums = recipe.data.albums
    // a layer needs a title; albums and songs also an artist, a genre does not
    .filter((a) => a.title?.trim() && (a.kind === "genre" || a.artist?.trim()))
    .map((a, rank) => {
      const key = a.id || `${a.title}␟${a.artist ?? ""}`
      const kind = a.kind === "song" || a.kind === "genre" ? a.kind : "album"
      // a song is one track; a genre has none to count
      const tracks = kind === "song" ? 1 : kind === "genre" ? 0 : positive(a.tracks) ?? (estimated.push(`${a.title}: faixas`), 10)
      const ch = a.character ?? {}
      const length = positive(a.length) ?? positive(ch.length) ?? (positive(a.albumMinutes) && tracks ? (a.albumMinutes * 60) / tracks : 240)
      // heard once, start to end, unless the person says more
      const plays = positive(a.plays) ?? (kind === "genre" ? Math.max(1, (a.days || []).length) : (estimated.push(`${a.title}: reproduções`), tracks))
      const minutes = positive(a.minutes) ?? (estimated.push(`${a.title}: minutos`), Math.round((plays * length) / 60))
      const favorites = (a.favorites || [])
        .filter((f) => f.title?.trim())
        .map((f) => ({ title: f.title.trim(), plays: positive(f.plays) ?? 1 }))
      const days = [...new Set((a.days || []).map(Number).filter((d) => d >= 1 && d <= daysInMonth))].sort((x, y) => x - y)
      const palette = a.palette?.length ? a.palette : (estimated.push(`${a.title}: paleta`), fallbackPalette(key))
      // the music: hand-set values win over the reading of the catalogue
      const energy = unit(a.energy) ?? unit(ch.energy) ?? 0.5
      const valence = unit(a.valence) ?? unit(ch.valence) ?? 0.5
      const gesture = ch.gesture ?? (energy > 0.62 ? "comb" : energy < 0.38 ? "breath" : "rings")
      return { key, rank, kind, title: a.title.trim(), artist: (a.artist ?? "").trim(), tracks, plays, minutes, favorites, days, palette, energy, valence, length, gesture, genre: ch.genre ?? null }
    })
  return { year, month, daysInMonth, firstWeekday, albums, estimated }
}

// lanes from the centre outward: the most loved album runs down the middle
function laneOf(rank, n) {
  if (n === 1) return 0
  const order = [0]
  for (let k = 1; order.length < n; k++) {
    order.push(-k)
    if (order.length < n) order.push(k)
  }
  const span = Math.ceil((n - 1) / 2) || 1
  return order[rank] / span
}

/** The month as a line across the sheet: u = time (0 = day 1, 1 = last day). */
function pathAt(kind, u, lane, { w, h }, meander, phase) {
  if (kind === "spiral") {
    const a = phase + u * Math.PI * 2 * 1.35
    const r = w * (0.07 + 0.36 * u + 0.07 * lane)
    return [w / 2 + r * Math.cos(a), h * 0.47 + r * Math.sin(a) * 1.15]
  }
  if (kind === "diagonal") {
    const ax = w * 0.14, ay = h * 0.1, bx = w * 0.86, by = h * 0.9
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy)
    const nx = -dy / len, ny = dx / len
    const off = lane * w * 0.2 + Math.sin(u * Math.PI * meander + phase) * w * 0.06
    return [ax + dx * u + nx * off, ay + dy * u + ny * off]
  }
  return [w * (0.5 + 0.23 * lane + 0.1 * Math.sin(u * Math.PI * meander + phase)), h * (0.07 + 0.86 * u)]
}

/** The calendar on the sheet: seven columns, one row per week. */
export function calendarGrid(m, { w, h }) {
  const rows = Math.ceil((m.firstWeekday + m.daysInMonth) / 7)
  const x0 = w * 0.08, x1 = w * 0.92, y0 = h * 0.07, y1 = h * 0.84
  const cw = (x1 - x0) / 7, ch = (y1 - y0) / rows
  const cell = (day) => {
    const i = m.firstWeekday + day - 1
    return { col: i % 7, row: Math.floor(i / 7) }
  }
  const centre = (day) => {
    const { col, row } = cell(day)
    return [x0 + (col + 0.5) * cw, y0 + (row + 0.5) * ch]
  }
  return { x0, y0, x1, y1, cw, ch, cols: 7, rows, cell, centre }
}

const deltaE = (h1, h2) => {
  const a = rgbToOklab(hexToRgb(h1)), b = rgbToOklab(hexToRgb(h2))
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

/** Each day an album was heard is a session; days not given are chosen by a
 *  seeded stream, minutes are shared out, favourites assigned. */
export function buildSessions(m, seed) {
  const sessions = []
  for (const a of m.albums) {
    const r = stream(seed, "days", a.key)
    let days = a.days
    if (!days.length) {
      const k = clamp(Math.round(1 + Math.sqrt(a.plays) * 1.1), 1, Math.min(m.daysInMonth, 16))
      const pool = Array.from({ length: m.daysInMonth }, (_, i) => i + 1)
      days = []
      while (days.length < k) days.push(pool.splice(Math.floor(r.next() * pool.length), 1)[0])
      days.sort((x, y) => x - y)
    }
    const own = days.map((day, i) => ({ album: a, day, nth: i, minutes: a.minutes / days.length, fav: 0, favTitles: [] }))
    for (const f of a.favorites) {
      const s = own[Math.floor(r.next() * own.length)]
      s.fav += f.plays
      s.favTitles.push(f.title)
    }
    sessions.push(...own)
  }
  sessions.sort((x, y) => x.day - y.day || x.album.rank - y.album.rank)

  return sessions
}

function fieldComposition(recipe, settings, seed) {
  const f = composeField(recipe, settings, seed, STREAMS, SHEET)
  const L = f.listening
  const m = normalize(recipe)
  return {
    algorithm: ALGORITHM,
    kind: "field",
    seed,
    settings,
    sheet: SHEET,
    surface: new Surface(SHEET.w, SHEET.h, 1.6),
    field: f,
    log: [{ op: "field", lines: f.lines.length, events: f.events.length, attractors: f.attractors.length, turbulence: f.turbulence.T, ground: f.ground }],
    month: m,
    blueprint: { grid: null, albums: [], drops: [], goals: [], seams: [], waves: [], field: f },
    look: { bleed: 0, text: f.textOnGround },
    stats: {
      albums: L.albums.length,
      tracks: m.albums.reduce((t, a) => t + (a.tracks || 0), 0),
      favorites: L.albums.reduce((t, a) => t + a.favorites.length, 0),
      minutes: L.unit === "minutes" ? L.albums.reduce((t, a) => t + a.volume, 0) : null,
      unit: L.unit,
      events: f.events.length,
      turbulence: f.turbulence.T,
      estimated: [],
      notices: L.notices,
    },
    palette: f.palette,
  }
}

function wavesComposition(recipe, settings, seed, m, sessions) {
  const wv = composeWaves(m, sessions, settings, seed, STREAMS, SHEET)
  const totalMinutes = m.albums.reduce((s, a) => s + a.minutes, 0)
  return {
    algorithm: ALGORITHM,
    kind: "waves",
    seed,
    settings,
    sheet: SHEET,
    surface: new Surface(SHEET.w, SHEET.h, 1.6),
    waves: wv,
    log: [{ op: "waves", rings: wv.count, ground: wv.ground, lineMm: +wv.lineMm.toFixed(3) }],
    month: m,
    blueprint: { grid: null, albums: [], drops: [], goals: [], seams: [], waves: [], contours: wv.blueprint },
    look: { bleed: 0, text: wv.textOnGround },
    stats: {
      albums: m.albums.length,
      tracks: m.albums.reduce((t, a) => t + a.tracks, 0),
      favorites: m.albums.reduce((t, a) => t + a.favorites.length, 0),
      minutes: totalMinutes,
      sessions: sessions.length,
      rings: wv.count,
      estimated: m.estimated,
    },
    palette: wv.palette,
  }
}

/**
 * @param {{seed:number|string, data:{year:number, month:number, albums:object[]}, settings:object}} recipe
 */
export function compose(recipe) {
  const settings = { ...DEFAULT_SETTINGS, ...recipe.settings }
  if (!FAMILIES[settings.family]) settings.family = "field"
  if (!PATHS[settings.path]) settings.path = "calendar"
  const famOf = (a) => FAMILIES[settings.family === "auto" ? GESTURE_FAMILY[a.gesture] : settings.family]
  const seed = String(recipe.seed)
  if (settings.family === "field") return fieldComposition(recipe, settings, seed)
  const sheet = SHEET
  const W = sheet.w, H = sheet.h
  const m = normalize(recipe)
  const surface = new Surface(W, H, 1.6)
  const rng = stream(seed, "composition", STREAMS)
  const grid = calendarGrid(m, sheet)
  const n = m.albums.length

  const sessions = buildSessions(m, seed)
  if (settings.family === "waves") return wavesComposition(recipe, settings, seed, m, sessions)

  // ── scale: total listening sets how much of the sheet the ink takes ────────
  const totalMinutes = m.albums.reduce((s, a) => s + a.minutes, 0)
  const coverage = clamp((0.55 + 0.75 * (1 - Math.exp(-totalMinutes / 60 / 25))) * (0.5 + 0.9 * settings.density), 0.25, 1.7)
  const r0 = (s) => Math.sqrt(s.minutes + s.fav * 4)
  const area = sessions.reduce((sum, s) => sum + Math.PI * r0(s) ** 2, 0) || 1
  const k = Math.sqrt((coverage * W * H) / area)

  const activeWeeks = new Set(sessions.map((s) => Math.ceil(s.day / 7))).size
  const meander = 0.6 + activeWeeks * 0.35
  const phase = rng.next() * Math.PI * 2

  // colours: from the cover; the mood only decides which of them lead
  // (melancholic music leads with its darkest pigment, joyful music with its
  // lightest and most vivid)
  const inksCache = new Map()
  const inks = (a) => {
    if (inksCache.has(a)) return inksCache.get(a)
    const cols = a.palette.slice(0, 4).map((c, i) => {
      const hex = saturate(c.hex, settings.chroma)
      const d = describe(hex)
      const lead = (a.valence - 0.5) * 2 * (d.L - 0.6 + d.C) + (c.weight ?? 0.25) * 1.2 - i * 0.01
      return { hex, lead }
    })
    const out = cols.sort((x, y) => y.lead - x.lead).map((c) => c.hex)
    inksCache.set(a, out)
    return out
  }
  const mostChromatic = (a) => inks(a).slice().sort((x, y) => describe(y).C - describe(x).C)[0]

  const log = []
  const blueprint = {
    grid: settings.path === "calendar" ? { x0: grid.x0, y0: grid.y0, cw: grid.cw, ch: grid.ch, cols: 7, rows: grid.rows } : null,
    albums: m.albums.map((a) => ({ rank: a.rank, title: a.title, side: SIDES[a.rank % SIDES.length].name, colour: null, lines: [] })),
    drops: [],
    goals: [],
    seams: [],
    waves: [],
  }

  // ── week gestures: waves, album lines, breaths, seams ──────────────────────
  const weeks = Math.ceil(m.daysInMonth / 7)
  const weekOf = (day) => Math.ceil(day / 7)
  const weekMinutes = Array.from({ length: weeks }, (_, w) =>
    sessions.filter((s) => weekOf(s.day) === w + 1).reduce((t, s) => t + s.minutes, 0),
  )
  const maxWeek = Math.max(...weekMinutes, 1)

  function weekGestures(w) {
    const intensity = weekMinutes[w] / maxWeek // brush density: the week's drama
    if (intensity === 0) return
    const inWeek = sessions.filter((s) => weekOf(s.day) === w + 1)
    const active = [...new Set(inWeek.map((s) => s.album))]
    const r = stream(seed, "week", w)
    const mean = (a) => {
      const own = inWeek.filter((s) => s.album === a)
      return [own.reduce((t, s) => t + s.at[0], 0) / own.length, own.reduce((t, s) => t + s.at[1], 0) / own.length]
    }

    // waves: one plane wave per album; long songs make long waves
    for (const a of active) {
      const fam = famOf(a)
      const amp = (settings.vibration * fam.wave * W * 0.028 * intensity * (0.5 + 0.8 * a.energy)) / Math.sqrt(active.length)
      if (amp <= 0.01) continue
      const angle = ((hash(a.key) % 360) * Math.PI) / 180 + w * 0.35
      const wavelength = W * (0.05 + 0.2 * clamp((a.length - 120) / 420, 0, 1)) * (1.15 - 0.3 * a.energy)
      surface.wave(Math.cos(angle), Math.sin(angle), wavelength, amp, r.next() * Math.PI * 2)
      log.push({ op: "wave", week: w + 1, album: a.title, wavelength: +wavelength.toFixed(2), amplitude: +amp.toFixed(2) })
      blueprint.waves.push({ week: w + 1, album: a.rank, wavelength })
    }

    // album lines: each album combs from its own side, where it was heard
    for (const a of active) {
      const fam = famOf(a)
      const strokes = Math.round(fam.tine * settings.flow * (1.5 + 7 * a.energy) * (0.6 + 0.6 * intensity))
      if (strokes <= 0) continue
      const side = SIDES[a.rank % SIDES.length].dir
      // joyful lines rise, melancholic ones sink (a turn of up to ±24°)
      const tilt = (a.valence - 0.5) * 0.85 * (side[0] >= 0 ? -1 : 1)
      const mx = side[0] * Math.cos(tilt) - side[1] * Math.sin(tilt), my = side[0] * Math.sin(tilt) + side[1] * Math.cos(tilt)
      const [cx, cy] = mean(a)
      // agitated music bundles its lines tight; calm music spreads them out
      const band = W * (0.08 + 0.3 * (1 - a.energy))
      const z = settings.flow * fam.tine * W * 0.22 * (0.35 + intensity) * (0.4 + 0.9 * a.energy)
      const lambda = W * (0.025 + 0.05 * (1 - a.energy))
      const lines = []
      for (let s = 0; s < strokes; s++) {
        const off = ((s + 0.5) / strokes - 0.5) * band + r.gauss() * W * 0.012
        const bx = cx - my * off, by = cy + mx * off
        const shift = (s % 4 === 3 ? -0.3 : 1) * z
        surface.tine(bx, by, mx, my, shift, lambda)
        lines.push([bx, by])
        log.push({ op: "comb", week: w + 1, album: a.title, shift: +shift.toFixed(2) })
      }
      blueprint.albums[a.rank].lines.push({ week: w + 1, dir: [mx, my], through: lines })
    }

    // breaths: calm music turns the water around its longest sessions
    for (const a of active) {
      const fam = famOf(a)
      const breaths = settings.turbulence * fam.vortex * (0.4 + 1.2 * (1 - a.energy))
      if (breaths <= 0.01) continue
      for (const s of inWeek.filter((x) => x.album === a).sort((x, y) => y.minutes - x.minutes).slice(0, 2)) {
        const angle = breaths * 1.7 * (0.4 + intensity) * (r.next() < 0.5 ? 1 : -1)
        surface.vortex(s.at[0], s.at[1], angle, W * (0.08 + 0.12 * intensity))
        log.push({ op: "breath", week: w + 1, album: a.title, angle: +angle.toFixed(2) })
      }
    }

    // two albums in the same week: covers that contrast cut a seam between
    // them; covers that agree melt into each other
    for (let i = 0; i + 1 < active.length; i++) {
      const a = active[i], b = active[i + 1]
      const dE = deltaE(inks(a)[0], inks(b)[0])
      const [ax, ay] = mean(a), [bx, by] = mean(b)
      const mx = (ax + bx) / 2, my = (ay + by) / 2
      const d = Math.hypot(bx - ax, by - ay) || 1
      if (dE > 0.22) {
        // a seam: a stroke along the line between them, across their meeting
        const z = settings.flow * W * 0.1 * clamp(dE, 0, 0.6) * (0.5 + intensity)
        surface.tine(mx, my, -(by - ay) / d, (bx - ax) / d, z, W * 0.02)
        log.push({ op: "seam", week: w + 1, between: [a.title, b.title], contrast: +dE.toFixed(3) })
        blueprint.seams.push({ x: mx, y: my, kind: "seam", dir: [-(by - ay) / d, (bx - ax) / d] })
      } else {
        const angle = (0.6 + intensity) * (0.25 - dE) * 4 * (r.next() < 0.5 ? 1 : -1)
        surface.vortex(mx, my, angle, Math.max(W * 0.05, d * 0.6))
        log.push({ op: "merge", week: w + 1, between: [a.title, b.title], contrast: +dE.toFixed(3) })
        blueprint.seams.push({ x: mx, y: my, kind: "merge", r: Math.max(W * 0.05, d * 0.6) })
      }
    }
  }

  // ── the month, day by day ──────────────────────────────────────────────────
  let week = 0
  for (const s of sessions) {
    while (weekOf(s.day) - 1 > week) weekGestures(week++)
    const a = s.album
    const fam = famOf(a)
    const r = stream(seed, "drop", a.key, s.day)
    let x, y
    if (settings.path === "calendar") {
      // in the day's cell; albums share it side by side
      ;[x, y] = grid.centre(s.day)
      const lane = laneOf(a.rank, n)
      x += lane * grid.cw * 0.28 + r.gauss() * grid.cw * 0.16 * fam.spread
      y += r.gauss() * grid.ch * 0.16 * fam.spread
    } else {
      const u = (s.day - 0.5) / m.daysInMonth
      ;[x, y] = pathAt(settings.path, u, laneOf(a.rank, n), sheet, meander, phase)
      x += r.gauss() * W * 0.045 * fam.spread
      y += r.gauss() * W * 0.045 * fam.spread
    }
    s.at = [x, y]
    const radius = k * r0(s)
    const repetition = a.plays / a.tracks
    const rings = clamp(1 + Math.round(fam.rings * (Math.log2(1 + repetition) + (s.fav > 0 ? 1 : 0))), 1, 7)
    const ri = radius / Math.sqrt(rings)
    const colours = inks(a)
    // melancholic music leaves more bare water between its rings
    const clearChance = clamp(fam.clear + (0.5 - a.valence) * 0.5, 0, 1)
    for (let j = 0; j < rings; j++) {
      const last = j === rings - 1
      const clear = !last && j % 2 === 1 && r.next() < clearChance
      // the leading pigment opens each session; the others follow, one per
      // ring, and later sessions start one further along the palette
      const colour = last && s.fav > 0 ? mostChromatic(a) : colours[(j + (j === 0 ? 0 : s.nth)) % colours.length]
      surface.drop(x, y, ri, { color: colour, clear, album: a.rank, strong: last && s.fav > 0 })
    }
    log.push({ op: "drop", day: s.day, album: a.title, minutes: Math.round(s.minutes), rings, favourite: s.fav })
    blueprint.drops.push({ x, y, r: radius, day: s.day, album: a.rank })
    // a goal: a favourite track pulls the water around it into a field
    if (s.fav > 0) {
      const pull = clamp(0.5 + Math.log2(1 + s.fav) * 0.35, 0.5, 2.2) * (r.next() < 0.5 ? 1 : -1)
      const field = Math.max(radius * 1.6, W * 0.05)
      surface.vortex(x, y, pull, field)
      log.push({ op: "gravity", day: s.day, album: a.title, tracks: s.favTitles, pull: +pull.toFixed(2) })
      blueprint.goals.push({ x, y, r: field, album: a.rank, tracks: s.favTitles })
    }
  }
  while (week < weeks) weekGestures(week++)
  for (const b of blueprint.albums) b.colour = m.albums[b.rank] ? inks(m.albums[b.rank])[0] : null

  // how softly the pigment bleeds: the families' bleed, weighted by listening
  const bleedFam = { flow: 0.45, rings: 0.3, cloud: 1 }
  const bleed = settings.family === "auto"
    ? m.albums.reduce((t, a) => t + bleedFam[GESTURE_FAMILY[a.gesture]] * a.minutes, 0) / (totalMinutes || 1) || 0.45
    : bleedFam[settings.family] ?? 0.45

  return {
    algorithm: ALGORITHM,
    seed,
    settings,
    sheet,
    surface,
    log,
    month: m,
    blueprint,
    look: { bleed },
    stats: {
      albums: n,
      tracks: m.albums.reduce((t, a) => t + a.tracks, 0),
      favorites: m.albums.reduce((t, a) => t + a.favorites.length, 0),
      minutes: totalMinutes,
      sessions: sessions.length,
      coverage: +coverage.toFixed(3),
      estimated: m.estimated,
    },
    palette: [...new Set(m.albums.flatMap(inks))],
  }
}
