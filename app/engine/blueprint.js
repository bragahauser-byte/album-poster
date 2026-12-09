// The blueprint of a Field poster: how the data built it, drawn only with
// vectors (no picture of the poster, no cover, no image of any kind).
//
// It is drawn in the poster's own coordinates (A3, millimetres), so every
// mark sits exactly where the engine put it:
//   - the grid: columns are the days of the month (or one per album when
//     there are no dates), rows are the album layers;
//   - listening events: circles whose area follows the event's weight;
//   - repeated tracks: a second ring around the event that holds favourites;
//   - pigment sources: the album's colours as small bars at the row's start;
//   - attractor points: crosshair and field radius;
//   - flow field: a few traced streamlines (one per event);
//   - turbulence: the switches of leading album, as arcs between days;
//   - final composition: where the layers converge.
//
// Callouts sit in gutters left and right of the sheet. Each one is joined to
// its anchor by a leader that runs horizontally to the edge of the plot and
// then straight to its label. Labels on a side are sorted by the height of
// their anchors and never reorder, so no two leaders cross.

import { PLOT, layoutPoint } from "./field.js"

const f = (v) => (+v).toFixed(1)
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
export const GUTTER = 128

/**
 * @param {object} comp   a Field composition (compose.js, kind "field")
 * @param {{mode?:"overlay"|"callouts"|"numbers", t:(key:string, vars?:object)=>string, monthName?:string}} opt
 * @returns {{svg:string, items:{n:number, key:string, title:string, text:string}[]}}
 */
