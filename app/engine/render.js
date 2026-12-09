// Raster: the moment the paper is laid on the water.
//
// 1. The ink polygons are drawn at a working resolution (clear surfactant
//    rings cut the ink away, leaving bare paper).
// 2. Pigment bleeds into the paper: a soft blur whose size is the "bleed"
//    setting, in millimetres, so a preview and a 300 DPI print match.
// 3. Pigment gathers at the rims (difference of a small and a large blur), as
//    floating ink does at its edges.
// 4. At full resolution, the paper takes the ink unevenly: sprayed
//    granulation (stochastic dithering), pores where fibres refuse it, and a
//    faint fibre texture in the paper itself. Pigment multiplies the paper,
//    like printed ink.
import { hexToRgb } from "./palette.js"
import { hash } from "./rng.js"
import { makeTr } from "../i18n-core.js"

export const PAPERS = {
  warm: { label: "Warm", hex: "#F2ECE1" },
  cool: { label: "Cool", hex: "#ECEEEB" },
  raw: { label: "Raw", hex: "#E5DCCB" },
}

const WORK_PIXELS = 2_600_000

function boxBlur(src, w, h, r, tmp) {
  // three passes of a running-sum box blur ≈ gaussian; r in pixels
  r = Math.max(0, Math.round(r))
  if (r === 0) return src
  const inv = 1 / (2 * r + 1)
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      const row = y * w
      let acc = src[row] * (r + 1)
      for (let x = 1; x <= r; x++) acc += src[row + Math.min(w - 1, x)]
      for (let x = 0; x < w; x++) {
        tmp[row + x] = acc * inv
        acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = tmp[x] * (r + 1)
      for (let y = 1; y <= r; y++) acc += tmp[Math.min(h - 1, y) * w + x]
      for (let y = 0; y < h; y++) {
        src[y * w + x] = acc * inv
        acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]
      }
    }
  }
  return src
}

// 256×256 tileable value noise, smoothed: fibres and blotches
function noiseTile(seed) {
  const N = 256
  const t = new Float32Array(N * N)
  let s = seed || 1
  for (let i = 0; i < t.length; i++) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5
    t[i] = (s >>> 0) / 4294967296
  }
  const tmp = new Float32Array(N * N)
  // wrap-around blur so the tile stays seamless
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let a = 0
      for (let k = -2; k <= 2; k++) a += t[y * N + ((x + k + N) % N)]
      tmp[y * N + x] = a / 5
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let a = 0
      for (let k = -2; k <= 2; k++) a += tmp[((y + k + N) % N) * N + x]
      t[y * N + x] = a / 5
    }
  }
  let lo = Infinity, hi = -Infinity
  for (const v of t) (lo = Math.min(lo, v)), (hi = Math.max(hi, v))
  for (let i = 0; i < t.length; i++) t[i] = (t[i] - lo) / (hi - lo)
  return t
}
function tileAt(t, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y)
  const fx = x - x0, fy = y - y0
  const a = t[((y0 & 255) << 8) | (x0 & 255)], b = t[((y0 & 255) << 8) | ((x0 + 1) & 255)]
  const c = t[(((y0 + 1) & 255) << 8) | (x0 & 255)], d = t[(((y0 + 1) & 255) << 8) | ((x0 + 1) & 255)]
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}

/** Draws the ink polygons of one layer; returns premultiplied float fields. */
function inkFields(comp, ww, wh, makeCanvas, from, to) {
  const cv = makeCanvas(ww, wh)
  const ctx = cv.getContext("2d", { willReadFrequently: true })
  const s = ww / comp.sheet.w
  ctx.clearRect(0, 0, ww, wh)
  for (const ink of comp.surface.inks.slice(from, to)) {
    const p = ink.pts
    ctx.beginPath()
    ctx.moveTo(p[0] * s, p[1] * s)
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] * s, p[i + 1] * s)
    ctx.closePath()
    ctx.globalCompositeOperation = ink.clear ? "destination-out" : "source-over"
    ctx.fillStyle = ink.clear ? "#000" : ink.color
    ctx.fill()
  }
  ctx.globalCompositeOperation = "source-over"
  const d = ctx.getImageData(0, 0, ww, wh).data
  const n = ww * wh
  const A = new Float32Array(n), R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n)
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const a = d[j + 3] / 255
    A[i] = a
    R[i] = (d[j] / 255) * a
    G[i] = (d[j + 1] / 255) * a
    B[i] = (d[j + 2] / 255) * a
  }
  return { A, R, G, B }
}

