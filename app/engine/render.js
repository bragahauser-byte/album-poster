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
  const fam = { flow: 0.45, rings: 0.3, cloud: 1 }[st.family] ?? 0.45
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

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

export function hoursAndMinutes(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60)
  return h ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`
}

/** The reading key: small, set apart, never an infographic. */
export function posterText(comp) {
  const { month, stats, seed, algorithm, settings } = comp
  return {
    month: MONTHS[month.month - 1],
    year: String(month.year),
    edition: `${month.year}·${String(month.month).padStart(2, "0")}`,
    line1: `${stats.albums} ${stats.albums === 1 ? "album" : "albums"} · ${stats.tracks} tracks · ${hoursAndMinutes(stats.minutes)}`,
    line2: `Seed ${seed} · ${{ flow: "Flow", rings: "Interference", cloud: "Diffusion" }[settings.family] ?? ""} · v${algorithm}`,
    albums: month.albums.map((a, i) => `${String(i + 1).padStart(2, "0")}  ${a.title} — ${a.artist}`),
  }
}

function drawText(ctx, comp, mm, meta) {
  const t = posterText(comp)
  const m = 12 * mm // safe margin
  const W = comp.sheet.w * mm, H = comp.sheet.h * mm
  ctx.save()
  ctx.fillStyle = "rgba(24, 22, 20, 0.9)"
  ctx.textBaseline = "alphabetic"
  // display: month and year, bottom left
  ctx.font = `300 ${22 * mm}px ${meta.display}`
  ctx.fillText(t.month, m - 1.2 * mm, H - m - 6 * mm)
  ctx.font = `300 ${9 * mm}px ${meta.display}`
  ctx.fillText(t.year, m, H - m + 1.2 * mm)
  // key, bottom right
  ctx.font = `400 ${2.5 * mm}px ${meta.text}`
  ctx.textAlign = "right"
  ctx.fillText(t.line1.toUpperCase(), W - m, H - m - 4 * mm)
  ctx.fillStyle = "rgba(24, 22, 20, 0.55)"
  ctx.fillText(t.line2.toUpperCase(), W - m, H - m)
  // edition and albums, top
  ctx.textAlign = "left"
  ctx.fillStyle = "rgba(24, 22, 20, 0.8)"
  ctx.fillText(t.edition, m, m + 2.5 * mm)
  ctx.textAlign = "right"
  t.albums.slice(0, 8).forEach((line, i) => ctx.fillText(line, W - m, m + 2.5 * mm + i * 3.6 * mm))
  ctx.restore()
}

/** Vector export: the ink polygons and the key, without paper texture. */
export function posterSvg(comp, meta) {
  const { w, h } = comp.sheet
  const paper = (PAPERS[comp.settings.paper] ?? PAPERS.warm).hex
  const t = posterText(comp)
  const f = (v) => v.toFixed(2)
  const paths = comp.surface.inks
    .map((ink) => {
      const p = ink.pts
      let d = `M${f(p[0])} ${f(p[1])}`
      for (let i = 2; i < p.length; i += 2) d += `L${f(p[i])} ${f(p[i + 1])}`
      return `<path d="${d}Z" fill="${ink.clear ? paper : ink.color}"/>`
    })
    .join("\n")
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
  const b = +comp.settings.border || 0
  const text = comp.settings.text
    ? `<g fill="#181614" font-family="${meta.textFamily}">
<text x="10.8" y="${h - 18}" font-family="${meta.displayFamily}" font-weight="300" font-size="22">${t.month}</text>
<text x="12" y="${h - 10.8}" font-family="${meta.displayFamily}" font-weight="300" font-size="9">${t.year}</text>
<text x="${w - 12}" y="${h - 16}" font-size="2.5" text-anchor="end">${esc(t.line1.toUpperCase())}</text>
<text x="${w - 12}" y="${h - 12}" font-size="2.5" text-anchor="end" fill-opacity="0.55">${esc(t.line2.toUpperCase())}</text>
<text x="12" y="14.5" font-size="2.5">${t.edition}</text>
${t.albums.slice(0, 8).map((l, i) => `<text x="${w - 12}" y="${f(14.5 + i * 3.6)}" font-size="2.5" text-anchor="end">${esc(l)}</text>`).join("\n")}
</g>`
    : ""
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">
<!-- album-poster ${comp.algorithm} · seed ${comp.seed} · ${t.edition} -->
<rect width="${w}" height="${h}" fill="${paper}"/>
<clipPath id="sheet"><rect x="${b}" y="${b}" width="${w - 2 * b}" height="${h - 2 * b}"/></clipPath>
<g clip-path="url(#sheet)">
${paths}
</g>
${text}
</svg>
`
}
