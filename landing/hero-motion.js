// The opening poster, built in front of the visitor: five ways of building it
// besides the first one ("draw", in landing.js). Each is tied to one poster
// of the collection and is made of that poster's own geometry (the lines or
// loops the engine composed), so what is built is what is printed; at the
// end the finished print from the engine settles over the drawing.
//
//   rings   Waves   each loop is drawn round once, from day 1 at the centre
//                   to the last day outside, a pen tracing the ribbon
//   morph   Waves   every loop starts as a small circle and moves into its
//                   final lobed shape, inner loops first
//   radial  Field   the rings of the layers open from the centre, then an
//                   arm sweeps round the month and lines rise where it passes
//   layers  Field   one layer at a time: its guide is laid, then its lines
//                   flow along it, the next layer over it
//   pulse   Field   full-bleed guides cross the sheet, the days drop in, and
//                   the lines burst week by week, like a beat
//
// Everything is drawn incrementally (only what is new in each frame) or
// from a reduced copy of the geometry while it moves, then committed at full
// resolution, so the motion stays light on a phone. A motion is driven by
// time alone: step(t) then paint(ctx), t in milliseconds, increasing.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const easeOut = (x) => 1 - (1 - x) ** 3
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
const easeOutQuint = (x) => 1 - (1 - x) ** 5
const prog = (t, at, dur) => clamp((t - at) / dur)
const jitter = (i, span) => ((((i + 1) * 2654435761) >>> 0) / 4294967296) * span

function layer(W, H) {
  const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H })
  return { c, g: c.getContext("2d") }
}

/** the lines of a Field poster grow from where they start, a little each frame */
function grower(F, mm, ink) {
  const g = ink.g
  return (plan, t) => {
    g.globalCompositeOperation = F.blend
    g.lineCap = "butt"
    g.lineJoin = "round"
    for (const p of plan) {
      if (t < p.at || p.done) continue
      const k = p.ease(Math.min(1, (t - p.at) / p.dur))
      const n = p.n
      const lo = p.forward ? 0 : Math.round(p.src - k * p.src)
      const hi = p.forward ? Math.round(k * (n - 1)) : Math.round(p.src + k * (n - 1 - p.src))
      const { pts, colour, width, alpha } = p.ln
      g.strokeStyle = colour
      g.globalAlpha = alpha
      g.lineWidth = Math.max(0.6, width * mm)
      g.beginPath()
      if (lo < p.lo) {
        g.moveTo(pts[p.lo * 2] * mm, pts[p.lo * 2 + 1] * mm)
        for (let i = p.lo - 1; i >= lo; i--) g.lineTo(pts[i * 2] * mm, pts[i * 2 + 1] * mm)
      }
      if (hi > p.hi) {
        g.moveTo(pts[p.hi * 2] * mm, pts[p.hi * 2 + 1] * mm)
        for (let i = p.hi + 1; i <= hi; i++) g.lineTo(pts[i * 2] * mm, pts[i * 2 + 1] * mm)
      }
      g.stroke()
      p.lo = lo
      p.hi = hi
      if (lo === 0 && hi === n - 1) p.done = true
    }
    g.globalAlpha = 1
    g.globalCompositeOperation = "source-over"
  }
}
const planOf = (ln, at, dur, { forward = false, ease = easeOut } = {}) => {
  const n = ln.pts.length / 2
  const src = forward ? 0 : Math.min(n - 1, Math.max(0, Math.round(ln.src ?? 0)))
  return { ln, n, src, lo: src, hi: src, at, dur, forward, ease, done: false }
}

/** one closed loop of a Waves poster, from sample a to b, with a stride */
function loopPath(g, pts, mm, b = pts.length / 2, stride = 1, close = true) {
  g.beginPath()
  g.moveTo(pts[0] * mm, pts[1] * mm)
  for (let s = stride; s < b; s += stride) g.lineTo(pts[2 * s] * mm, pts[2 * s + 1] * mm)
  if (close) g.closePath()
}