/**
 * Renders `comp` (from compose) into a canvas of `width` pixels.
 * @param {object} comp
 * @param {HTMLCanvasElement|OffscreenCanvas} canvas
 * @param {{width:number, makeCanvas:(w:number,h:number)=>any, meta?:object, onProgress?:(f:number)=>void}} opt
 */
export async function renderPoster(comp, canvas, opt) {
  if (comp.kind === "waves") return renderWaves(comp, canvas, opt)
  if (comp.kind === "field") return renderField(comp, canvas, opt)
  const { w: SW, h: SH } = comp.sheet
  const st = comp.settings
  const W = Math.round(opt.width), H = Math.round((opt.width * SH) / SW)
  canvas.width = W
  canvas.height = H
  const pxPerMm = W / SW
  const f = Math.min(1, Math.sqrt(WORK_PIXELS / (W * H)))
  const ww = Math.max(2, Math.round(W * f)), wh = Math.max(2, Math.round(H * f))
  const wPerMm = ww / SW

  // depth from time: ink laid early in the month sinks and spreads further;
  // the last days stay on the surface. Layers multiply, so colours mix where
  // their softened edges meet.
  const fam = comp.look?.bleed ?? 0.45
  const inks = comp.surface.inks.length
  const LAYERS = 3
  const tmp = new Float32Array(ww * wh)
  const layers = []
  for (let l = 0; l < LAYERS; l++) {
    const from = Math.floor((inks * l) / LAYERS), to = Math.floor((inks * (l + 1)) / LAYERS)
    const fields = inkFields(comp, ww, wh, opt.makeCanvas, from, to)
    const rimA = Float32Array.from(fields.A)
    const age = (LAYERS - 1 - l) / (LAYERS - 1) // 1 = oldest
    const bleedMm = (0.3 + st.bleed * fam * 4.5) * (1 + 1.4 * age)
    for (const k of ["A", "R", "G", "B"]) boxBlur(fields[k], ww, wh, (bleedMm * wPerMm) / 1.7, tmp)
    boxBlur(rimA, ww, wh, ((bleedMm + 3.5) * wPerMm) / 1.7, tmp)
    layers.push({ ...fields, rimA, depth: 0.82 + 0.18 * (1 - age) })
  }

  const paper = hexToRgb((PAPERS[st.paper] ?? PAPERS.warm).hex)
  const seed = hash(`${comp.seed}/${comp.algorithm}/paper`)
  const fibre = noiseTile(seed)
  const blotch = noiseTile(seed ^ 0x9e3779b9)
  const border = Math.max(0, +st.border || 0) * pxPerMm
  const grain = st.grain, poro = st.porosity

  const img = new ImageData(W, H)
  const out = img.data
  let rs = seed | 1
  const fibreScale = 1 / (0.55 * pxPerMm) // fibre ~0.55 mm
  const blotchScale = 1 / (9 * pxPerMm) // blotches ~9 mm
  const wx = ww / W, wy = wh / H
  for (let y = 0; y < H; y++) {
    const fy = Math.min(wh - 1.001, Math.max(0, (y + 0.5) * wy - 0.5))
    const y0 = Math.floor(fy), ty = fy - y0
    const r0 = y0 * ww, r1 = Math.min(wh - 1, y0 + 1) * ww
    for (let x = 0; x < W; x++) {
      const fx = Math.min(ww - 1.001, Math.max(0, (x + 0.5) * wx - 0.5))
      const x0 = Math.floor(fx), tx = fx - x0
      const i00 = r0 + x0, i01 = r0 + x0 + 1, i10 = r1 + x0, i11 = r1 + x0 + 1
      const bl = (F) => {
        const a = F[i00] + (F[i01] - F[i00]) * tx
        const b = F[i10] + (F[i11] - F[i10]) * tx
        return a + (b - a) * ty
      }
      const j = (y * W + x) * 4
      const fib = tileAt(fibre, x * fibreScale, y * fibreScale)
      const blo = tileAt(blotch, x * blotchScale, y * blotchScale)
      // xorshift: white noise for granulation
      rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5
      const wn = (rs >>> 0) / 4294967296
      rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5
      const wn2 = (rs >>> 0) / 4294967296
      const pTone = 1 + (fib - 0.5) * 0.05 + (blo - 0.5) * 0.03 + (wn2 - 0.5) * 0.025
      let pr = paper[0] * pTone, pg = paper[1] * pTone, pb = paper[2] * pTone
      const inside = !(border > 0 && (x < border || y < border || x >= W - border || y >= H - border))
      const pore = Math.min(1, Math.max(0, (fib * 0.7 + blo * 0.3 - 0.5) * 3.2))
      for (let l = 0; inside && l < layers.length; l++) {
        const L = layers[l]
        const k = bl(L.A) * L.depth
        if (k <= 0.002) continue
        const cr = bl(L.R) / k * L.depth, cg = bl(L.G) / k * L.depth, cb = bl(L.B) / k * L.depth
        const rim = Math.min(1, Math.max(0, (k - bl(L.rimA)) * 2.4)) * 0.3
        // sprayed granulation: part of the coverage becomes dithered specks
        const kd = wn < k ? 1 : 0
        let kf = k + (kd - k) * grain * 0.5
        kf *= 1 - grain * 0.22 * wn2
        // pores: fibres and blotches that refuse pigment
        kf *= 1 - poro * 0.55 * pore
        // pigment is partly opaque: it covers what is below and partly
        // multiplies with it, so overlaps mix without turning to mud
        const dark = 1 - rim
        const cR = Math.min(1, cr) * dark, cG = Math.min(1, cg) * dark, cB = Math.min(1, cb) * dark
        pr = pr * (1 - kf) + (0.62 * cR * paper[0] + 0.38 * pr * cR) * kf
        pg = pg * (1 - kf) + (0.62 * cG * paper[1] + 0.38 * pg * cG) * kf
        pb = pb * (1 - kf) + (0.62 * cB * paper[2] + 0.38 * pb * cB) * kf
      }
      out[j] = pr * 255
      out[j + 1] = pg * 255
      out[j + 2] = pb * 255
      out[j + 3] = 255
    }
    if (opt.onProgress && y % 256 === 0) {
      opt.onProgress(y / H)
      await new Promise((r) => setTimeout(r, 0))
    }
  }
  const ctx = canvas.getContext("2d")
  ctx.putImageData(img, 0, 0)
  if (st.text && opt.meta) drawText(ctx, comp, pxPerMm, opt.meta)
  opt.onProgress?.(1)
  return canvas
}

