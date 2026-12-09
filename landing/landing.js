// Landing: the blueprint (vectors only), the published posters, and the
// demonstration posters rendered live by the real engine in the same worker
// the editor uses. Every word comes from locales/<lang>.json.
import { ALGORITHM, DEFAULT_SETTINGS, compose } from "../app/engine/compose.js"
import { fieldBlueprint } from "../app/engine/blueprint.js"
import { DEMO_GALLERY, demoRecipe, leadOf } from "../app/demo-gallery.js"
import { applyDom, dict, langSwitch, onLang, savedLang, setLang, t, tr } from "../app/i18n.js"
import { galleryReady, listPosters, reportPoster } from "../app/gallery.js"
import { PLOT, layoutPoint } from "../app/engine/field.js"
import { createMotion } from "./hero-motion.js"

const $ = (s) => document.querySelector(s)
for (const e of document.querySelectorAll("[data-algo]")) e.textContent = ALGORITHM
const hasDraft = (() => { try { return Boolean(localStorage.getItem("album-poster/recipe/v1")) } catch { return false } })()
const recipeOf = (d) => { const r = demoRecipe(d); r.settings = { ...DEFAULT_SETTINGS, ...r.settings }; return r }
const byKey = Object.fromEntries(DEMO_GALLERY.map((d) => [d.key, d]))

// The gallery is a plain grid of equal posters (three, two or one to a row,
// landing.css): no spans per position, so every row is aligned.

// ── blueprint: the first month of the collection, explained ─────────────────
// Drawn on the Field's own grid, straight, as in v0.4: days left to right,
// one row per album, the events on their day and row. The poster may turn
// that grid onto the sheet (a diagonal, a rise, a circle), but the blueprint
// shows the system itself, so its grid is never turned or sheared.
const bpComp = (() => { const r = recipeOf(DEMO_GALLERY[0]); r.settings.layout = "drift"; return compose(r) })()
function drawBlueprint() {
  const wide = matchMedia("(min-width: 1024px)").matches
  const { svg, items } = fieldBlueprint(bpComp, { mode: wide ? "callouts" : "numbers", t, monthName: tr.month(bpComp.month.month) })
  $("#bpFigure").innerHTML = svg
  $("#bpFigure").classList.toggle("wide", wide)
  $("#bpLegend").replaceChildren(...items.map((it) => {
    const li = document.createElement("li")
    const b = document.createElement("b")
    b.textContent = `${String(it.n).padStart(2, "0")} ${it.title}`
    li.append(b, it.text)
    return li
  }))
  $("#bpLegend").hidden = wide
}
matchMedia("(min-width: 1024px)").addEventListener("change", drawBlueprint)

// ── data → form ─────────────────────────────────────────────────────────────
const MAP = ["period", "layers", "events", "intensity", "repeated", "pigments", "ground", "attractors", "flow", "turbulence", "seed"]
function drawMap() {
  $("#mapList").replaceChildren(...MAP.flatMap((k) => {
    const dt = document.createElement("dt"), dd = document.createElement("dd")
    dt.textContent = t(`map.${k}.dt`)
    dd.textContent = t(`map.${k}.dd`)
    return [dt, dd]
  }))
}

// ── rendering in the worker, one at a time ──────────────────────────────────
const worker = new Worker("app/render-worker.js", { type: "module" })
let id = 0
const pending = new Map()
worker.onmessage = ({ data }) => {
  const done = pending.get(data.id)
  if (!done || data.progress != null) return
  pending.delete(data.id)
  done(data)
}
let queue = Promise.resolve()
function render(fig) {
  queue = queue.then(() => new Promise((resolve) => {
    const canvas = fig.querySelector("canvas")
    const width = Math.min(1100, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1)))
    const n = ++id
    pending.set(n, (data) => {
      if (data.bitmap) {
        canvas.width = data.bitmap.width
        canvas.height = data.bitmap.height
        canvas.getContext("2d").drawImage(data.bitmap, 0, 0)
        data.bitmap.close()
        fig.classList.add("ready")
        fig.dispatchEvent(new Event("painted"))
      }
      resolve()
    })
    worker.postMessage({ id: n, kind: "landing", recipe: recipeOf(byKey[fig.dataset.demo]), width, i18n: { lang: tr.lang, dict } })
  }))
}
let io = null
function observeAll() {
  io?.disconnect()
  io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); render(e.target) }
  }, { rootMargin: "300px" })
  for (const fig of document.querySelectorAll(".poster[data-demo]")) io.observe(fig)
}