// ── Waves: the pen goes round each loop ─────────────────────────────────────
function rings(comp, W, H) {
  const wv = comp.waves, mm = W / comp.sheet.w
  const ink = layer(W, H), live = layer(W, H)
  const N = wv.rings.length, S = wv.rings[0]?.pts.length / 2 || 360
  const lw = Math.max(0.75, wv.lineMm * mm)
  const START = 300, SPREAD = 3700, DUR = 760
  const at = (i) => START + (N === 1 ? 0 : i / (N - 1)) * SPREAD
  const done = new Uint8Array(N)
  let next = 0, tip = null
  const step = (t) => {
    live.g.clearRect(0, 0, W, H)
    tip = null
    for (const g of [ink.g, live.g]) { g.lineWidth = lw; g.lineJoin = "round" }
    // loops finished in this frame go under the ones already laid: the inner
    // loops stay on top, as in the print
    ink.g.globalCompositeOperation = "destination-over"
    ink.g.globalAlpha = 0.92
    for (let i = next; i < N && t >= at(i); i++) {
      const k = prog(t, at(i), DUR)
      const r = wv.rings[i]
      if (k >= 1) {
        if (!done[i]) { done[i] = 1; ink.g.strokeStyle = r.colour; loopPath(ink.g, r.pts, mm); ink.g.stroke() }
        if (i === next) next++
        continue
      }
      const b = Math.max(2, Math.round(easeInOut(k) * S))
      live.g.globalAlpha = 0.92
      live.g.strokeStyle = r.colour
      loopPath(live.g, r.pts, mm, b, 1, false)
      live.g.stroke()
      tip = [r.pts[2 * (b - 1)] * mm, r.pts[2 * (b - 1) + 1] * mm]
    }
    ink.g.globalCompositeOperation = "source-over"
  }
  const dot = Math.max(2, W / 360)
  const paint = (g) => {
    g.fillStyle = wv.ground
    g.fillRect(0, 0, W, H)
    g.drawImage(live.c, 0, 0)
    g.drawImage(ink.c, 0, 0)
    if (tip) { g.fillStyle = wv.textOnGround; g.globalAlpha = 0.85; g.beginPath(); g.arc(tip[0], tip[1], dot, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1 }
  }
  return { duration: START + SPREAD + DUR, step, paint }
}

// ── Waves: circles that move into their shape ───────────────────────────────
function morph(comp, W, H) {
  const wv = comp.waves, mm = W / comp.sheet.w
  const ink = layer(W, H), live = layer(W, H)
  const N = wv.rings.length, S = wv.rings[0]?.pts.length / 2 || 360
  const lw = Math.max(0.75, wv.lineMm * mm)
  const [cx, cy] = wv.blueprint?.centre ?? [comp.sheet.w / 2, comp.sheet.h * 0.44]
  const STRIDE = 3, START = 250, SPREAD = 2300, DUR = 1500
  const at = (i) => START + (N === 1 ? 0 : i / (N - 1)) * SPREAD
  // each loop's mean radius, for its starting circle
  const radius = wv.rings.map((r) => { let s = 0; for (let k = 0; k < S; k++) s += Math.hypot(r.pts[2 * k] - cx, r.pts[2 * k + 1] - cy); return s / S })
  const done = new Uint8Array(N)
  let next = 0
  const step = (t) => {
    live.g.clearRect(0, 0, W, H)
    for (const g of [ink.g, live.g]) { g.lineWidth = lw; g.lineJoin = "round" }
    ink.g.globalCompositeOperation = "destination-over"
    ink.g.globalAlpha = 0.92
    // outer loops first on the live layer, so the inner ones lie on top
    const moving = []
    for (let i = next; i < N && t >= at(i); i++) {
      const k = prog(t, at(i), DUR)
      const r = wv.rings[i]
      if (k >= 1) {
        if (!done[i]) { done[i] = 1; ink.g.strokeStyle = r.colour; loopPath(ink.g, r.pts, mm); ink.g.stroke() }
        if (i === next) next++
        continue
      }
      moving.push([i, k])
    }
    for (let m = moving.length - 1; m >= 0; m--) {
      const [i, k] = moving[m]
      const e = easeInOut(k), r = wv.rings[i]
      const r0 = radius[i] * 0.22, turn = (1 - e) * 0.9
      live.g.globalAlpha = 0.92 * clamp(k * 2.2)
      live.g.strokeStyle = r.colour
      live.g.beginPath()
      for (let s = 0; s < S; s += STRIDE) {
        const th = (s / S) * Math.PI * 2 + turn
        const qx = cx + r0 * Math.cos(th), qy = cy + r0 * Math.sin(th)
        const x = qx + (r.pts[2 * s] - qx) * e, y = qy + (r.pts[2 * s + 1] - qy) * e
        s ? live.g.lineTo(x * mm, y * mm) : live.g.moveTo(x * mm, y * mm)
      }
      live.g.closePath()
      live.g.stroke()
    }
    ink.g.globalCompositeOperation = "source-over"
  }
  const paint = (g) => {
    g.fillStyle = wv.ground
    g.fillRect(0, 0, W, H)
    g.drawImage(live.c, 0, 0)
    g.drawImage(ink.c, 0, 0)
  }
  return { duration: START + SPREAD + DUR, step, paint }
}

// ── Field, radial: rings open, an arm sweeps round the month ─────────────────
function radial(comp, W, H) {
  const F = comp.field, L = F.layout, mm = W / comp.sheet.w
  const ink = layer(W, H), over = layer(W, H)
  const grow = grower(F, mm, ink)
  const n = Math.max(1, F.listening?.albums?.length ?? 1)
  const SWEEP_AT = 1000, SWEEP = 3000
  const angleOf = (x, y) => {
    let a = Math.atan2(y - L.cy, x - L.cx) - L.a0
    a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    return clamp(a / L.sweep)
  }
  const plan = F.lines.map((ln, i) => {
    const s = Math.round(ln.src ?? 0)
    const f = angleOf(ln.pts[2 * s], ln.pts[2 * s + 1])
    return planOf(ln, SWEEP_AT + f * SWEEP + jitter(i, 160), Math.min(1900, 650 + (ln.pts.length / 2) * 5))
  })
  const end = Math.max(...plan.map((p) => p.at + p.dur))
  const events = F.events.map((e) => ({ e, at: SWEEP_AT + angleOf(e.x, e.y) * SWEEP }))
  const ink2 = F.textOnGround
  const step = (t) => {
    grow(plan, t)
    const g = over.g
    g.clearRect(0, 0, W, H)
    const fade = 1 - prog(t, end - 900, 900)
    if (fade <= 0) return
    g.strokeStyle = ink2
    g.fillStyle = ink2
    g.lineWidth = Math.max(0.75, W / 1400)
    // the rings of the layers open from the centre
    for (let k = 0; k <= n; k++) {
      const R = (L.r0 + ((L.r1 - L.r0) * k) / n) * mm
      const e = easeOutQuint(prog(t, 150 + k * 140, 900))
      if (!e) continue
      g.globalAlpha = 0.28 * fade
      g.beginPath(); g.arc(L.cx * mm, L.cy * mm, R * e, 0, Math.PI * 2); g.stroke()
    }
    // the arm: where the month is being drawn now
    const a = prog(t, SWEEP_AT, SWEEP)
    if (a > 0 && a < 1) {
      const ang = L.a0 + a * L.sweep
      g.globalAlpha = 0.7 * fade
      g.beginPath()
      g.moveTo((L.cx + Math.cos(ang) * L.r0 * 0.5) * mm, (L.cy + Math.sin(ang) * L.r0 * 0.5) * mm)
      g.lineTo((L.cx + Math.cos(ang) * L.r1 * 1.12) * mm, (L.cy + Math.sin(ang) * L.r1 * 1.12) * mm)
      g.stroke()
      g.beginPath(); g.arc((L.cx + Math.cos(ang) * L.r1 * 1.12) * mm, (L.cy + Math.sin(ang) * L.r1 * 1.12) * mm, Math.max(2, W / 380), 0, Math.PI * 2); g.fill()
    }
    // each listening day, ringed as the arm passes it
    for (const { e, at } of events) {
      const k = easeOut(prog(t, at, 500))
      if (!k) continue
      g.globalAlpha = 0.8 * k * fade
      g.beginPath(); g.arc(e.x * mm, e.y * mm, (0.8 + 2.6 * Math.sqrt(e.w)) * mm * (0.4 + 0.6 * k), 0, Math.PI * 2); g.stroke()
    }
    g.globalAlpha = 1
  }
  const paint = (g) => {
    g.fillStyle = F.ground
    g.fillRect(0, 0, W, H)
    g.drawImage(ink.c, 0, 0)
    g.drawImage(over.c, 0, 0)
  }
  return { duration: end, step, paint }
}

// ── Field: one layer at a time ──────────────────────────────────────────────
function layers(comp, W, H, layoutPoint, PLOT) {
  const F = comp.field, mm = W / comp.sheet.w
  const ink = layer(W, H), over = layer(W, H)
  const grow = grower(F, mm, ink)
  const n = Math.max(1, F.listening?.albums?.length ?? 1)
  const G = F.grid
  const firstCol = Math.min(...F.events.map((e) => e.col)), lastCol = Math.max(...F.events.map((e) => e.col), firstCol + 1)
  const when = (col) => (col - firstCol) / (lastCol - firstCol || 1)
  const STEP = 1250
  const albumAt = (k) => 350 + k * STEP
  const plan = F.lines.map((ln, i) => planOf(ln, albumAt(ln.album ?? 0) + 350 + when(ln.col) * 1000 + jitter(i, 200), Math.min(1700, 450 + (ln.pts.length / 2) * 4), { forward: true, ease: easeInOut }))
  const end = Math.max(...plan.map((p) => p.at + p.dur))
  const P = (u, v) => (F.layout && F.layout.kind !== "drift" ? layoutPoint(F.layout, u, v) : [u, v])
  const rowV = (k) => G.y0 + ((k + 0.5) * (G.y1 - G.y0)) / n
  const events = F.events.map((e) => ({ e, at: albumAt(e.album.rank) + 350 + when(e.col) * 1000 }))
  const step = (t) => {
    grow(plan, t)
    const g = over.g
    g.clearRect(0, 0, W, H)
    const fade = 1 - prog(t, end - 900, 900)
    if (fade <= 0) return
    g.strokeStyle = F.textOnGround
    g.fillStyle = F.textOnGround
    g.lineWidth = Math.max(0.75, W / 1400)
    for (let k = 0; k < n; k++) {
      // the layer's guide is laid along time, then fades as the next arrives
      const e = easeInOut(prog(t, albumAt(k), 900))
      if (!e) continue
      const life = 1 - 0.6 * prog(t, albumAt(k + 1), 700)
      const [x0, y0] = P(PLOT.x0, rowV(k)), [x1, y1] = P(PLOT.x0 + (PLOT.x1 - PLOT.x0) * e, rowV(k))
      g.globalAlpha = 0.5 * life * fade
      g.setLineDash([W / 160, W / 220])
      g.beginPath(); g.moveTo(x0 * mm, y0 * mm); g.lineTo(x1 * mm, y1 * mm); g.stroke()
      g.setLineDash([])
      g.beginPath(); g.arc(x1 * mm, y1 * mm, Math.max(2, W / 380), 0, Math.PI * 2); g.fill()
    }
    for (const { e, at } of events) {
      const k = easeOut(prog(t, at, 450))
      if (!k) continue
      g.globalAlpha = 0.75 * k * fade
      g.beginPath(); g.arc(e.x * mm, e.y * mm, (0.8 + 2.6 * Math.sqrt(e.w)) * mm * (0.4 + 0.6 * k), 0, Math.PI * 2); g.stroke()
    }
    g.globalAlpha = 1
  }
  const paint = (g) => {
    g.fillStyle = F.ground
    g.fillRect(0, 0, W, H)
    g.drawImage(ink.c, 0, 0)
    g.drawImage(over.c, 0, 0)
  }
  return { duration: end, step, paint }
}

// ── Field, drift: guides cross the sheet, then the weeks burst ───────────────
function pulse(comp, W, H) {
  const F = comp.field, mm = W / comp.sheet.w
  const ink = layer(W, H), over = layer(W, H)
  const grow = grower(F, mm, ink)
  const G = F.grid
  const n = Math.max(1, G.rows)
  const colX = (c) => G.x0 + ((c + 0.5) * (G.x1 - G.x0)) / G.cols
  const rowY = (r) => G.y0 + ((r + 0.5) * (G.y1 - G.y0)) / n
  const BEAT = 640, FIRST = 1500
  const weekOf = (col) => Math.floor(Math.max(0, col) / 7)
  // heavier lines leave first within their beat
  const plan = F.lines.map((ln, i) => planOf(ln, FIRST + weekOf(ln.col) * BEAT + (1 - (ln.alpha - 0.18) / 0.6) * 180 + jitter(i, 90), Math.min(1250, 380 + (ln.pts.length / 2) * 3), { ease: easeOutQuint }))
  const end = Math.max(...plan.map((p) => p.at + p.dur))
  const days = [...new Set(F.events.map((e) => e.col))].sort((a, b) => a - b)
  const step = (t) => {
    grow(plan, t)
    const g = over.g
    g.clearRect(0, 0, W, H)
    const fade = 1 - prog(t, end - 900, 900)
    if (fade <= 0) return
    g.strokeStyle = F.textOnGround
    g.fillStyle = F.textOnGround
    g.lineWidth = Math.max(0.75, W / 1500)
    // the layers: full-bleed lines shooting across the sheet
    for (let r = 0; r < n; r++) {
      const e = easeOutQuint(prog(t, 150 + r * 170, 750))
      if (!e) continue
      g.globalAlpha = 0.34 * fade
      const y = rowY(r) * mm
      g.beginPath(); g.moveTo(0, y); g.lineTo(W * e, y); g.stroke()
    }
    // the days heard: lines dropping through the whole sheet
    days.forEach((c, i) => {
      const e = easeOutQuint(prog(t, 450 + i * 28, 650))
      if (!e) return
      g.globalAlpha = (c % 7 === 0 ? 0.36 : 0.18) * fade
      const x = colX(c) * mm
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H * e); g.stroke()
    })
    // where a day crosses a layer, a listening event lights up
    for (const e of F.events) {
      const k = easeOut(prog(t, 900 + e.col * 18, 400))
      if (!k) continue
      const beat = prog(t, FIRST + weekOf(e.col) * BEAT, 380)
      g.globalAlpha = (0.85 - 0.45 * beat) * k * fade
      g.beginPath(); g.arc(e.x * mm, e.y * mm, (0.8 + 2.6 * Math.sqrt(e.w)) * mm * (0.4 + 0.6 * k + 0.5 * Math.sin(Math.PI * beat)), 0, Math.PI * 2); g.stroke()
    }
    g.globalAlpha = 1
  }
  const paint = (g) => {
    g.fillStyle = F.ground
    g.fillRect(0, 0, W, H)
    g.drawImage(ink.c, 0, 0)
    g.drawImage(over.c, 0, 0)
  }
  return { duration: end, step, paint }
}

export const MOTIONS = { rings, morph, radial, layers, pulse }

/**
 * @param {string} kind     one of MOTIONS
 * @param {object} comp     the composition (compose.js) of the poster
 * @param {number} W, H     pixels of the drawing
 * @param {{layoutPoint:Function, PLOT:object}} field  helpers from field.js
 */
export function createMotion(kind, comp, W, H, field = {}) {
  const make = MOTIONS[kind]
  if (!make) return null
  if ((kind === "rings" || kind === "morph") && comp.kind !== "waves") return null
  if (!(kind === "rings" || kind === "morph") && (comp.kind !== "field" || !comp.field?.lines.length)) return null
  return make(comp, W, H, field.layoutPoint, field.PLOT)
}