/** fine seeded grain over the whole print */
async function grainOver(ctx, W, H, comp, amount, opt, from) {
  if (amount <= 0) return
  const img = ctx.getImageData(0, 0, W, H)
  const d = img.data
  let rs = hash(`${comp.seed}/${comp.algorithm}/grain`) | 1
  const amp = 30 * amount
  for (let j = 0; j < d.length; j += 4) {
    rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5
    const n = ((rs >>> 0) / 4294967296 - 0.5) * amp
    d[j] += n; d[j + 1] += n; d[j + 2] += n
    if (opt.onProgress && j % (W * 4 * 512) === 0) {
      opt.onProgress(from + (1 - from) * (j / d.length))
      await new Promise((r) => setTimeout(r, 0))
    }
  }
  ctx.putImageData(img, 0, 0)
}

/**
 * Field: the ground chosen from the pigments, then every streamline in the
 * order of the month (earlier events first), mixed optically: multiply on a
 * light ground, screen on a dark one, so layers that meet mix their colour.
 */
async function renderField(comp, canvas, opt) {
  const { w: SW, h: SH } = comp.sheet
  const st = comp.settings
  const f = comp.field
  const W = Math.round(opt.width), H = Math.round((opt.width * SH) / SW)
  canvas.width = W
  canvas.height = H
  const mm = W / SW
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = f.ground
  ctx.fillRect(0, 0, W, H)
  const border = Math.max(0, +st.border || 0) * mm
  ctx.save()
  if (border > 0) {
    ctx.beginPath()
    ctx.rect(border, border, W - 2 * border, H - 2 * border)
    ctx.clip()
  }
  ctx.globalCompositeOperation = f.blend
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  const min = 0.6 // never thinner than about a device pixel
  for (let i = 0; i < f.lines.length; i++) {
    const { pts, colour, width, alpha } = f.lines[i]
    ctx.beginPath()
    ctx.moveTo(pts[0] * mm, pts[1] * mm)
    for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k] * mm, pts[k + 1] * mm)
    ctx.strokeStyle = colour
    ctx.globalAlpha = alpha
    ctx.lineWidth = Math.max(min, width * mm)
    ctx.stroke()
    if (opt.onProgress && i % 256 === 0) {
      opt.onProgress(0.6 * (i / f.lines.length))
      await new Promise((r) => setTimeout(r, 0))
    }
  }
  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = "source-over"
  if (border > 0) {
    const paper = (PAPERS[st.paper] ?? PAPERS.warm).hex
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, W, border); ctx.fillRect(0, H - border, W, border)
    ctx.fillRect(0, 0, border, H); ctx.fillRect(W - border, 0, border, H)
  }
  await grainOver(ctx, W, H, comp, st.grain * 0.8, opt, 0.6)
  if (st.text && opt.meta) drawText(ctx, comp, mm, opt.meta)
  opt.onProgress?.(1)
  return canvas
}