// ── the opening poster builds itself ────────────────────────────────────────
// The month is written in the order it happened. The bare sheet is laid
// first; the grid of days and albums is drawn over it; each listening event
// appears on its day; from each event its lines grow outward through the
// flow, day after day, left to right; the grid withdraws; and last, the
// finished print from the engine (the same image as in the gallery, with its
// grain and its key) settles over the drawing. The last frame is that print,
// so the animation never changes the poster.
const heroFig = document.querySelector(".open-poster")
const quiet = matchMedia("(prefers-reduced-motion: reduce)")

// ── which poster opens the page ─────────────────────────────────────────────
// Six posters of the collection, each with its own way of being built. The
// first pair is the original opening ("draw"); the others are in
// hero-motion.js. A visit picks one at random, never the one shown on the
// last visit; ?hero=1…6 asks for one. Whatever is picked, the last frame is
// that poster's finished print.
export const HEROES = [
  { key: "d01", motion: "draw" },
  { key: "d09", motion: "rings" },
  { key: "d02", motion: "radial" },
  { key: "d04", motion: "layers" },
  { key: "d08", motion: "pulse" },
  { key: "d07", motion: "morph" },
]
const HERO_LAST = "album-poster/hero/last"
const hero = (() => {
  const asked = +new URLSearchParams(location.search).get("hero")
  if (asked >= 1 && asked <= HEROES.length) return HEROES[asked - 1]
  let last = -1
  try { last = +(localStorage.getItem(HERO_LAST) ?? -1) } catch {}
  const pool = HEROES.map((_, i) => i).filter((i) => i !== last)
  const i = pool[Math.floor(Math.random() * pool.length)]
  try { localStorage.setItem(HERO_LAST, String(i)) } catch {}
  return HEROES[i]
})()
if (heroFig) heroFig.dataset.demo = hero.key
const heroComp = compose(recipeOf(byKey[hero.key]))

/** the finished print takes over once the drawing is complete and the engine
 *  has delivered it; the build layers are then removed */
function settleHero(...layers) {
  const swap = () => {
    heroFig.classList.add("settling")
    requestAnimationFrame(() => heroFig.classList.remove("building"))
    setTimeout(() => { for (const l of layers) l.remove(); heroFig.classList.remove("settling") }, 1300)
  }
  if (heroFig.classList.contains("ready")) swap()
  else heroFig.addEventListener("painted", swap, { once: true })
}