export function fieldBlueprint(comp, { mode = "callouts", t, monthName = "" } = {}) {
  const F = comp.field
  const G = F.grid
  const L = F.listening
  const { w, h } = comp.sheet
  const out = []
  const rows = G.rows
  const top = G.y0, bottom = G.y1

  // ── grid ────────────────────────────────────────────────────────────────
  // drawn in the plot's own coordinates; a layout other than drift turns it
  // onto the sheet (below), exactly as the engine placed the events
  const g0 = out.length
  const colW = (G.x1 - G.x0) / G.cols
  for (let c = 0; c <= G.cols; c++) {
    const x = G.x0 + c * colW
    // a stronger line every week (days mode)
    const week = G.mode === "days" && c > 0 && c < L.daysInMonth && c % 7 === 0
    out.push(`<line x1="${f(x)}" y1="${f(top)}" x2="${f(x)}" y2="${f(bottom)}" class="${week ? "bp-grid bp-week" : "bp-grid"}"/>`)
  }
  for (let r = 0; r <= rows; r++) {
    const y = top + (r * (bottom - top)) / Math.max(1, rows)
    out.push(`<line x1="${f(G.x0)}" y1="${f(y)}" x2="${f(G.x1)}" y2="${f(y)}" class="bp-grid"/>`)
  }
  // time axis: labels under the grid
  if (G.mode === "days") {
    for (let d = 1; d <= L.daysInMonth; d++) {
      if (d !== 1 && d % 7 !== 1 && d !== L.daysInMonth) continue
      out.push(`<text x="${f(G.colX[d - 1])}" y="${f(bottom + 6)}" text-anchor="middle" class="bp-tick">${d}</text>`)
    }
    if (G.undated) out.push(`<text x="${f(G.colX[G.cols - 1])}" y="${f(bottom + 6)}" text-anchor="middle" class="bp-tick">${esc(t("bp.undated"))}</text>`)
  } else {
    for (let c = 0; c < G.cols; c++) out.push(`<text x="${f(G.colX[c])}" y="${f(bottom + 6)}" text-anchor="middle" class="bp-tick">${String(c + 1).padStart(2, "0")}</text>`)
  }
  out.push(`<text x="${f(G.x1)}" y="${f(bottom + 13)}" text-anchor="end" class="bp-axis">${esc(G.mode === "days" ? t("bp.axisTime") : t("bp.axisAlbums"))} →</text>`)
  out.push(`<text x="${f(G.x0 - 3)}" y="${f(top - 4)}" text-anchor="start" class="bp-axis">↓ ${esc(t("bp.axisLayers"))}</text>`)

  // rows: number of the layer and its pigments
  L.albums.forEach((a, r) => {
    const y = G.rowY[r]
    out.push(`<text x="${f(G.x0 - 3)}" y="${f(y + 1.4)}" text-anchor="end" class="bp-tick">${String(r + 1).padStart(2, "0")}</text>`)
    const inks = F.inks[r] ?? []
    inks.forEach((hex, i) => out.push(`<rect x="${f(G.x0 + 1.2 + i * 2.4)}" y="${f(y - (bottom - top) / rows / 2 + 1.2)}" width="1.8" height="4" fill="${hex}" class="bp-ink"/>`))
  })

  placeGrid(out, g0, F.layout, G)

  // ── flow field: one traced line per event (a quiet sample) ─────────────
  const sample = []
  const seen = new Set()
  for (const ln of F.lines) {
    const k = `${ln.album}/${ln.col}`
    if (seen.has(k)) continue
    seen.add(k)
    sample.push(ln)
  }
  // since v0.5 a line may run on to the edge of the sheet and off it: the
  // diagram keeps only the part on the sheet, as the print does
  const on = (i) => p[i] >= 0 && p[i] <= w && p[i + 1] >= 0 && p[i + 1] <= h
  let p
  for (const ln of sample) {
    p = ln.pts
    let d = "", pen = false
    for (let i = 0; i < p.length; i += i ? 4 : 2) {
      if (!on(i)) { pen = false; continue }
      d += `${pen ? "L" : "M"}${f(p[i])} ${f(p[i + 1])}`
      pen = true
    }
    if (d) out.push(`<path d="${d}" class="bp-flow"/>`)
  }

  // ── turbulence: switches of the leading album, as arcs ──────────────────
  for (const c of F.crossings) {
    out.push(`<circle cx="${f(c.x)}" cy="${f(c.y)}" r="${f(Math.min(c.r, 16))}" class="bp-turb"/>`)
  }

  // ── events ──────────────────────────────────────────────────────────────
  const favAt = new Set(F.attractors.filter((a) => a.kind === "favourite").map((a) => `${f(a.x)},${f(a.y)}`))
  for (const e of F.events) {
    const r = 0.8 + 2.6 * Math.sqrt(e.w)
    out.push(`<circle cx="${f(e.x)}" cy="${f(e.y)}" r="${f(r)}" class="bp-event"/>`)
    if (favAt.has(`${f(e.x)},${f(e.y)}`)) out.push(`<circle cx="${f(e.x)}" cy="${f(e.y)}" r="${f(r + 1.8)}" class="bp-repeat"/>`)
  }

  // ── attractors ──────────────────────────────────────────────────────────
  for (const a of F.attractors) {
    out.push(`<circle cx="${f(a.x)}" cy="${f(a.y)}" r="${f(a.R)}" class="bp-field"/>`)
    out.push(`<line x1="${f(a.x - 3.5)}" y1="${f(a.y)}" x2="${f(a.x + 3.5)}" y2="${f(a.y)}" class="bp-attr"/><line x1="${f(a.x)}" y1="${f(a.y - 3.5)}" x2="${f(a.x)}" y2="${f(a.y + 3.5)}" class="bp-attr"/>`)
  }

  // ── final composition: where the layers gather ──────────────────────────
  const yc = (top + bottom) / 2
  const fin = out.length
  out.push(`<path d="M${f(G.x1 - 18)} ${f(top + 8)} L${f(G.x1)} ${f(yc)} L${f(G.x1 - 18)} ${f(bottom - 8)}" class="bp-final"/>`)
  placeGrid(out, fin, F.layout, G)
  const P = (u, v) => (F.layout && F.layout.kind !== "drift" ? layoutPoint(F.layout, u, v) : [u, v])

  // ── callouts ────────────────────────────────────────────────────────────
  const biggest = F.events.reduce((b, e) => (!b || e.w > b.w ? e : b), null)
  const fav = F.attractors.find((a) => a.kind === "favourite")
  // callouts anchored on the right half where the drawing allows, so the
  // leaders of both gutters stay short
  const midX = (G.x0 + G.x1) / 2
  const attr = F.attractors.reduce((b, a) => (!b || a.x > b.x ? a : b), null)
  const flowLine = sample.reduce((b, l) => (!b || l.pts.length > b.pts.length ? l : b), null)
  const flowMid = flowLine ? [flowLine.pts[(Math.floor(flowLine.pts.length / 4) * 2)], flowLine.pts[(Math.floor(flowLine.pts.length / 4) * 2) + 1]] : null
  const right = F.crossings.filter((c) => c.x >= midX)
  const turbAt = (right.length ? right : F.crossings).reduce((b, c) => (!b || c.s > b.s ? c : b), null)
  const T = F.turbulence
  const fmt = (v) => (v == null ? "—" : v.toFixed(2))
  const period = G.mode === "days" ? t("bp.periodDays", { month: monthName, days: L.daysInMonth }) : t("bp.periodAlbums", { month: monthName })
  const items = [
    { key: "period", at: P((G.x0 + G.x1) / 2, bottom + 2), text: period },
    { key: "layers", at: P(G.x0, G.rowY[0] ?? top), text: t("bp.layersText", { n: rows }) },
    biggest && { key: "events", at: [biggest.x, biggest.y], text: t("bp.eventsText", { n: F.events.length }) },
    fav && { key: "repeated", at: [fav.x, fav.y + 3], text: t("bp.repeatedText", { n: L.albums.reduce((s, a) => s + a.favorites.length, 0) }) },
    rows && { key: "pigments", at: P(G.x0 + 2, (G.rowY[rows - 1] ?? top) - (bottom - top) / rows / 2 + 3), text: t("bp.pigmentsText") },
    attr && { key: "attractors", at: [attr.x + attr.R * 0.7, attr.y - attr.R * 0.7], text: t("bp.attractorsText", { n: F.attractors.length }) },
    flowMid && { key: "flow", at: flowMid, text: t("bp.flowText") },
    { key: "turbulence", at: turbAt ? [turbAt.x, turbAt.y] : P((G.x0 + G.x1) / 2, yc), text: t("bp.turbulenceText", { T: fmt(T.T), s: fmt(T.switching), w: fmt(T.weekly), o: fmt(T.overlap) }) },
    { key: "final", at: P(G.x1, yc), text: t("bp.finalText") },
  ].filter(Boolean).map((it, i) => ({ ...it, n: i + 1, title: t(`bp.${it.key}`) }))

  const labels = []
  if (mode === "callouts") {
    // sides: by the anchor's x, then balanced (the items nearest the middle
    // move) so neither gutter holds more than half plus one
    const cx = (G.x0 + G.x1) / 2
    const left = items.filter((it) => it.at[0] < cx), right = items.filter((it) => it.at[0] >= cx)
    const byCentre = (p, q) => Math.abs(p.at[0] - cx) - Math.abs(q.at[0] - cx)
    while (left.length > right.length + 1) right.push(left.splice(left.indexOf([...left].sort(byCentre)[0]), 1)[0])
    while (right.length > left.length + 1) left.push(right.splice(right.indexOf([...right].sort(byCentre)[0]), 1)[0])
    const LINE = 5.6, HEAD = 8, SPACE = 7, WRAP = 28
    for (const [side, group] of [["left", left], ["right", right]]) {
      const list = group.sort((p, q) => p.at[1] - q.at[1] || p.n - q.n)
      const notes = list.map((it) => wrap(it.text, WRAP))
      const size = notes.map((ls) => HEAD + ls.length * LINE + SPACE)
      // slots follow the anchors downward without overlapping, then are pushed
      // up from the bottom if the last one would leave the sheet
      const slots = []
      list.forEach((it, i) => slots.push(Math.max(it.at[1], i ? slots[i - 1] + size[i - 1] : 14)))
      let limit = h - 10
      for (let i = slots.length - 1; i >= 0; i--) {
        if (slots[i] + size[i] - SPACE > limit) slots[i] = limit - size[i] + SPACE
        limit = slots[i]
      }
      const edge = side === "left" ? G.x0 - 6 : G.x1 + 6
      const lx = side === "left" ? -8 : w + 8
      const tx = lx + (side === "left" ? -2.5 : 2.5)
      const anchor = side === "left" ? "end" : "start"
      list.forEach((it, i) => {
        const y = slots[i]
        out.push(`<polyline points="${f(it.at[0])},${f(it.at[1])} ${f(edge)},${f(it.at[1])} ${f(lx)},${f(y)}" class="bp-leader"/>`)
        out.push(`<circle cx="${f(it.at[0])}" cy="${f(it.at[1])}" r="1" class="bp-dot"/>`)
        labels.push(`<text x="${f(tx)}" y="${f(y + 1.8)}" text-anchor="${anchor}" class="bp-label">${esc(it.title)}</text>`)
        notes[i].forEach((line, k) => labels.push(`<text x="${f(tx)}" y="${f(y + HEAD + 1.4 + k * LINE)}" text-anchor="${anchor}" class="bp-note">${esc(line)}</text>`))
      })
    }
  } else if (mode === "numbers") {
    // markers start on their anchors and push each other apart until none
    // overlaps; a short leader joins a moved marker to its anchor
    const R = 7, MIN = 2 * R + 3
    const pos = items.map((it) => [it.at[0], it.at[1]])
    for (let k = 0; k < 120; k++) {
      let moved = false
      for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
        let dx = pos[j][0] - pos[i][0], dy = pos[j][1] - pos[i][1]
        let d = Math.hypot(dx, dy)
        if (d >= MIN) continue
        if (d < 1e-6) { dx = 1; dy = -1; d = Math.SQRT2 }
        const push = (MIN - d) / 2 + 0.1
        pos[i][0] -= (dx / d) * push; pos[i][1] -= (dy / d) * push
        pos[j][0] += (dx / d) * push; pos[j][1] += (dy / d) * push
        moved = true
      }
      for (const q of pos) { q[0] = Math.min(w - R - 2, Math.max(R + 2, q[0])); q[1] = Math.min(h - R - 2, Math.max(R + 2, q[1])) }
      if (!moved) break
    }
    items.forEach((it, i) => {
      const [x, y] = pos[i]
      if (Math.hypot(x - it.at[0], y - it.at[1]) > 1) out.push(`<line x1="${f(it.at[0])}" y1="${f(it.at[1])}" x2="${f(x)}" y2="${f(y)}" class="bp-leader"/><circle cx="${f(it.at[0])}" cy="${f(it.at[1])}" r="1" class="bp-dot"/>`)
      out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${R}" class="bp-num-bg"/>`)
      labels.push(`<text x="${f(x)}" y="${f(y + 2.8)}" text-anchor="middle" class="bp-num">${it.n}</text>`)
    })
  }

  const box = mode === "callouts" ? `${-GUTTER} 0 ${w + 2 * GUTTER} ${h}` : `0 0 ${w} ${h}`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" class="blueprint bp-${mode}" role="img" aria-label="${esc(t("bp.aria"))}">
