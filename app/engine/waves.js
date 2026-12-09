// Waves: a month of listening as one ribbon of thin closed contours.
//
// The visual language follows art.gasparian.co/waves (studied 8 Dec 2026):
// a flat, saturated ground with a fine grain; one "ribbon" made of hundreds of
// hairline closed loops whose spacing makes moiré; loops deformed into lobes
// and folds and turned in depth, so the sheets of the ribbon overlap and
// pinch; colour moving along the ring index; inner rings on top; a centred
// composition. Suminagashi stays the complementary reference: like rings of
// ink on water, each loop is laid inside the previous ones, and time is read
// from the centre outward.
//
// Our own implementation, driven only by the data (see
// docs/GENERATION_SYSTEM.md, "Waves"):
//
//   RING INDEX = TIME          inner loop = day 1, outer loop = the last day
//   LISTENING ON A DAY         spreads the loops apart (busy days are wide
//                              sheets, quiet days pinch into dense moiré)
//   TOTAL LISTENING            how many loops the ribbon has
//   ENERGY OF THE MUSIC        how many lobes and how deep (calm = oval,
//                              agitated = five deep lobes)
//   MOOD                       the ribbon rises (joyful) or sinks (melancholic)
//   SONG LENGTH                the fold in depth: long songs, one slow fold;
//                              short songs, a tighter twist
//   FAVOURITE TRACKS           a crinkle in the loops of the day they played
//   ALBUM HEARD ON THAT DAY    the colours of those loops (its cover)
//   MOST LISTENED ALBUM        the ground: the dominant colour of its cover
//   COVER SATURATION           how fast the hue moves along the rings
//   COVER CONTRAST             line weight (high contrast, hairlines)
//   COVER LUMINANCE            the colour of the key (dark on light grounds)
//   SEED                       phases of the lobes and of the turn
import { hash, stream } from "./rng.js"
import { describe, hexToRgb, oklabToRgb, rgbToHex, rgbToOklab, saturate } from "./palette.js"

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const lab = (hex) => rgbToOklab(hexToRgb(hex))
const dE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])

/**
 * What a cover's palette says, in the terms of Album Colors: the dominant
 * colour, the secondary ones, and the cover's saturation, luminance and
 * contrast (all weighted by how much of the cover each colour covers).
 * @param {{hex:string, weight?:number}[]} palette
 */
