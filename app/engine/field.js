// Field: a month of listening as pigment carried by a flow field.
//
// The method follows GenCup's blueprint (the grid is the time of the match,
// events sit where they happened, each event emits lines, goals are gravity
// fields, drama is turbulence), rewritten for music. Three dimensions:
//
//   TIME       the grid. Horizontal: the days of the month (or, without dates,
//              one column per album: no day is invented). Vertical: one layer
//              per album, in order of preference.
//   INTENSITY  minutes (or plays) per event, log-normalised, so one album
//              played all month does not erase the others.
//   PIGMENT    each album is a source of pigment: its cover's colours, in the
//              proportions they cover.
//
// And three mechanisms:
//
//   GRID / TIMELINE        every listening event (album × day) is a source;
//                          its lines start there and run forward in time
//   FLOW FIELD / ATTRACTORS lines follow a field: time carries them to the
//                          right and gathers the layers towards the middle;
//                          each event pushes outward with its intensity;
//                          favourite tracks and the busiest day are attractors
//                          that turn the pigment around them
//   TURBULENCE / DRAMA     measured, not random: how often the leading album
//                          changes from one listening day to the next, how
//                          uneven the weeks are, how many layers share a day
//
// Every number is documented in docs/GENERATION_SYSTEM.md ("Field"). The
// seed only decides start angles inside a source, the sense of rotation of
// attractors and the phase of the turbulence noise.
import { hash, stream } from "./rng.js"
import { describe, hexToRgb, oklabToRgb, rgbToHex, rgbToOklab } from "./palette.js"

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const positive = (v) => (Number.isFinite(+v) && +v > 0 ? +v : null)
const lab = (hex) => rgbToOklab(hexToRgb(hex))
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null
}
/** log normalisation to [lo, 1]: 0 → lo, max → 1 */
const logNorm = (v, max, lo) => lo + (1 - lo) * (max > 0 ? Math.log1p(v) / Math.log1p(max) : 1)

/** the area of the sheet that holds the grid, in mm (A3 portrait) */
export const PLOT = { x0: 22, x1: 275, y0: 34, y1: 346 }

/**
 * Layouts: where the grid of time × layers lies on the sheet. The grid is
 * always computed in PLOT coordinates (u = time, v = layer); a layout maps it
 * onto the sheet. Only the placement changes: the data, the events and their
 * weights are the same in every layout.
 *   drift     time runs left to right, layers stacked (the original Field)
 *   diagonal  time climbs from the lower left to the upper right
 *   rise      time climbs from the bottom to the top, layers side by side
 *   radial    time runs around a centre, layers are concentric rings
 */
export const LAYOUTS = ["drift", "diagonal", "rise", "radial"]
const uc = (PLOT.x0 + PLOT.x1) / 2, vc = (PLOT.y0 + PLOT.y1) / 2
export function layoutOf(kind, sheet) {
  const W = sheet.w, H = sheet.h
  if (kind === "diagonal") return { kind, affine: true, a: -0.5, su: 1.05, sv: 0.45, cx: W / 2, cy: H * 0.46 }
  if (kind === "rise") return { kind, affine: true, a: -Math.PI / 2, su: 1.36, sv: 0.64, cx: W * 0.47, cy: H * 0.45 }
  if (kind === "radial") return { kind, affine: false, cx: W / 2, cy: H * 0.45, r0: 30, r1: 122, a0: -Math.PI / 2, sweep: Math.PI * 2 * 0.94 }
  return { kind: "drift", affine: true, a: 0, su: 1, sv: 1, cx: uc, cy: vc }
}
/** (u, v) in PLOT coordinates → (x, y) on the sheet */
export function layoutPoint(lay, u, v) {
  if (lay.affine) {
    const du = (u - uc) * lay.su, dv = (v - vc) * lay.sv
    const c = Math.cos(lay.a), s = Math.sin(lay.a)
    return [lay.cx + du * c - dv * s, lay.cy + du * s + dv * c]
  }
  const t = (u - PLOT.x0) / (PLOT.x1 - PLOT.x0), q = (v - PLOT.y0) / (PLOT.y1 - PLOT.y0)
  const ang = lay.a0 + t * lay.sweep, r = lay.r0 + q * (lay.r1 - lay.r0)
  return [lay.cx + Math.cos(ang) * r, lay.cy + Math.sin(ang) * r]
}

