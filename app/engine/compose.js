// From a month of listening to a sequence of gestures on water.
//
// The month is read in order, day by day, the way the ink would have been laid
// down: each listening session drops ink (rings of the album's colours,
// alternating with clear surfactant as in suminagashi), and at the end of each
// week the music "vibrates" the surface: plane waves whose wavelength comes
// from the albums heard that week interfere, comb strokes drag the water along
// the month's path, breaths turn it. Later ink pushes earlier ink outward, so
// the order of the month stays written in the rings.
//
// Every number below comes from the data or from a stream seeded by
// (seed, what it is about). See docs/GENERATION_SYSTEM.md for the mapping.
import { Surface } from "./marble.js"
import { hash, stream } from "./rng.js"
import { describe, oklabToRgb, rgbToHex, saturate } from "./palette.js"

export const ALGORITHM = "0.1.0"

/** Sheet in millimetres. Geometry is always computed on A3; larger A-series
 *  sizes have the same proportion and are scaled at export. */
export const SHEET = { w: 297, h: 420 }

/** Three behaviours of one engine: how much of each gesture the water gets. */
export const FAMILIES = {
  flow: { label: "Flow / Ribbon", tine: 1, wave: 0.5, vortex: 0.15, rings: 1.2, clear: 0.35, bleed: 0.45, spread: 0.7 },
  rings: { label: "Interference / Rings", tine: 0.05, wave: 1, vortex: 0, rings: 1.8, clear: 0.9, bleed: 0.3, spread: 1 },
  cloud: { label: "Cloud / Diffusion", tine: 0.3, wave: 0.35, vortex: 1, rings: 0.9, clear: 0.15, bleed: 1, spread: 1.2 },
}

export const PATHS = {
  descend: "Descend",
  diagonal: "Diagonal",
  spiral: "Spiral",
}

export const DEFAULT_SETTINGS = {
  family: "flow",
  flow: 0.6, // comb strokes along the month
  vibration: 0.5, // waves from the music
  turbulence: 0.35, // breaths
  density: 0.6, // how much of the sheet the ink covers
  chroma: 1, // saturation of the extracted palettes
  bleed: 0.5, // pigment softening into the paper
  grain: 0.55, // sprayed granulation
  porosity: 0.4, // pigment not taken by the paper fibres
  paper: "warm",
  path: "descend",
  border: 0, // mm of bare paper around the ink
  text: true,
}

const positive = (v) => (Number.isFinite(+v) && +v > 0 ? +v : null)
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
  const estimated = []
  const albums = recipe.data.albums
    .filter((a) => a.title?.trim() && a.artist?.trim())
    .map((a, rank) => {
      const key = a.id || `${a.title}␟${a.artist}`
      const tracks = positive(a.tracks) ?? (estimated.push(`${a.title}: faixas`), 10)
      const plays = positive(a.plays) ?? (estimated.push(`${a.title}: reproduções`), tracks)
      const minutes = positive(a.minutes) ?? (estimated.push(`${a.title}: minutos`), Math.round(plays * 3.8))
      const favorites = (a.favorites || [])
        .filter((f) => f.title?.trim())
        .map((f) => ({ title: f.title.trim(), plays: positive(f.plays) ?? 1 }))
      const days = [...new Set((a.days || []).map(Number).filter((d) => d >= 1 && d <= daysInMonth))].sort((x, y) => x - y)
      const palette = a.palette?.length ? a.palette : (estimated.push(`${a.title}: paleta`), fallbackPalette(key))
      return { key, rank, title: a.title.trim(), artist: a.artist.trim(), tracks, plays, minutes, favorites, days, palette }
    })
  return { year, month, daysInMonth, albums, estimated }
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

/**
 * @param {{seed:number|string, data:{year:number, month:number, albums:object[]}, settings:object}} recipe
 */