<style>
.blueprint line, .blueprint circle, .blueprint polyline, .blueprint path { fill: none; stroke: currentColor; vector-effect: non-scaling-stroke; }
.bp-sheet { stroke-opacity: .5; stroke-width: .8; vector-effect: non-scaling-stroke; }
.bp-grid { stroke-opacity: .18; stroke-width: .6; }
.bp-week { stroke-opacity: .42; }
.bp-flow { stroke-opacity: .55; stroke-width: .7; }
.bp-turb { stroke-dasharray: 1.5 2.5; stroke-opacity: .7; stroke-width: .8; }
.bp-event { stroke-width: 1; fill: currentColor !important; fill-opacity: .12; }
.bp-repeat { stroke-width: .9; stroke-dasharray: 2 1.5; }
.bp-field { stroke-width: .9; stroke-dasharray: 4 3; stroke-opacity: .8; }
.bp-attr { stroke-width: 1.2; }
.bp-final { stroke-width: 1; stroke-opacity: .7; }
.bp-ink { stroke: none !important; }
.bp-leader { stroke-width: .7; stroke-opacity: .85; }
.bp-dot { fill: currentColor !important; stroke: none !important; }
.bp-num-bg { fill: currentColor !important; stroke: none !important; }
.blueprint text { fill: currentColor; font-family: "Instrument Sans", "Helvetica Neue", Arial, sans-serif; }
.bp-num { font-size: 8px; font-weight: 600; fill: var(--bp-bg, #0e0e0e) !important; }
.bp-tick { font-size: 3.8px; fill-opacity: .7; font-variant-numeric: tabular-nums; }
.bp-axis { font-size: 4px; letter-spacing: .25px; text-transform: uppercase; fill-opacity: .9; }
.bp-label { font-size: 5.2px; font-weight: 600; letter-spacing: .3px; }
.bp-note { font-size: 4.4px; fill-opacity: .72; }
</style>
<rect x="0" y="0" width="${w}" height="${h}" class="bp-sheet" fill="none" stroke="currentColor"/>
${out.join("\n")}
${labels.join("\n")}
</svg>`
  return { svg, items }
}

/**
 * Turns the marks drawn in plot coordinates (out[from…]) onto the sheet. An
 * affine layout wraps them in one transform; the radial layout redraws each
 * line as a curve through the same mapping the engine used, and moves each
 * label to its mapped point.
 */
function placeGrid(out, from, lay, G) {
  if (!lay || lay.kind === "drift") return
  const marks = out.splice(from)
  if (lay.affine) {
    const c = Math.cos(lay.a), s = Math.sin(lay.a)
    const uc = (PLOT.x0 + PLOT.x1) / 2, vc = (PLOT.y0 + PLOT.y1) / 2
    const a = lay.su * c, b = lay.su * s, cc = -lay.sv * s, d = lay.sv * c
    const e = lay.cx - a * uc - cc * vc, ff = lay.cy - b * uc - d * vc
    out.push(`<g transform="matrix(${[a, b, cc, d, e, ff].map((v) => v.toFixed(4)).join(" ")})">`, ...marks, "</g>")
    return
  }
  const num = (m, k) => +(m.match(new RegExp(` ${k}="([-\\d.]+)"`)) ?? [])[1]
  for (const m of marks) {
    if (m.startsWith("<line")) {
      const x1 = num(m, "x1"), y1 = num(m, "y1"), x2 = num(m, "x2"), y2 = num(m, "y2")
      const cls = (m.match(/class="([^"]+)"/) ?? [])[1] ?? "bp-grid"
      let dd = ""
      for (let i = 0; i <= 48; i++) {
        const [x, y] = layoutPoint(lay, x1 + ((x2 - x1) * i) / 48, y1 + ((y2 - y1) * i) / 48)
        dd += `${i ? "L" : "M"}${f(x)} ${f(y)}`
      }
      out.push(`<path d="${dd}" class="${cls}"/>`)
    } else if (m.startsWith("<text") || m.startsWith("<rect")) {
      const x = num(m, "x"), y = num(m, "y")
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue
      const [px, py] = layoutPoint(lay, x, y)
      out.push(m.replace(/ x="[-\d.]+"/, ` x="${f(px)}"`).replace(/ y="[-\d.]+"/, ` y="${f(py)}"`))
    }
    // the final chevron has no meaning around a centre: left out
  }
}

/** words to lines of at most n characters */
function wrap(text, n) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ""
  for (const w of words) {
    if (line && (line + " " + w).length > n) { lines.push(line); line = w } else line = line ? line + " " + w : w
  }
  if (line) lines.push(line)
  return lines.slice(0, 5)
}