function fallbackPalette(key) {
  const h0 = ((hash(key) % 360) * Math.PI) / 180
  return [0, 2.2, 4.1].map((dh, i) => {
    const h = h0 + dh, L = [0.62, 0.78, 0.48][i], C = [0.11, 0.07, 0.09][i]
    return { hex: rgbToHex(oklabToRgb([L, C * Math.cos(h), C * Math.sin(h)])), weight: [0.5, 0.3, 0.2][i] }
  })
}

/**
 * What the data really say. Nothing is invented: missing counts give equal
 * weights, missing dates give a grid by album, and each case is reported as a
 * notice (codes translated by the interface).
 */
export function readListening(recipe) {
  const { year, month } = recipe.data
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const notices = []
  const albums = recipe.data.albums
    .filter((a) => a.title?.trim() && (a.kind === "genre" || a.artist?.trim()))
    .map((a, rank) => {
      const key = a.id || `${a.title}␟${a.artist ?? ""}`
      const days = [...new Set((a.days || []).map(Number).filter((d) => d >= 1 && d <= daysInMonth))].sort((x, y) => x - y)
      const dayMinutes = {}
      for (const [d, m] of Object.entries(a.dayMinutes ?? {})) if (days.includes(+d) && positive(m)) dayMinutes[+d] = +m
      const favorites = (a.favorites || []).filter((f) => f.title?.trim()).map((f) => ({ title: f.title.trim(), plays: positive(f.plays) ?? 1 }))
      const palette = a.palette?.length ? a.palette.filter((c) => /^#[0-9a-f]{6}$/i.test(c.hex)) : []
      return {
        key, rank, title: a.title.trim(), artist: (a.artist ?? "").trim(),
        minutes: positive(a.minutes), plays: positive(a.plays),
        days, dayMinutes, favorites,
        palette: palette.length ? palette : fallbackPalette(key),
        paletteEstimated: !palette.length,
      }
    })

  // ── volume: minutes, or plays, or nothing (equal weights) ────────────────
  const withMin = albums.filter((a) => a.minutes != null)
  const withPlays = albums.filter((a) => a.plays != null)
  const ratio = median(albums.filter((a) => a.minutes != null && a.plays != null).map((a) => a.minutes / a.plays))
  let unit = "equal"
  if (withMin.length || withPlays.length) unit = withMin.length >= withPlays.length ? "minutes" : "plays"
  for (const a of albums) {
    if (unit === "minutes") a.volume = a.minutes ?? (a.plays != null ? a.plays * (ratio ?? 3.5) : null)
    else if (unit === "plays") a.volume = a.plays ?? (a.minutes != null ? a.minutes / (ratio ?? 3.5) : null)
    else a.volume = 1
  }
  const known = albums.filter((a) => a.volume != null)
  const missing = albums.filter((a) => a.volume == null)
  if (unit === "equal" && albums.length) notices.push({ code: "noCounts" })
  else if (missing.length) {
    const fill = median(known.map((a) => a.volume)) ?? 1
    for (const a of missing) a.volume = fill
    notices.push({ code: "partialCounts", albums: missing.map((a) => a.title) })
  }
  const vmax = Math.max(...albums.map((a) => a.volume), 0)
  for (const a of albums) a.weight = logNorm(a.volume, vmax, 0.2)

  // ── time: real days, or one column per album ─────────────────────────────
  const dated = albums.filter((a) => a.days.length)
  const mode = dated.length ? "days" : "albums"
  if (mode === "albums" && albums.length) notices.push({ code: "noDates" })
  const undated = mode === "days" ? albums.filter((a) => !a.days.length) : []
  if (undated.length) notices.push({ code: "undated", albums: undated.map((a) => a.title) })
  if (dated.some((a) => !Object.keys(a.dayMinutes).length) && unit !== "equal") notices.push({ code: "evenSplit" })
  for (const a of albums) if (a.paletteEstimated) notices.push({ code: "paletteEstimated", albums: [a.title] })

  return { year, month, daysInMonth, albums, unit, mode, undated: undated.length > 0, notices }
}

/** events: where and how much each album was heard */
function eventsOf(L) {
  const ev = []
  for (const a of L.albums) {
    if (L.mode === "days" && a.days.length) {
      const share = a.volume / a.days.length
      for (const d of a.days) ev.push({ album: a, col: d - 1, day: d, amount: a.dayMinutes[d] ?? share })
    } else {
      ev.push({ album: a, col: L.mode === "days" ? L.daysInMonth : a.rank, day: null, amount: a.volume })
    }
  }
  const max = Math.max(...ev.map((e) => e.amount), 0)
  for (const e of ev) e.w = logNorm(e.amount, max, 0.15)
  return ev
}

/** turbulence from the data: switches, uneven weeks, layers sharing days */
function turbulenceOf(L, ev) {
  if (L.mode !== "days") {
    // no time: only the number of layers that share the same period
    const n = L.albums.length
    const overlap = n > 1 ? Math.min(1, (n - 1) / 5) : 0
    return { T: +(0.2 * overlap).toFixed(4), switching: null, weekly: null, overlap: +overlap.toFixed(4) }
  }
  const byDay = new Map()
  for (const e of ev) if (e.day) {
    const list = byDay.get(e.day) ?? []
    list.push(e)
    byDay.set(e.day, list)
  }
  const days = [...byDay.keys()].sort((a, b) => a - b)
  const lead = (d) => byDay.get(d).reduce((b, e) => (e.amount > b.amount || (e.amount === b.amount && e.album.rank < b.album.rank) ? e : b)).album
  let switches = 0
  for (let i = 1; i < days.length; i++) if (lead(days[i]) !== lead(days[i - 1])) switches++
  const switching = days.length > 1 ? switches / (days.length - 1) : 0
  const weeks = Array.from({ length: Math.ceil(L.daysInMonth / 7) }, () => 0)
  for (const e of ev) if (e.day) weeks[Math.ceil(e.day / 7) - 1] += e.amount
  const mean = weeks.reduce((s, v) => s + v, 0) / weeks.length
  const sd = Math.sqrt(weeks.reduce((s, v) => s + (v - mean) ** 2, 0) / weeks.length)
  const weekly = mean > 0 ? Math.min(1, sd / mean) : 0
  const n = L.albums.length
  const perDay = days.map((d) => byDay.get(d).length)
  const overlap = n > 1 && perDay.length ? perDay.reduce((s, v) => s + (v - 1), 0) / perDay.length / (n - 1) : 0
  const T = 0.45 * switching + 0.35 * weekly + 0.2 * overlap
  return { T: +T.toFixed(4), switching: +switching.toFixed(4), weekly: +weekly.toFixed(4), overlap: +overlap.toFixed(4), days, lead }
}

/** a surface that suits the pigments. Four candidates, all derived from the
 *  weighted pigments (OKLab): a light neutral, a dark neutral, a soft tone of
 *  their mean hue, and — only when the pigments are clearly coloured — a soft
 *  complement. Contrast is the weighted mean |ΔL| between ground and pigments.
 *  Among the candidates that keep contrast ≥ 0.3, the most harmonious wins
 *  (tone 1 > complement 0.85 > light 0.6 > dark 0.55); ties and the case
 *  where none reaches 0.3 go to the highest contrast. */
export function chooseGround(pigments) {
  let wsum = 0, Lm = 0, cx = 0, cy = 0, Cm = 0
  const labs = pigments.map((p) => ({ ...p, lab: lab(p.hex) }))
  for (const p of labs) {
    const [L, a, b] = p.lab
    wsum += p.weight
    Lm += L * p.weight
    Cm += Math.hypot(a, b) * p.weight
    cx += a * p.weight
    cy += b * p.weight
  }
  if (!wsum) return { hex: "#EFECE6", kind: "lightNeutral", contrast: 0 }
  Lm /= wsum; Cm /= wsum
  const hue = Math.atan2(cy, cx)
  const make = (L, C, h) => rgbToHex(oklabToRgb([L, C * Math.cos(h), C * Math.sin(h)]))
  const toneL = Lm < 0.58 ? 0.91 : 0.21
  const candidates = [
    { kind: "tone", hex: make(toneL, 0.03, hue), harmony: 1 },
    { kind: "lightNeutral", hex: make(0.955, 0.008, hue), harmony: 0.6 },
    { kind: "darkNeutral", hex: make(0.17, 0.01, hue), harmony: 0.55 },
  ]
  if (Cm > 0.08) candidates.splice(1, 0, { kind: "complement", hex: make(toneL, 0.035, hue + Math.PI), harmony: 0.85 })
  for (const c of candidates) {
    const L = lab(c.hex)[0]
    c.contrast = +(labs.reduce((s, p) => s + Math.abs(L - p.lab[0]) * p.weight, 0) / wsum).toFixed(4)
  }
  const ok = candidates.filter((c) => c.contrast >= 0.3)
  const pick = (ok.length ? ok : candidates).reduce((b, c) => {
    if (!b) return c
    if (ok.length && c.harmony !== b.harmony) return c.harmony > b.harmony ? c : b
    return c.contrast > b.contrast ? c : b
  }, null)
  return pick
}

// seeded value noise for the turbulence
function noise2(seed) {
  const N = 64
  const r = stream(seed, "turbulence-noise")
  const g = Float32Array.from({ length: N * N }, () => r.next())
  const at = (i, j) => g[((j & (N - 1)) * N) + (i & (N - 1))]
  return (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1)
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
  }
}