export function compose(recipe) {
  const settings = { ...DEFAULT_SETTINGS, ...recipe.settings }
  const fam = FAMILIES[settings.family] ?? FAMILIES.flow
  const seed = String(recipe.seed)
  const sheet = SHEET
  const W = sheet.w, H = sheet.h
  const m = normalize(recipe)
  const surface = new Surface(W, H, 1.6)
  const rng = stream(seed, "composition", ALGORITHM)

  // ── sessions: when each album was heard, and for how long ─────────────────
  const sessions = []
  for (const a of m.albums) {
    const r = stream(seed, "days", a.key)
    let days = a.days
    if (!days.length) {
      const n = clamp(Math.round(1 + Math.sqrt(a.plays) * 1.1), 1, Math.min(m.daysInMonth, 16))
      const pool = Array.from({ length: m.daysInMonth }, (_, i) => i + 1)
      days = []
      while (days.length < n) days.push(pool.splice(Math.floor(r.next() * pool.length), 1)[0])
      days.sort((x, y) => x - y)
    }
    const own = days.map((day) => ({ album: a, day, minutes: a.minutes / days.length, fav: 0 }))
    for (const f of a.favorites) own[Math.floor(r.next() * own.length)].fav += f.plays
    sessions.push(...own)
  }
  sessions.sort((x, y) => x.day - y.day || x.album.rank - y.album.rank)

  // ── scale: total listening sets how much of the sheet the ink takes ────────
  const totalMinutes = m.albums.reduce((s, a) => s + a.minutes, 0)
  const coverage = clamp((0.55 + 0.75 * (1 - Math.exp(-totalMinutes / 60 / 25))) * (0.5 + 0.9 * settings.density), 0.25, 1.7)
  const r0 = (s) => Math.sqrt(s.minutes + s.fav * 4)
  const area = sessions.reduce((sum, s) => sum + Math.PI * r0(s) ** 2, 0) || 1
  const k = Math.sqrt((coverage * W * H) / area)

  const activeWeeks = new Set(sessions.map((s) => Math.ceil(s.day / 7))).size
  const meander = 0.6 + activeWeeks * 0.35
  const phase = rng.next() * Math.PI * 2
  const n = m.albums.length
  const inks = (a) =>
    a.palette
      .slice(0, 4)
      .map((c) => saturate(c.hex, settings.chroma))
  const mostChromatic = (a) => inks(a).slice().sort((x, y) => describe(y).C - describe(x).C)[0]

  // ── week gestures: vibration, comb and breath ──────────────────────────────
  const weeks = Math.ceil(m.daysInMonth / 7)
  const weekMinutes = Array.from({ length: weeks }, (_, w) =>
    sessions.filter((s) => Math.ceil(s.day / 7) === w + 1).reduce((t, s) => t + s.minutes, 0),
  )
  const maxWeek = Math.max(...weekMinutes, 1)
  const log = []

  function weekGestures(w) {
    const intensity = weekMinutes[w] / maxWeek
    if (intensity === 0) return
    const inWeek = sessions.filter((s) => Math.ceil(s.day / 7) === w + 1)
    const active = [...new Set(inWeek.map((s) => s.album))]
    const r = stream(seed, "week", w)
    // vibration: one plane wave per album heard; more tracks, finer ripples
    const amp = (settings.vibration * fam.wave * W * 0.028 * intensity) / Math.sqrt(active.length)
    if (amp > 0.01) {
      for (const a of active) {
        const angle = ((hash(a.key) % 360) * Math.PI) / 180 + w * 0.35
        const wavelength = W / (2.5 + a.tracks * 0.45)
        surface.wave(Math.cos(angle), Math.sin(angle), wavelength, amp, r.next() * Math.PI * 2)
        log.push({ op: "wave", week: w + 1, album: a.title, wavelength: +wavelength.toFixed(2), amplitude: +amp.toFixed(2) })
      }
    }
    // comb: strokes along the month's path at this week, across the sheet
    const strokes = Math.round(fam.tine * settings.flow * (3 + 2 * active.length))
    if (strokes > 0) {
      const u = clamp((w + 0.5) / weeks, 0, 1)
      const [x0, y0] = pathAt(settings.path, u - 0.02, 0, sheet, meander, phase)
      const [x1, y1] = pathAt(settings.path, u + 0.02, 0, sheet, meander, phase)
      const len = Math.hypot(x1 - x0, y1 - y0) || 1
      // the stroke follows the month's path, leaning a little the other way
      // every week, so ribbons from different weeks cross
      const lean = (w % 2 === 0 ? 1 : -1) * 0.55 * (0.5 + 0.5 * intensity)
      const tx = (x1 - x0) / len, ty = (y1 - y0) / len
      const mx = tx * Math.cos(lean) - ty * Math.sin(lean), my = tx * Math.sin(lean) + ty * Math.cos(lean)
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
      for (let s = 0; s < strokes; s++) {
        const off = ((s + 0.5) / strokes - 0.5) * W * 0.95 + r.gauss() * W * 0.02
        const z = (s % 3 === 2 ? -0.35 : 1) * settings.flow * fam.tine * W * 0.24 * (0.45 + intensity)
        surface.tine(cx - my * off, cy + mx * off, mx, my, z, W * 0.06)
        log.push({ op: "comb", week: w + 1, shift: +z.toFixed(2) })
      }
    }
    // breath: around the week's longest sessions
    const breaths = settings.turbulence * fam.vortex
    if (breaths > 0.01) {
      for (const s of inWeek.slice().sort((x, y) => y.minutes - x.minutes).slice(0, 2)) {
        const [bx, by] = s.at
        const angle = breaths * 1.7 * (0.4 + intensity) * (r.next() < 0.5 ? 1 : -1)
        surface.vortex(bx, by, angle, W * (0.08 + 0.12 * intensity))
        log.push({ op: "breath", week: w + 1, angle: +angle.toFixed(2) })
      }
    }
  }

  // ── the month, day by day ──────────────────────────────────────────────────
  let week = 0
  for (const s of sessions) {
    while (Math.ceil(s.day / 7) - 1 > week) weekGestures(week++)
    const a = s.album
    const r = stream(seed, "drop", a.key, s.day)
    const u = (s.day - 0.5) / m.daysInMonth
    let [x, y] = pathAt(settings.path, u, laneOf(a.rank, n), sheet, meander, phase)
    x += r.gauss() * W * 0.045 * fam.spread
    y += r.gauss() * W * 0.045 * fam.spread
    s.at = [x, y]
    const radius = k * r0(s)
    const repetition = a.plays / a.tracks
    const rings = clamp(1 + Math.round(fam.rings * (Math.log2(1 + repetition) + (s.fav > 0 ? 1 : 0))), 1, 7)
    const ri = radius / Math.sqrt(rings)
    const colours = inks(a)
    for (let j = 0; j < rings; j++) {
      const last = j === rings - 1
      const clear = !last && j % 2 === 1 && r.next() < fam.clear
      const colour = last && s.fav > 0 ? mostChromatic(a) : colours[Math.floor(j / 2) % colours.length]
      surface.drop(x, y, ri, { color: colour, clear, album: a.rank, strong: last && s.fav > 0 })
    }
    log.push({ op: "drop", day: s.day, album: a.title, minutes: Math.round(s.minutes), rings, favourite: s.fav })
  }
  while (week < weeks) weekGestures(week++)

  return {
    algorithm: ALGORITHM,
    seed,
    settings,
    sheet,
    surface,
    log,
    month: m,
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