/** the five newer openings (hero-motion.js): one canvas, painted each frame */
function buildMotion() {
  if (quiet.matches || !heroFig) return
  const final = heroFig.querySelector("canvas.final")
  const sheet = heroFig.querySelector(".open-sheet")
  const { w: SW, h: SH } = heroComp.sheet
  const W = Math.min(1100, Math.round(final.clientWidth * Math.min(2, devicePixelRatio || 1)))
  if (!W) return
  const H = Math.round((W * SH) / SW)
  const motion = createMotion(hero.motion, heroComp, W, H, { layoutPoint, PLOT })
  if (!motion) return
  heroFig.classList.add("building")
  const build = document.createElement("canvas")
  build.className = "build"
  build.width = W
  build.height = H
  build.setAttribute("aria-hidden", "true")
  const ctx = build.getContext("2d")
  motion.paint(ctx)
  sheet.append(build)
  const sheetIn = build.animate([{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)" })
  let t0 = 0, raf = 0
  const frame = (now) => {
    const t = now - t0
    motion.step(t)
    motion.paint(ctx)
    if (t < motion.duration) raf = requestAnimationFrame(frame)
    else settleHero(build)
  }
  sheetIn.ready.then(() => { raf = requestAnimationFrame((now) => { t0 = now; frame(now) }) })
  quiet.addEventListener("change", () => { if (quiet.matches) { cancelAnimationFrame(raf); settleHero(build) } }, { once: true })
}
const easeOut = (x) => 1 - (1 - x) ** 3
const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
function buildHero() {
  if (hero.motion !== "draw") return buildMotion()
  const comp = heroComp
  const F = comp.field
  if (quiet.matches || !heroFig || comp.kind !== "field" || !F?.lines.length) return
  const final = heroFig.querySelector("canvas.final")
  const sheet = heroFig.querySelector(".open-sheet")
  const { w: SW, h: SH } = comp.sheet
  const W = Math.min(1100, Math.round(final.clientWidth * Math.min(2, devicePixelRatio || 1)))
  if (!W) return
  const H = Math.round((W * SH) / SW), mm = W / SW
  heroFig.classList.add("building")

  const build = document.createElement("canvas")
  build.className = "build"
  build.width = W
  build.height = H
  build.setAttribute("aria-hidden", "true")
  const ctx = build.getContext("2d")
  ctx.fillStyle = F.ground
  ctx.fillRect(0, 0, W, H)

  // the grid, in the poster's own millimetres, in the colour of its key
  const NS = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(NS, "svg")
  svg.setAttribute("class", "build-grid")
  svg.setAttribute("viewBox", `0 0 ${SW} ${SH}`)
  svg.setAttribute("preserveAspectRatio", "none")
  svg.setAttribute("aria-hidden", "true")
  svg.style.color = F.textOnGround
  const G = F.grid
  const marks = []
  const line = (x1, y1, x2, y2, o) => {
    const el = document.createElementNS(NS, "line")
    for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) el.setAttribute(k, v.toFixed(2))
    el.setAttribute("stroke", "currentColor")
    el.setAttribute("stroke-opacity", o)
    el.setAttribute("vector-effect", "non-scaling-stroke")
    el.setAttribute("stroke-width", "0.75")
    svg.append(el)
    return el
  }
  const drift = !F.layout || F.layout.kind === "drift"
  if (drift) {
    const cw = (G.x1 - G.x0) / G.cols
    for (let c = 0; c <= G.cols; c++) {
      const week = G.mode === "days" && c > 0 && c < G.cols && c % 7 === 0
      marks.push({ el: line(G.x0 + c * cw, G.y0, G.x0 + c * cw, G.y1, week ? 0.42 : 0.16), at: 420 + c * 20, len: G.y1 - G.y0 })
    }
    for (let r = 0; r <= G.rows; r++) {
      const y = G.y0 + (r * (G.y1 - G.y0)) / Math.max(1, G.rows)
      marks.push({ el: line(G.x0, y, G.x1, y, 0.22), at: 560 + r * 80, len: G.x1 - G.x0 })
    }
  }
  for (const m of marks) {
    m.el.setAttribute("stroke-dasharray", m.len)
    m.el.setAttribute("stroke-dashoffset", m.len)
    m.el.removeAttribute("vector-effect") // dashes measured in millimetres
    m.el.setAttribute("stroke-width", (0.75 / mm) * Math.min(2, devicePixelRatio || 1))
  }
  // events: a small ring on each day, the area of its weight
  const firstCol = Math.min(...F.events.map((e) => e.col)), lastCol = Math.max(...F.events.map((e) => e.col), firstCol + 1)
  const when = (col) => (col - firstCol) / (lastCol - firstCol || 1)
  const dots = F.events.map((e) => {
    const c = document.createElementNS(NS, "circle")
    c.setAttribute("cx", e.x.toFixed(2))
    c.setAttribute("cy", e.y.toFixed(2))
    c.setAttribute("r", (0.8 + 2.6 * Math.sqrt(e.w)).toFixed(2))
    c.setAttribute("fill", "none")
    c.setAttribute("stroke", "currentColor")
    c.setAttribute("stroke-width", ((0.9 / mm) * Math.min(2, devicePixelRatio || 1)).toFixed(3))
    c.style.opacity = 0
    c.style.transformBox = "fill-box"
    c.style.transformOrigin = "center"
    svg.append(c)
    return { el: c, at: 900 + when(e.col) * 1500 }
  })
  sheet.append(build, svg)

  // each line grows from its source, both ways, starting on its day
  const START = 1000, SPREAD = 1700
  const plan = F.lines.map((ln, i) => {
    const n = ln.pts.length / 2
    const src = Math.min(n - 1, Math.max(0, Math.round(ln.src ?? 0)))
    const jitter = ((i * 2654435761) >>> 0) / 4294967296 * 260
    const reach = Math.max(src, n - 1 - src)
    return { ln, n, src, lo: src, hi: src, at: START + when(ln.col) * SPREAD + jitter, dur: Math.min(2000, 650 + reach * 8) }
  })
  const end = Math.max(...plan.map((p) => p.at + p.dur))
  const t0 = performance.now()
  const sheetIn = build.animate([{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 900, easing: "cubic-bezier(0.22, 1, 0.36, 1)" })
  let gridGone = false, raf = 0

  function frame() {
    const t = performance.now() - t0
    for (const m of marks) {
      const k = easeInOut(Math.min(1, Math.max(0, (t - m.at) / 900)))
      m.el.setAttribute("stroke-dashoffset", (m.len * (1 - k)).toFixed(2))
    }
    for (const d of dots) {
      const k = easeOut(Math.min(1, Math.max(0, (t - d.at) / 500)))
      d.el.style.opacity = k
      d.el.style.transform = `scale(${0.4 + 0.6 * k})`
    }
    ctx.globalCompositeOperation = F.blend
    ctx.lineCap = "butt" // chunks meet end to end, without beads at the joins
    ctx.lineJoin = "round"
    for (const p of plan) {
      if (t < p.at || (p.lo === 0 && p.hi === p.n - 1)) continue
      const k = easeOut(Math.min(1, (t - p.at) / p.dur))
      const lo = Math.round(p.src - k * p.src), hi = Math.round(p.src + k * (p.n - 1 - p.src))
      const { pts, colour, width, alpha } = p.ln
      ctx.strokeStyle = colour
      ctx.globalAlpha = alpha
      ctx.lineWidth = Math.max(0.6, width * mm)
      ctx.beginPath()
      if (lo < p.lo) {
        ctx.moveTo(pts[p.lo * 2] * mm, pts[p.lo * 2 + 1] * mm)
        for (let i = p.lo - 1; i >= lo; i--) ctx.lineTo(pts[i * 2] * mm, pts[i * 2 + 1] * mm)
      }
      if (hi > p.hi) {
        ctx.moveTo(pts[p.hi * 2] * mm, pts[p.hi * 2 + 1] * mm)
        for (let i = p.hi + 1; i <= hi; i++) ctx.lineTo(pts[i * 2] * mm, pts[i * 2 + 1] * mm)
      }
      ctx.stroke()
      p.lo = lo
      p.hi = hi
    }
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = "source-over"
    if (!gridGone && t > end - 900) {
      gridGone = true
      svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: "ease-out", fill: "forwards" })
    }
    if (t < end) raf = requestAnimationFrame(frame)
    else settle()
  }
  // the finished print takes over once the drawing is complete and the
  // engine has delivered it; the build layers are then removed
  function settle() { settleHero(build, svg) }
  sheetIn.ready.then(() => { raf = requestAnimationFrame(frame) })
  // a change of mind about motion mid-way: stop and show the print
  quiet.addEventListener("change", () => { if (quiet.matches) { cancelAnimationFrame(raf); settle() } }, { once: true })
}