/**
 * Waves: the flat ground, the loops as hairlines (outer first, so the inner
 * loops lie on top), then a fine grain over everything, as in a print.
 */
async function renderWaves(comp, canvas, opt) {
  const { w: SW, h: SH } = comp.sheet
  const st = comp.settings
  const wv = comp.waves
  const W = Math.round(opt.width), H = Math.round((opt.width * SH) / SW)
  canvas.width = W
  canvas.height = H
  const mm = W / SW
  const ctx = canvas.getContext("2d")
  ctx.fillStyle = wv.ground
  ctx.fillRect(0, 0, W, H)
  // a hairline never thinner than about one device pixel, so it stays a line
  ctx.lineWidth = Math.max(0.75, wv.lineMm * mm)
  ctx.lineJoin = "round"
  ctx.globalAlpha = 0.92
  const border = Math.max(0, +st.border || 0) * mm
  ctx.save()
  if (border > 0) {
    ctx.beginPath()
    ctx.rect(border, border, W - 2 * border, H - 2 * border)
    ctx.clip()
  }
  for (let i = wv.rings.length - 1; i >= 0; i--) {
    const { pts, colour } = wv.rings[i]
    ctx.beginPath()
    ctx.moveTo(pts[0] * mm, pts[1] * mm)
    for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k] * mm, pts[k + 1] * mm)
    ctx.closePath()
    ctx.strokeStyle = colour
    ctx.stroke()
    if (opt.onProgress && i % 64 === 0) {
      opt.onProgress(0.6 * (1 - i / wv.rings.length))
      await new Promise((r) => setTimeout(r, 0))
    }
  }
  ctx.restore()
  ctx.globalAlpha = 1
  if (border > 0) {
    // bare paper around the print
    const paper = (PAPERS[st.paper] ?? PAPERS.warm).hex
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, W, border); ctx.fillRect(0, H - border, W, border)
    ctx.fillRect(0, 0, border, H); ctx.fillRect(W - border, 0, border, H)
  }
  // grain: a fine, seeded speckle, lighter and darker, over ground and lines
  if (st.grain > 0) {
    const img = ctx.getImageData(0, 0, W, H)
    const d = img.data
    let rs = hash(`${comp.seed}/${comp.algorithm}/grain`) | 1
    const amp = 30 * st.grain
    for (let j = 0; j < d.length; j += 4) {
      rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5
      const n = ((rs >>> 0) / 4294967296 - 0.5) * amp
      d[j] += n; d[j + 1] += n; d[j + 2] += n
      if (opt.onProgress && j % (W * 4 * 512) === 0) {
        opt.onProgress(0.6 + 0.4 * (j / d.length))
        await new Promise((r) => setTimeout(r, 0))
      }
    }
    ctx.putImageData(img, 0, 0)
  }
  if (st.text && opt.meta) drawText(ctx, comp, mm, opt.meta)
  opt.onProgress?.(1)
  return canvas
}