/**
 * @param {object} recipe
 * @param {object} settings  flow, turbulence, density, chroma (gains; defaults give 1)
 */
export function composeField(recipe, settings, seed, algorithm, sheet) {
  const W = sheet.w, H = sheet.h
  const L = readListening(recipe)
  const P = PLOT
  const ev = eventsOf(L)
  const n = L.albums.length
  const cols = L.mode === "days" ? L.daysInMonth + (L.undated ? 1 : 0) : Math.max(1, n)
  const colX = (c) => P.x0 + ((c + 0.5) * (P.x1 - P.x0)) / cols
  const rowY = (r) => P.y0 + ((r + 0.5) * (P.y1 - P.y0)) / Math.max(1, n)
  const lay = layoutOf(settings.layout, sheet)
  const at = (u, v) => layoutPoint(lay, u, v)
  for (const e of ev) {
    ;[e.x, e.y] = at(colX(e.col), rowY(e.album.rank))
  }
  const rng = stream(seed, "field", algorithm)

  // gains from the controls (the defaults give exactly 1)
  const flowGain = 0.5 + (settings.flow / 0.6) * 0.5
  const turbGain = 0.4 + (settings.turbulence / 0.35) * 0.6
  const densGain = 0.4 + settings.density
  const turbulence = turbulenceOf(L, ev)
  const T = turbulence.T * turbGain

  // ── attractors: favourite tracks, and the busiest day ────────────────────
  const attractors = []
  const favTotal = (a) => a.favorites.reduce((s, f) => s + f.plays, 0)
  const fmax = Math.max(0, ...L.albums.map(favTotal))
  for (const a of L.albums) {
    if (!a.favorites.length) continue
    const own = ev.filter((e) => e.album === a)
    const peak = own.reduce((b, e) => (e.amount > b.amount ? e : b))
    const s = 0.35 + 0.65 * (fmax > 0 ? Math.log1p(favTotal(a)) / Math.log1p(fmax) : 1)
    attractors.push({ kind: "favourite", x: peak.x, y: peak.y, s, R: 14 + 20 * s, spin: rng.next() < 0.5 ? -1 : 1, album: a.rank, tracks: a.favorites.map((f) => f.title), day: peak.day })
  }
  if (L.mode === "days" && turbulence.days.length > 1) {
    const total = new Map()
    for (const e of ev) if (e.day) total.set(e.day, (total.get(e.day) ?? 0) + e.amount)
    let bestDay = null
    for (const [d, v] of total) if (bestDay == null || v > total.get(bestDay) || (v === total.get(bestDay) && d < bestDay)) bestDay = d
    const here = ev.filter((e) => e.day === bestDay)
    const v = here.reduce((s, e) => s + rowY(e.album.rank) * e.amount, 0) / here.reduce((s, e) => s + e.amount, 0)
    const [px, py] = at(colX(bestDay - 1), v)
    if (!attractors.some((a) => Math.hypot(a.x - px, a.y - py) < 8)) attractors.push({ kind: "peak", x: px, y: py, s: 0.5, R: 22, spin: rng.next() < 0.5 ? -1 : 1, day: bestDay })
  }

  // ── interference: the leading album changes from one day to the next ─────
  const crossings = []
  if (L.mode === "days") {
    const d = turbulence.days
    for (let i = 1; i < d.length; i++) {
      const a = turbulence.lead(d[i - 1]), b = turbulence.lead(d[i])
      if (a === b) continue
      const [ax, ay] = at(colX(d[i - 1] - 1), rowY(a.rank)), [bx, by] = at(colX(d[i] - 1), rowY(b.rank))
      const wa = ev.find((e) => e.album === a && e.day === d[i - 1]).w, wb = ev.find((e) => e.album === b && e.day === d[i]).w
      crossings.push({ x: (ax + bx) / 2, y: (ay + by) / 2, s: 0.25 + 0.35 * Math.min(wa, wb), r: Math.max(10, Math.hypot(bx - ax, by - ay) * 0.6), spin: b.rank > a.rank ? 1 : -1, from: a.rank, to: b.rank, day: d[i] })
    }
  }

  // ── the field, sampled on a 3 mm grid ────────────────────────────────────
  const G = 3, gw = Math.ceil(W / G) + 1, gh = Math.ceil(H / G) + 1
  const FX = new Float32Array(gw * gh), FY = new Float32Array(gw * gh)
  const yc = (P.y0 + P.y1) / 2, hh = (P.y1 - P.y0) / 2
  const CONVERGE = 0.5
  const nz = noise2(`${seed}/${algorithm}`)
  // the carrying flow, in the layout's own frame: forward in time, and
  // towards the middle layer
  const ca = Math.cos(lay.a ?? 0), sa = Math.sin(lay.a ?? 0)
  const base = lay.kind === "drift"
    ? (x, y) => [0.8, (-CONVERGE * (y - yc)) / hh]
    : lay.affine
    ? (x, y) => {
        const dv = (-(x - lay.cx) * sa + (y - lay.cy) * ca) / lay.sv
        const lu = 0.8, lv = (-CONVERGE * dv) / hh
        // the same vector turned onto the sheet, with its length kept
        const sx = lu * lay.su * ca - lv * lay.sv * sa, sy = lu * lay.su * sa + lv * lay.sv * ca
        const k = Math.hypot(lu, lv) / (Math.hypot(sx, sy) || 1)
        return [sx * k, sy * k]
      }
    : (x, y) => {
        const dx = x - lay.cx, dy = y - lay.cy, r = Math.hypot(dx, dy) || 1e-6
        const ox = dx / r, oy = dy / r
        const rm = (lay.r0 + lay.r1) / 2, hr = (lay.r1 - lay.r0) / 2
        const lv = (-CONVERGE * (r - rm)) / hr
        return [0.8 * -oy + lv * ox, 0.8 * ox + lv * oy]
      }
  const NS = 1 / 38 // turbulence scale: ~38 mm eddies
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = i * G, y = j * G
    // time carries the pigment forward and gathers the layers
    let [vx, vy] = base(x, y)
    for (const e of ev) {
      const dx = x - e.x, dy = y - e.y, d2 = dx * dx + dy * dy
      const sg = 6 + 10 * e.w
      const k = 0.9 * e.w * Math.exp(-d2 / (sg * sg)) / (Math.sqrt(d2) + 0.5)
      vx += dx * k; vy += dy * k
    }
    for (const a of attractors) {
      const dx = x - a.x, dy = y - a.y, d = Math.hypot(dx, dy) + 1e-6
      const g = 2 * a.s * Math.exp(-(d * d) / (a.R * a.R))
      vx += g * (a.spin * -dy / d * 1.2 - dx / d * 0.5)
      vy += g * (a.spin * dx / d * 1.2 - dy / d * 0.5)
    }
    for (const c of crossings) {
      const dx = x - c.x, dy = y - c.y, d = Math.hypot(dx, dy) + 1e-6
      const g = 1.5 * c.s * Math.exp(-(d * d) / (c.r * c.r))
      vx += g * c.spin * -dy / d
      vy += g * c.spin * dx / d
    }
    if (T > 0) {
      // curl of the noise: swirls without sources or sinks
      const e = 0.5
      const n1 = nz(x * NS, (y + e) * NS), n2 = nz(x * NS, (y - e) * NS)
      const n3 = nz((x + e) * NS, y * NS), n4 = nz((x - e) * NS, y * NS)
      const k = (2.2 * T) / (2 * e * NS) // derivatives in noise units
      vx += k * (n1 - n2)
      vy -= k * (n3 - n4)
    }
    FX[j * gw + i] = vx
    FY[j * gw + i] = vy
  }
  const field = (x, y) => {
    const fx = clamp(x / G, 0, gw - 1.001), fy = clamp(y / G, 0, gh - 1.001)
    const i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j
    const k = j * gw + i
    const vx = (FX[k] * (1 - tx) + FX[k + 1] * tx) * (1 - ty) + (FX[k + gw] * (1 - tx) + FX[k + gw + 1] * tx) * ty
    const vy = (FY[k] * (1 - tx) + FY[k + 1] * tx) * (1 - ty) + (FY[k + gw] * (1 - tx) + FY[k + gw + 1] * tx) * ty
    const m = Math.hypot(vx, vy) || 1
    return [vx / m, vy / m]
  }

  // ── pigments and the ground ──────────────────────────────────────────────
  const chroma = settings.chroma ?? 1
  const sat = (hex) => { const [Lk, a, b] = lab(hex); return rgbToHex(oklabToRgb([Lk, a * chroma, b * chroma])) }
  const pigments = L.albums.flatMap((a) => {
    const tot = a.palette.reduce((s, c) => s + (c.weight ?? 1), 0) || 1
    return a.palette.map((c) => ({ hex: sat(c.hex), weight: ((c.weight ?? 1) / tot) * a.weight }))
  })
  const ground = chooseGround(pigments)
  const groundL = lab(ground.hex)[0]
  const blend = groundL > 0.5 ? "multiply" : "screen"
  // a pigment too close to the ground is moved in lightness until it reads
  const readable = (hex) => {
    let [Lk, a, b] = lab(hex)
    const g = lab(ground.hex)
    for (let i = 0; i < 12 && Math.hypot(Lk - g[0], a - g[1], b - g[2]) < 0.14; i++) Lk += g[0] > 0.5 ? -0.05 : 0.05
    return rgbToHex(oklabToRgb([clamp(Lk, 0.05, 0.98), a, b]))
  }
  const albumInks = L.albums.map((a) => {
    const tot = a.palette.reduce((s, c) => s + (c.weight ?? 1), 0) || 1
    let acc = 0
    return a.palette.map((c) => ({ hex: readable(sat(c.hex)), upTo: (acc += (c.weight ?? 1) / tot) }))
  })

  // ── streamlines from every event ─────────────────────────────────────────
  // Each event gets a share of a fixed budget of strokes proportional to its
  // weight (intensity → density); each stroke runs back 40 % and forward 60 %
  // of its length through the field, so the pigment spreads around the
  // moment it was heard and drifts on into the rest of the month.
  const BUDGET = Math.round(1500 * densGain)
  const wsum = ev.reduce((t, e) => t + e.w, 0) || 1
  const STEP = 1
  const lines = []
  const order = [...ev].sort((a, b) => a.col - b.col || a.album.rank - b.album.rank)
  // a line may run to the physical edge of the sheet and off it (the canvas
  // cuts it there); the grid only places the sources, it never stops a line
  const EDGE = 6
  const inside = (x, y) => x >= -EDGE && x <= W + EDGE && y >= -EDGE && y <= H + EDGE
  const trace = (x, y, steps, dir) => {
    const out = []
    for (let s = 0; s < steps; s++) {
      // midpoint (RK2) integration of the unit field
      const [ax, ay] = field(x, y)
      const [bx, by] = field(x + dir * ax * STEP * 0.5, y + dir * ay * STEP * 0.5)
      x += dir * bx * STEP
      y += dir * by * STEP
      if (!inside(x, y)) break
      out.push(x, y)
    }
    return out
  }
  // reach: a share of each event's strokes is carried much further, so the
  // pigment crosses the grid and travels on to the edges of the sheet
  const reach = clamp(settings.reach ?? 0, 0, 1)
  for (const e of order) {
    const r = stream(seed, "source", e.album.key, e.col)
    const rr = stream(seed, "reach", e.album.key, e.col)
    const K = Math.max(2, Math.round((BUDGET * e.w) / wsum))
    const r0 = 1.5 + 5 * e.w
    const len = (40 + 160 * e.w) * flowGain
    const inks = albumInks[e.album.rank]
    for (let k = 0; k < K; k++) {
      const ang = r.next() * Math.PI * 2, rad = Math.sqrt(r.next()) * r0
      const x = e.x + Math.cos(ang) * rad, y = e.y + Math.sin(ang) * rad
      const far = reach > 0 && rr.next() < reach * 0.2
      const span = far ? len * (2.2 + 2.4 * reach) : len
      const back = trace(x, y, Math.round((0.4 * span) / STEP), -1)
      const fwd = trace(x, y, Math.round((0.6 * span) / STEP), 1)
      const pts = []
      for (let i = back.length - 2; i >= 0; i -= 2) pts.push(back[i], back[i + 1])
      pts.push(x, y, ...fwd)
      if (pts.length < 6) continue
      const u = (k + 0.5) / K
      const colour = (inks.find((c) => u <= c.upTo + 1e-9) ?? inks[inks.length - 1]).hex
      lines.push({ pts: Float32Array.from(pts), colour, width: (0.1 + 0.4 * e.w) * (far ? 0.55 : 1), alpha: (0.3 + 0.45 * e.w) * (far ? 0.6 : 1), album: e.album.rank, col: e.col, src: back.length / 2 })
    }
  }

  return {
    lines,
    ground: ground.hex,
    groundKind: ground.kind,
    blend,
    textOnGround: groundL > 0.62 ? "#181614" : "#F5F2EC",
    listening: L,
    events: ev.map((e) => ({ x: e.x, y: e.y, w: +e.w.toFixed(4), amount: +e.amount.toFixed(2), album: e.album.rank, day: e.day, col: e.col })),
    attractors,
    crossings,
    turbulence: { T: +T.toFixed(4), measured: turbulence.T, switching: turbulence.switching, weekly: turbulence.weekly, overlap: turbulence.overlap },
    layout: lay,
    grid: { ...P, cols, rows: n, mode: L.mode, undated: L.undated, colX: Array.from({ length: cols }, (_, c) => colX(c)), rowY: Array.from({ length: n }, (_, r) => rowY(r)) },
    inks: albumInks.map((x) => x.map((c) => c.hex)),
    palette: [ground.hex, ...albumInks.flatMap((x) => x.map((c) => c.hex))],
  }
}