export function coverMetrics(palette) {
  const cols = palette.filter((c) => /^#[0-9a-f]{6}$/i.test(c.hex))
  if (!cols.length) return { dominant: null, secondaries: [], saturation: 0, luminance: 0.5, contrast: 0 }
  const total = cols.reduce((s, c) => s + (c.weight ?? 1 / cols.length), 0) || 1
  let sat = 0, lum = 0
  for (const c of cols) {
    const d = describe(c.hex), w = (c.weight ?? 1 / cols.length) / total
    sat += d.C * w
    lum += d.L * w
  }
  const dom = lab(cols[0].hex)
  const contrast = cols.length > 1 ? Math.max(...cols.slice(1).map((c) => dE(dom, lab(c.hex)))) : 0
  return {
    dominant: cols[0].hex,
    secondaries: cols.slice(1).map((c) => c.hex),
    saturation: +sat.toFixed(4), // OKLCh chroma, ~0 (grey) to ~0.3
    luminance: +lum.toFixed(4), // OKLab L, 0 to 1
    contrast: +contrast.toFixed(4), // OKLab distance between dominant and the farthest secondary
  }
}

/** a colour moved in lightness until it reads against the ground */
function apart(hex, ground, min = 0.16) {
  let [L, a, b] = lab(hex)
  const g = lab(ground)
  for (let i = 0; i < 12 && dE([L, a, b], g) < min; i++) L += g[0] > 0.55 ? -0.05 : 0.05
  return rgbToHex(oklabToRgb([clamp(L, 0.06, 0.98), a, b]))
}

/**
 * @param {object} m          normalized month (compose.js normalize)
 * @param {object[]} sessions listening sessions {album, day, minutes, fav}
 * @param {object} settings
 * @param {string} seed
 * @param {string} algorithm
 */
export function composeWaves(m, sessions, settings, seed, algorithm, sheet) {
  const W = sheet.w, H = sheet.h
  const days = m.daysInMonth
  const rng = stream(seed, "waves", algorithm)

  // ── listening, day by day ────────────────────────────────────────────────
  const perDay = Array.from({ length: days + 1 }, () => 0)
  const perAlbumDay = m.albums.map(() => new Float64Array(days + 2))
  for (const s of sessions) {
    perDay[s.day] += s.minutes
    perAlbumDay[s.album.rank][s.day] += s.minutes
  }
  // smoothed over ~a day and a half, so a session colours its neighbours too
  const smooth = (arr, d) => {
    let v = 0
    for (let k = 1; k <= days; k++) v += arr[k] * Math.exp(-((k - d) ** 2) / (2 * 1.6 ** 2))
    return v
  }
  const totalMinutes = m.albums.reduce((s, a) => s + a.minutes, 0) || 1
  const cumulative = [0]
  for (let d = 1; d <= days; d++) cumulative[d] = cumulative[d - 1] + perDay[d]
  const listened = cumulative[days] || 1

  // ── how many loops: total listening, and the density setting ──────────────
  const hours = totalMinutes / 60
  const N = Math.round(clamp((90 + 290 * (1 - Math.exp(-hours / 18))) * (0.55 + 0.9 * settings.density), 48, 520))
  const SAMPLES = 360

  // ── the ground: the dominant colour of the most listened album ─────────────
  const byMinutes = [...m.albums].sort((a, b) => b.minutes - a.minutes || a.rank - b.rank)
  const lead = byMinutes[0]
  const leadMetrics = coverMetrics(lead?.palette ?? [])
  const ground = saturate(leadMetrics.dominant ?? "#1F4E79", 1.12 * settings.chroma)
  const groundL = lab(ground)[0]

  // each album's line colours: its palette without the ground, pushed apart
  // from the ground so every loop reads
  const metrics = m.albums.map((a) => coverMetrics(a.palette))
  const inks = m.albums.map((a, i) => {
    let cols = a.palette.map((c) => saturate(c.hex, settings.chroma))
    if (a === lead && cols.length > 1) cols = cols.slice(1).concat(cols[0])
    return cols.map((c) => lab(apart(c, ground)))
  })

  // ── shape constants from the seed ────────────────────────────────────────
  const HARM = [2, 3, 4, 5, 6]
  const phase0 = HARM.map(() => rng.next() * Math.PI * 2)
  const drift = HARM.map(() => (rng.next() < 0.5 ? -1 : 1) * (0.6 + rng.next()))
  const turn0 = rng.next() * Math.PI * 2
  const tiltSign = rng.next() < 0.5 ? -1 : 1

  // the month's character, weighted by listening
  const meanOf = (key) => m.albums.reduce((s, a) => s + a[key] * a.minutes, 0) / totalMinutes
  const meanEnergy = m.albums.length ? meanOf("energy") : 0.5
  const meanValence = m.albums.length ? meanOf("valence") : 0.5
  const meanLength = m.albums.length ? meanOf("length") : 240
  const activeWeeks = new Set(sessions.map((s) => Math.ceil(s.day / 7))).size || 1

  // favourites: a crinkle centred on the day they played
  const crinkles = sessions.filter((s) => s.fav > 0).map((s) => ({ day: s.day, k: clamp(Math.log2(1 + s.fav) * 0.012, 0.008, 0.05), order: 7 + (hash(s.album.key) % 4) }))

  // the composition: centred, a little above the middle to leave the key room
  // (span and anchor move and grow the ribbon; past 1 its outer loops run
  // off the sheet, and the sheet, not the grid, is what cuts them)
  const [ax, ay] = Array.isArray(settings.anchor) ? settings.anchor : [0.5, 0.44]
  const cx = W * clamp(+ax || 0.5, 0, 1)
  const cy = H * clamp(+ay || 0.44, 0, 1)
  const Rout = Math.min(W, H) * 0.4 * clamp(+settings.span || 1, 0.5, 2.5)
  const Rin = Rout * 0.16

  const rings = []
  const blueprintWeeks = []
  for (let i = 0; i < N; i++) {
    const t = N === 1 ? 0 : i / (N - 1)
    const day = 1 + t * (days - 1)
    const d0 = Math.floor(day), f = day - d0
    // where the loop sits: busy days spread the ribbon, quiet days pinch it
    const cum = (cumulative[d0] + (cumulative[Math.min(days, d0 + 1)] - cumulative[d0]) * f) / listened
    const R = Rin + (Rout - Rin) * (0.3 * t + 0.7 * cum)

    // which music was playing around this day
    const w = m.albums.map((a) => smooth(perAlbumDay[a.rank], day))
    const wSum = w.reduce((s, v) => s + v, 0)
    const mix = (key, fallback) => (wSum > 1e-6 ? m.albums.reduce((s, a, j) => s + a[key] * w[j], 0) / wSum : fallback)
    const energy = mix("energy", meanEnergy)
    const valence = mix("valence", meanValence)
    const length = mix("length", meanLength)
    let top = 0
    for (let j = 1; j < w.length; j++) if (w[j] > w[top]) top = j

    // lobes: calm music keeps an oval, agitated music opens up to five lobes
    const lobes = 2 + energy * 3.2
    const amps = HARM.map((k) => {
      const near = Math.exp(-((k - lobes) ** 2) / 0.9)
      return settings.flow * (0.025 + 0.2 * energy) * near
    })
    // mood: the loops open upward (joyful) or sag (melancholic)
    const lift = (valence - 0.5) * 0.22
    // depth: one slow fold for long songs, a tighter twist for short ones
    const foldOrder = length > 330 ? 1 : length > 200 ? 2 : 3
    const fold = (0.12 + 0.45 * settings.turbulence) * (0.6 + 0.6 * (activeWeeks / 5))
    const twist = turn0 + t * Math.PI * (0.5 + settings.vibration * 1.6) * tiltSign
    const tilt = 0.35 + 0.55 * settings.turbulence * Math.sin(t * Math.PI * (1 + activeWeeks * 0.5) + turn0)
    const ct = Math.cos(tilt), st = Math.sin(tilt)
    const cr = Math.cos(twist), sr = Math.sin(twist)

    // a favourite's crinkle, if this loop is close to its day
    let crk = 0, crkOrder = 8
    for (const c of crinkles) {
      const g = Math.exp(-((day - c.day) ** 2) / (2 * 0.35 ** 2))
      if (g * c.k > crk) (crk = g * c.k), (crkOrder = c.order)
    }

    const pts = new Float32Array(SAMPLES * 2)
    for (let s = 0; s < SAMPLES; s++) {
      const th = (s / SAMPLES) * Math.PI * 2
      let r = 1
      for (let h = 0; h < HARM.length; h++) r += amps[h] * Math.cos(HARM[h] * th + phase0[h] + drift[h] * t * Math.PI * (0.6 + settings.vibration))
      r += crk * Math.cos(crkOrder * th + phase0[0])
      r *= R
      let x = r * Math.cos(th)
      let y = r * Math.sin(th) - lift * R * (1 - Math.cos(th) ** 2) // lift the top, sag the bottom
      let z = fold * R * Math.sin(foldOrder * th + twist)
      // turn the loop in depth: around the vertical axis, then tilt
      const x1 = x * cr + z * sr
      const z1 = -x * sr + z * cr
      const y1 = y * ct - z1 * st
      pts[2 * s] = cx + x1
      pts[2 * s + 1] = cy + y1
    }

    // colour: the album playing that day, moving through its cover's colours;
    // saturated covers move faster along the rings
    const pal = inks[top] ?? [lab("#FFFFFF")]
    const sat = metrics[top]?.saturation ?? 0.1
    const period = clamp(Math.round(30 - 90 * sat), 8, 32) // rings per colour
    const pos = i / period
    const a = pal[Math.floor(pos) % pal.length], b = pal[(Math.floor(pos) + 1) % pal.length]
    const u = pos - Math.floor(pos)
    const e = u * u * (3 - 2 * u)
    const colour = rgbToHex(oklabToRgb([a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]))

    rings.push({ pts, colour, album: top, day: Math.round(day) })
    if (i > 0 && Math.floor(day / 7) !== Math.floor((1 + ((i - 1) / (N - 1)) * (days - 1)) / 7)) blueprintWeeks.push({ week: Math.floor(day / 7) + 1, pts: pts.filter((_, k) => k % 6 === 0 || k % 6 === 1) })
  }

  // line weight: high-contrast covers take hairlines; soft covers a little more
  const contrast = leadMetrics.contrast
  const lineMm = 0.16 * (1 + 0.9 * clamp(1 - contrast / 0.5, 0, 1)) * (0.8 + 0.4 * settings.bleed)

  return {
    rings, // drawn outer first, inner last (inner on top)
    ground,
    lineMm,
    textOnGround: groundL > 0.62 ? "#181614" : "#F5F2EC",
    count: N,
    metrics: m.albums.map((a, i) => ({ title: a.title, ...metrics[i] })),
    blueprint: { weeks: blueprintWeeks, crinkles: crinkles.map((c) => c.day), centre: [cx, cy] },
    palette: [...new Set([ground, ...rings.map((r) => r.colour).filter((_, k) => k % 24 === 0)])],
  }
}