// English words when no translation is passed (tests, SVG without a page)
const EN = {
  "poster.albums": { one: "{n} album", other: "{n} albums" },
  "poster.tracks": { one: "{n} track", other: "{n} tracks" },
  "poster.songs": { one: "{n} song", other: "{n} songs" },
  "poster.genres": { one: "{n} genre current", other: "{n} genre currents" },
  "poster.seed": "Seed {seed}",
  "unit.hm": "{h} h {m} min",
  "unit.m": "{m} min",
  "form.field": "Field", "form.waves": "Waves", "form.auto": "Marbling", "form.flow": "Flow", "form.rings": "Interference", "form.cloud": "Diffusion",
}
const defaultTr = makeTr("en", EN)

export function hoursAndMinutes(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`
}

/** The reading key: set apart, readable at arm's length, never an infographic. */
export function posterText(comp, tr = defaultTr) {
  const { month, stats, seed, algorithm, settings } = comp
  // what the poster is made of: albums, songs, currents of a genre
  const count = (k) => month.albums.filter((a) => (a.kind ?? "album") === k).length
  const line1 = []
  if (count("album") || !month.albums.length) line1.push(tr.t("poster.albums", { n: count("album") }))
  if (count("song")) line1.push(tr.t("poster.songs", { n: count("song") }))
  if (count("genre")) line1.push(tr.t("poster.genres", { n: count("genre") }))
  const albumTracks = month.albums.filter((a) => (a.kind ?? "album") === "album").reduce((s, a) => s + (a.tracks || 0), 0)
  if (count("album") && albumTracks) line1.push(tr.t("poster.tracks", { n: albumTracks }))
  // a genre's pulse is a reading, not anyone's listening: no hours on its key
  const heard = count("genre") ? month.albums.filter((a) => a.kind !== "genre").reduce((s, a) => s + (a.minutes || 0), 0) : stats.minutes
  if (heard) line1.push(tr.duration(heard))
  return {
    month: tr.month(month.month),
    year: String(month.year),
    edition: `${month.year}·${String(month.month).padStart(2, "0")}`,
    line1: line1.join(" · "),
    line2: `${tr.t("poster.seed", { seed })} · ${tr.t(`form.${settings.family}`)} · v${algorithm}`,
    albums: month.albums.map((a, i) => `${String(i + 1).padStart(2, "0")}  ${a.title}${a.artist ? ` — ${a.artist}` : ""}`),
  }
}

/** The layout of the key, in millimetres: shared by the raster and the SVG. */
export const TYPE = {
  margin: 12,
  small: 4.2, // key and album list: about 12 pt, legible on A3 at a step back
  leading: 6,
  month: 21,
  year: 9,
  monthToYear: 16, // month baseline above the year baseline: no collision, even with descenders
}

function drawText(ctx, comp, mm, meta) {
  const t = posterText(comp, meta.tr ?? defaultTr)
  // a poster for the public gallery carries no listening data: no albums, no
  // counts; and no month unless the author chose to show the period
  if (meta.publish) {
    t.albums = []
    t.line1 = ""
    if (!meta.period) t.month = t.year = t.edition = ""
  }
  const T = TYPE
  const m = T.margin * mm
  const W = comp.sheet.w * mm, H = comp.sheet.h * mm
  const ink = comp.look?.text ?? "#181614"
  ctx.save()
  ctx.fillStyle = ink
  ctx.globalAlpha = 0.92
  ctx.textBaseline = "alphabetic"
  // display: month, and the year below it with air between, bottom left
  ctx.font = `400 ${T.month * mm}px ${meta.display}`
  ctx.fillText(t.month, m - 0.06 * T.month * mm, H - m - T.monthToYear * mm)
  ctx.font = `400 ${T.year * mm}px ${meta.display}`
  ctx.fillText(t.year, m - 0.04 * T.year * mm, H - m)
  // key, bottom right
  ctx.font = `500 ${T.small * mm}px ${meta.text}`
  ctx.textAlign = "right"
  ctx.fillText(t.line1.toUpperCase(), W - m, H - m - T.leading * mm)
  ctx.font = `400 ${T.small * mm}px ${meta.text}`
  ctx.globalAlpha = 0.6
  ctx.fillText(t.line2.toUpperCase(), W - m, H - m)
  // edition and albums, top
  ctx.textAlign = "left"
  ctx.font = `500 ${T.small * mm}px ${meta.text}`
  ctx.globalAlpha = 0.85
  ctx.fillText(t.edition, m, m + T.small * mm)
  ctx.textAlign = "right"
  ctx.font = `400 ${T.small * mm}px ${meta.text}`
  t.albums.slice(0, 8).forEach((line, i) => ctx.fillText(line, W - m, m + T.small * mm + i * T.leading * mm))
  ctx.restore()
}

/** Vector export: the ink polygons and the key, without paper texture. */
export function posterSvg(comp, meta) {
  const { w, h } = comp.sheet
  const paper = (PAPERS[comp.settings.paper] ?? PAPERS.warm).hex
  const t = posterText(comp, meta.tr ?? defaultTr)
  const f = (v) => v.toFixed(2)
  const ground = comp.kind === "waves" ? comp.waves.ground : comp.kind === "field" ? comp.field.ground : paper
  const paths = comp.kind === "field"
    ? `<g style="mix-blend-mode:${comp.field.blend}" fill="none" stroke-linecap="round" stroke-linejoin="round">\n` + comp.field.lines.map(({ pts, colour, width, alpha }) => {
        let d = `M${f(pts[0])} ${f(pts[1])}`
        for (let i = 2; i < pts.length; i += 2) d += `L${f(pts[i])} ${f(pts[i + 1])}`
        return `<path d="${d}" stroke="${colour}" stroke-width="${f(width)}" stroke-opacity="${alpha.toFixed(2)}"/>`
      }).join("\n") + "\n</g>"
    : comp.kind === "waves"
    ? comp.waves.rings.slice().reverse().map(({ pts, colour }) => {
        let d = `M${f(pts[0])} ${f(pts[1])}`
        for (let i = 2; i < pts.length; i += 2) d += `L${f(pts[i])} ${f(pts[i + 1])}`
        return `<path d="${d}Z" fill="none" stroke="${colour}" stroke-width="${f(comp.waves.lineMm)}" stroke-opacity="0.92"/>`
      }).join("\n")
    : comp.surface.inks
    .map((ink) => {
      const p = ink.pts
      let d = `M${f(p[0])} ${f(p[1])}`
      for (let i = 2; i < p.length; i += 2) d += `L${f(p[i])} ${f(p[i + 1])}`
      return `<path d="${d}Z" fill="${ink.clear ? paper : ink.color}"/>`
    })
    .join("\n")
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
  const b = +comp.settings.border || 0
  const T = TYPE, M = T.margin
  const text = comp.settings.text
    ? `<g fill="${comp.look?.text ?? "#181614"}" font-family="${meta.textFamily}">
<text x="${f(M - 0.06 * T.month)}" y="${h - M - T.monthToYear}" font-family="${meta.displayFamily}" font-weight="400" font-size="${T.month}">${t.month}</text>
<text x="${f(M - 0.04 * T.year)}" y="${h - M}" font-family="${meta.displayFamily}" font-weight="400" font-size="${T.year}">${t.year}</text>
<text x="${w - M}" y="${f(h - M - T.leading)}" font-size="${T.small}" font-weight="500" text-anchor="end">${esc(t.line1.toUpperCase())}</text>
<text x="${w - M}" y="${h - M}" font-size="${T.small}" text-anchor="end" fill-opacity="0.6">${esc(t.line2.toUpperCase())}</text>
<text x="${M}" y="${f(M + T.small)}" font-size="${T.small}" font-weight="500">${t.edition}</text>
${t.albums.slice(0, 8).map((l, i) => `<text x="${w - M}" y="${f(M + T.small + i * T.leading)}" font-size="${T.small}" text-anchor="end">${esc(l)}</text>`).join("\n")}
</g>`
    : ""
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
<!-- album-poster ${comp.algorithm} · seed ${comp.seed} · ${t.edition} -->
<rect width="${w}" height="${h}" fill="${paper}"/>
<rect x="${b}" y="${b}" width="${w - 2 * b}" height="${h - 2 * b}" fill="${ground}"/>
<clipPath id="sheet"><rect x="${b}" y="${b}" width="${w - 2 * b}" height="${h - 2 * b}"/></clipPath>
<g clip-path="url(#sheet)">
${paths}
</g>
${text}
</svg>
`
}

