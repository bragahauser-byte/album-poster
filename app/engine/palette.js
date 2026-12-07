// Colour: hex ↔ OKLab, and palette extraction from a cover the person
// provides. Extraction runs locally on downsampled pixels; the cover itself is
// never drawn on the poster and never stored, only its palette.
import { stream } from "./rng.js"

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

export function hexToRgb(hex) {
  const h = hex.replace("#", "")
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
}
export function rgbToHex([r, g, b]) {
  return "#" + [r, g, b].map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, "0")).join("").toUpperCase()
}

export function rgbToOklab([r, g, b]) {
  const R = lin(r), G = lin(g), B = lin(b)
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
export function oklabToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    gam(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gam(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gam(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/** chroma and lightness of a hex colour (OKLCh) */
export function describe(hex) {
  const [L, a, b] = rgbToOklab(hexToRgb(hex))
  return { L, C: Math.hypot(a, b), h: Math.atan2(b, a) }
}

/** Scales a colour's chroma by k in OKLab (k = 1 leaves it unchanged). */
export function saturate(hex, k) {
  const [L, a, b] = rgbToOklab(hexToRgb(hex))
  return rgbToHex(oklabToRgb([L, a * k, b * k]))
}

/**
 * k-means in OKLab over RGB pixels (Uint8ClampedArray RGBA), k-means++
 * seeding from a fixed stream: the same cover always gives the same palette.
 * Returns colours sorted by how much of the cover they cover.
 */
export function extractPalette(rgba, k = 5, iterations = 12) {
  const px = []
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue
    px.push(rgbToOklab([rgba[i] / 255, rgba[i + 1] / 255, rgba[i + 2] / 255]))
  }
  if (px.length === 0) return []
  const rng = stream("palette", px.length, px[0].join(","))
  const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2
  const centers = [px[Math.floor(rng.next() * px.length)]]
  while (centers.length < Math.min(k, px.length)) {
    const dist = px.map((p) => Math.min(...centers.map((c) => d2(p, c))))
    const total = dist.reduce((s, v) => s + v, 0)
    if (total === 0) break
    let t = rng.next() * total, i = 0
    while ((t -= dist[i]) > 0 && i < px.length - 1) i++
    centers.push(px[i])
  }
  let counts = []
  for (let it = 0; it < iterations; it++) {
    const sum = centers.map(() => [0, 0, 0])
    counts = centers.map(() => 0)
    for (const p of px) {
      let best = 0, bd = Infinity
      centers.forEach((c, j) => {
        const d = d2(p, c)
        if (d < bd) (bd = d), (best = j)
      })
      sum[best][0] += p[0]; sum[best][1] += p[1]; sum[best][2] += p[2]
      counts[best]++
    }
    centers.forEach((c, j) => {
      if (counts[j]) centers[j] = sum[j].map((v) => v / counts[j])
    })
  }
  return centers
    .map((c, j) => ({ hex: rgbToHex(oklabToRgb(c)), weight: counts[j] / px.length }))
    .filter((c) => c.weight > 0.01)
    .sort((a, b) => b.weight - a.weight)
}