// ── demonstrations ──────────────────────────────────────────────────────────
function drawDemos() {
  const grid = $("#demoGrid")
  grid.replaceChildren(...DEMO_GALLERY.map((d, i) => {
    const fig = document.createElement("figure")
    fig.className = "poster"
    fig.dataset.demo = d.key
    const canvas = document.createElement("canvas")
    const m = d.data
    const lead = leadOf(d)
    canvas.setAttribute("aria-label", t("gallery.demoAria", { n: i + 1, album: lead.title, artist: lead.artist, form: t(`form.${d.family}`) }))
    const cap = document.createElement("figcaption")
    // who listens, the record that leads the month, then how it was drawn
    const head = document.createElement("b")
    head.textContent = `#${String(i + 1).padStart(2, "0")} · ${t(`persona.${d.key}`)}`
    const line = document.createElement("span")
    line.textContent = `${lead.title} — ${lead.artist} · ${lead.released}`
    const why = document.createElement("small")
    why.textContent = `${t(`gallery.${d.key}`)} ${t(`form.${d.family}`)} · ${tr.month(m.month)} ${m.year}.`
    cap.append(head, line, why)
    fig.append(canvas, cap)
    return fig
  }))
}

// ── published posters ───────────────────────────────────────────────────────
let cursor = null, shown = 0
const deepLink = new URLSearchParams(location.search).get("poster")
function figureFor(p) {
  const fig = document.createElement("figure")
  fig.className = "poster published ready"
  fig.id = `p-${p.id}`
  shown++
  const img = document.createElement("img")
  img.src = p.image
  img.loading = "lazy"
  img.decoding = "async"
  img.width = 1000
  img.height = 1414
  img.alt = t("gallery.publishedAlt", { name: p.name })
  const cap = document.createElement("figcaption")
  const name = document.createElement("b")
  name.textContent = p.name
  const when = document.createElement("span")
  const parts = []
  if (p.year && p.month) parts.push(`${tr.month(p.month)} ${p.year}`)
  parts.push(t("gallery.publishedOn", { date: tr.date(new Date(p.created)) }))
  when.textContent = parts.join(" · ")
  const report = document.createElement("button")
  report.className = "report"
  report.type = "button"
  report.textContent = t("gallery.report")
  report.addEventListener("click", async () => {
    // two steps, without a browser dialog: ask, then confirm
    if (report.dataset.step !== "confirm") {
      report.dataset.step = "confirm"
      report.textContent = t("gallery.reportConfirm")
      return
    }
    report.disabled = true
    try {
      await reportPoster(p.id)
      report.textContent = t("gallery.reported")
    } catch {
      report.disabled = false
      report.textContent = t("gallery.reportFailed")
    }
  })
  cap.append(name, when, report)
  fig.append(img, cap)
  return fig
}
// The collection has one title and nothing else. Published posters, when a
// gallery is connected and has some, simply follow the collection in the
// same grid; without a gallery (or if it cannot be reached) nothing appears.
async function loadPublished(first = false) {
  if (!galleryReady) return
  try {
    const { posters, next } = await listPosters({ before: cursor })
    cursor = next
    $("#publishedGrid").append(...posters.map(figureFor))
    $("#publishedMore").hidden = !next
    if (first && deepLink) document.getElementById(`p-${deepLink}`)?.scrollIntoView({ block: "center" })
  } catch {}
}
$("#publishedMore").addEventListener("click", () => loadPublished())

// ── language ────────────────────────────────────────────────────────────────
function words() {
  if (hasDraft) for (const a of document.querySelectorAll("[data-editor]")) a.textContent = t("home.continue")
  drawBlueprint()
  drawMap()
  drawDemos()
  // the posters carry their key in the page's language: draw them again
  for (const fig of document.querySelectorAll(".poster[data-demo]")) fig.classList.remove("ready")
  observeAll()
}
langSwitch($("#langSlot"))
onLang(() => {
  applyDom()
  words()
  cursor = null
  shown = 0
  $("#publishedGrid").replaceChildren()
  loadPublished(true)
})
await setLang(savedLang())
buildHero()