/**
 * The blueprint: how the data built this poster, drawn as thin white lines
 * over it (after the GenCup diagram). SVG in poster millimetres.
 */
export function blueprintSvg(comp, { labels = false, t = (k, v) => (k === "bp.week" ? `WEEK ${v.n}` : "DAY 1") } = {}) {
  const { w, h } = comp.sheet
  const bp = comp.blueprint
  const f = (v) => (+v).toFixed(1)
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;")
  const out = []
  if (bp.grid) {
    const g = bp.grid
    for (let c = 0; c <= g.cols; c++) out.push(`<line x1="${f(g.x0 + c * g.cw)}" y1="${f(g.y0)}" x2="${f(g.x0 + c * g.cw)}" y2="${f(g.y0 + g.rows * g.ch)}" class="bp-grid"/>`)
    for (let r = 0; r <= g.rows; r++) out.push(`<line x1="${f(g.x0)}" y1="${f(g.y0 + r * g.ch)}" x2="${f(g.x0 + g.cols * g.cw)}" y2="${f(g.y0 + r * g.ch)}" class="bp-grid"/>`)
    const first = comp.month.firstWeekday
    for (let d = 1; d <= comp.month.daysInMonth; d++) {
      const i = first + d - 1
      out.push(`<text x="${f(g.x0 + (i % 7) * g.cw + 1.6)}" y="${f(g.y0 + Math.floor(i / 7) * g.ch + 4.2)}" class="bp-day">${d}</text>`)
    }
  }
  // waves: the loop where each week begins, and the days of the favourites
  if (bp.contours) {
    for (const wk of bp.contours.weeks) {
      const p = wk.pts
      let d = `M${f(p[0])} ${f(p[1])}`
      for (let i = 2; i < p.length; i += 2) d += `L${f(p[i])} ${f(p[i + 1])}`
      out.push(`<path d="${d}Z" class="bp-line"/>`)
      out.push(`<text x="${f(p[0] + 2)}" y="${f(p[1] - 1.5)}" class="bp-day">${t("bp.week", { n: wk.week })}</text>`)
    }
    const [cx, cy] = bp.contours.centre
    out.push(`<g class="bp-drop"><line x1="${f(cx - 2)}" y1="${f(cy)}" x2="${f(cx + 2)}" y2="${f(cy)}"/><line x1="${f(cx)}" y1="${f(cy - 2)}" x2="${f(cx)}" y2="${f(cy + 2)}"/></g>`)
    out.push(`<text x="${f(cx + 3)}" y="${f(cy - 3)}" class="bp-day">${t("bp.day1")}</text>`)
  }
  // album lines: dashed strokes in the direction each album combs
  for (const a of bp.albums) {
    for (const wk of a.lines) {
      const [mx, my] = wk.dir
      for (const [x, y] of wk.through) {
        const L = 46
        out.push(`<line x1="${f(x - mx * L)}" y1="${f(y - my * L)}" x2="${f(x + mx * L)}" y2="${f(y + my * L)}" class="bp-line"/>`)
      }
    }
  }
  for (const d of bp.drops) out.push(`<g class="bp-drop"><line x1="${f(d.x - 1.6)}" y1="${f(d.y)}" x2="${f(d.x + 1.6)}" y2="${f(d.y)}"/><line x1="${f(d.x)}" y1="${f(d.y - 1.6)}" x2="${f(d.x)}" y2="${f(d.y + 1.6)}"/><circle cx="${f(d.x)}" cy="${f(d.y)}" r="1"/></g>`)
  for (const s of bp.seams) {
    if (s.kind === "seam") out.push(`<line x1="${f(s.x - s.dir[0] * 14)}" y1="${f(s.y - s.dir[1] * 14)}" x2="${f(s.x + s.dir[0] * 14)}" y2="${f(s.y + s.dir[1] * 14)}" class="bp-seam"/>`)
    else out.push(`<circle cx="${f(s.x)}" cy="${f(s.y)}" r="${f(Math.min(s.r, 30))}" class="bp-merge"/>`)
  }
  for (const g of bp.goals) {
    out.push(`<circle cx="${f(g.x)}" cy="${f(g.y)}" r="${f(Math.min(g.r, 26))}" class="bp-field"/><circle cx="${f(g.x)}" cy="${f(g.y)}" r="1.1" class="bp-goal"/>`)
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, R = Math.min(g.r, 26) + 5
      const x = g.x + Math.cos(a) * R, y = g.y + Math.sin(a) * R
      out.push(`<line x1="${f(x)}" y1="${f(y)}" x2="${f(x - Math.cos(a) * 3)}" y2="${f(y - Math.sin(a) * 3)}" class="bp-arrow"/>`)
    }
  }
  // callouts outside the sheet, with leader lines, like the GenCup diagram
  const PAD = 118
  if (labels) {
    const calls = []
    bp.albums.slice(0, 4).forEach((a, i) => {
      const first = a.lines[0]?.through[0]
      if (!first) return
      const side = a.side === "right" || a.side.includes("right") ? "right" : a.side === "left" || a.side.includes("left") ? "left" : i % 2 ? "right" : "left"
      calls.push({ side, x: first[0], y: first[1], text: [`${a.title.toUpperCase()}`, "LINES"] })
    })
    const g0 = bp.goals[0]
    if (g0) calls.push({ side: "right", x: g0.x, y: g0.y, text: ["GOAL", "GRAVITY FIELD"] })
    const s0 = bp.seams[0]
    if (s0) calls.push({ side: "left", x: s0.x, y: s0.y, text: s0.kind === "seam" ? ["SEAM", "COVERS THAT CONTRAST"] : ["MERGE", "COVERS THAT AGREE"] })
    if (bp.grid) {
      const g = bp.grid
      calls.push({ side: "left", x: g.x0 + g.cw * 0.5, y: g.y0 + (g.rows - 0.5) * g.ch, text: ["EACH CELL", "IS A DAY"] })
    }
    for (const side of ["left", "right"]) {
      const list = calls.filter((c) => c.side === side).sort((p, q) => p.y - q.y)
      let last = -Infinity
      for (const c of list) {
        const ly = Math.max(c.y, last + 22)
        last = ly
        const ex = side === "left" ? -8 : w + 8
        const tx = side === "left" ? -12 : w + 12
        out.push(`<polyline points="${f(c.x)},${f(c.y)} ${f(side === "left" ? Math.min(c.x, 0) : Math.max(c.x, w))},${f(ly)} ${f(ex)},${f(ly)}" class="bp-leader"/>`)
        c.text.forEach((t, k) => out.push(`<text x="${f(tx)}" y="${f(ly + 1.8 + k * 6.4)}" text-anchor="${side === "left" ? "end" : "start"}" class="bp-label">${esc(t)}</text>`))
      }
    }
  }
  const box = labels ? `${-PAD} 0 ${w + 2 * PAD} ${h}` : `0 0 ${w} ${h}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" class="blueprint${labels ? " with-labels" : ""}" aria-hidden="true" overflow="visible">
<style>
.blueprint line, .blueprint circle, .blueprint polyline, .blueprint path { fill: none; stroke: currentColor; vector-effect: non-scaling-stroke; }
.bp-grid { stroke-opacity: .35; stroke-width: .8; }
.bp-line { stroke-dasharray: 3 2; stroke-opacity: .7; stroke-width: .8; }
.bp-drop line, .bp-drop circle { stroke-width: .9; }
.bp-field { stroke-width: 1.2; }
.bp-goal { fill: currentColor !important; stroke: none !important; }
.bp-arrow { stroke-width: .9; }
.bp-seam { stroke-width: 1.4; }
.bp-merge { stroke-dasharray: 1 2; stroke-width: .9; }
.bp-leader { stroke-width: .8; }
.bp-day { font: 3px ui-monospace, monospace; fill: currentColor; fill-opacity: .6; }
.bp-label { font: 400 5.4px ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: .2px; fill: currentColor; }
</style>
${out.join("\n")}
</svg>`
}
