// The marbling surface. Ink is a list of closed polygons floating on water;
// every gesture (a drop, a comb stroke, a vibration, a breath) is a
// displacement map applied to all of them. The maps are the ones used in
// mathematical marbling (Lu, Jaffer et al., "Mathematical Marbling", IEEE
// CG&A 2012): an ink drop pushes everything around it outward while keeping
// areas, which is what forms the rings of suminagashi.
//
// Units: poster millimetres (A3 portrait is 297 × 420). Geometry does not
// depend on the output resolution; only the renderer does.

export class Surface {
  /**
   * @param {number} w  sheet width
   * @param {number} h  sheet height
   * @param {number} seg longest edge kept between two vertices (resampling)
   */
  constructor(w, h, seg) {
    this.w = w
    this.h = h
    this.seg = seg
    /** @type {{pts:number[], color:string, clear:boolean, album:number, strong:boolean}[]} */
    this.inks = []
    this.ops = 0
  }

  get vertexCount() {
    let n = 0
    for (const k of this.inks) n += k.pts.length / 2
    return n
  }

  _map(f) {
    for (const ink of this.inks) {
      const p = ink.pts
      for (let i = 0; i < p.length; i += 2) f(p, i)
    }
    this.ops++
    this._resample()
  }

  // Edges stretched past `seg` get new vertices, so curves stay smooth. Ink
  // pushed far off the sheet is dropped: later gestures only move it further.
  _resample() {
    const { seg, w, h } = this
    const pad = Math.max(w, h) * 0.6
    this.inks = this.inks.filter((ink) => {
      const p = ink.pts
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
      const out = []
      for (let i = 0; i < p.length; i += 2) {
        const x0 = p[i], y0 = p[i + 1]
        const j = (i + 2) % p.length
        const x1 = p[j], y1 = p[j + 1]
        out.push(x0, y0)
        const d = Math.hypot(x1 - x0, y1 - y0)
        if (d > seg) {
          const n = Math.ceil(d / seg)
          for (let k = 1; k < n; k++) out.push(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n)
        }
        if (x0 < minX) minX = x0
        if (x0 > maxX) maxX = x0
        if (y0 < minY) minY = y0
        if (y0 > maxY) maxY = y0
      }
      ink.pts = out
      return !(maxX < -pad || minX > w + pad || maxY < -pad || minY > h + pad)
    })
  }

  /** Ink (or clear surfactant, which opens a ring of bare water) dropped at c. */
  drop(cx, cy, r, ink) {
    const r2 = r * r
    this._map((p, i) => {
      const dx = p[i] - cx, dy = p[i + 1] - cy
      const d2 = dx * dx + dy * dy
      if (d2 < 1e-12) return
      const k = Math.sqrt(1 + r2 / d2)
      p[i] = cx + dx * k
      p[i + 1] = cy + dy * k
    })
    const n = Math.max(24, Math.min(720, Math.ceil((2 * Math.PI * r) / this.seg)))
    const pts = new Array(n * 2)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      pts[2 * k] = cx + r * Math.cos(a)
      pts[2 * k + 1] = cy + r * Math.sin(a)
    }
    this.inks.push({ ...ink, pts })
  }

  /** A comb tine drawn through point b in unit direction (mx,my): the water is
   *  dragged along the stroke, strongly near it and less with distance. */
  tine(bx, by, mx, my, z, lambda) {
    const nx = -my, ny = mx
    this._map((p, i) => {
      const d = Math.abs((p[i] - bx) * nx + (p[i + 1] - by) * ny)
      const s = z * Math.exp(-d / lambda)
      p[i] += s * mx
      p[i + 1] += s * my
    })
  }

  /** A standing ripple: a plane wave travelling along (ux,uy) shifts the
   *  surface sideways. Sums of these interfere like vibrating liquid. */
  wave(ux, uy, wavelength, amplitude, phase) {
    const nx = -uy, ny = ux
    const k = (Math.PI * 2) / wavelength
    this._map((p, i) => {
      const s = amplitude * Math.sin(k * (p[i] * ux + p[i + 1] * uy) + phase)
      p[i] += s * nx
      p[i + 1] += s * ny
    })
  }

  /** A breath or a fan: rotation around c that fades with distance. */
  vortex(cx, cy, angle, sigma) {
    const s2 = sigma * sigma
    this._map((p, i) => {
      const dx = p[i] - cx, dy = p[i + 1] - cy
      const a = angle * Math.exp(-(dx * dx + dy * dy) / s2)
      if (Math.abs(a) < 1e-6) return
      const c = Math.cos(a), s = Math.sin(a)
      p[i] = cx + dx * c - dy * s
      p[i + 1] = cy + dx * s + dy * c
    })
  }
}
