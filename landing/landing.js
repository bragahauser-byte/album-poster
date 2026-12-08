// Landing: the blueprint (vectors only), the published posters, and the
// demonstration posters rendered live by the real engine in the same worker
// the editor uses. Every word comes from locales/<lang>.json.
import { ALGORITHM, DEFAULT_SETTINGS, compose } from "../app/engine/compose.js"
import { fieldBlueprint } from "../app/engine/blueprint.js"
import { DEMO_GALLERY, demoRecipe } from "../app/demo-gallery.js"
import { applyDom, dict, langSwitch, onLang, savedLang, setLang, t, tr } from "../app/i18n.js"
import { galleryReady, listPosters, reportPoster } from "../app/gallery.js"

const $ = (s) => document.querySelector(s)
for (const e of document.querySelectorAll("[data-algo]")) e.textContent = ALGORITHM
const hasDraft = (() => { try { return Boolean(localStorage.getItem("album-poster/recipe/v1")) } catch { return false } })()
const recipeOf = (d) => { const r = demoRecipe(d); r.settings = { ...DEFAULT_SETTINGS, ...r.settings }; return r }
const byKey = Object.fromEntries(DEMO_GALLERY.map((d) => [d.key, d]))

// Editorial grid: spans per position, for 12, 8 and 4 columns. Each row of a
// pattern fills its columns exactly, so nothing is left hanging.
const SPANS = {
  12: [7, 5, 4, 4, 4, 3, 6, 3, 5, 4, 3, 6, 6],
  8: [5, 3, 4, 4, 3, 5, 8],
  4: [4, 2, 2],
}
// published posters: a steadier rhythm, four, three or two to a row
const PUBLISHED = { 12: [4, 4, 4, 3, 3, 3, 3], 8: [4, 4, 3, 3, 2], 4: [2, 2] }
function span(el, i, spans = SPANS) {
  for (const [cols, pat] of Object.entries(spans)) el.style.setProperty(`--s${cols}`, pat[i % pat.length])
}

// ── blueprint: the first demonstration month, explained ─────────────────────
const bpComp = compose(recipeOf(DEMO_GALLERY[0]))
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

// ── demonstrations ──────────────────────────────────────────────────────────
function drawDemos() {
  const grid = $("#demoGrid")
  grid.replaceChildren(...DEMO_GALLERY.map((d, i) => {
    const fig = document.createElement("figure")
    fig.className = "poster"
    fig.dataset.demo = d.key
    span(fig, i)
    const canvas = document.createElement("canvas")
    const m = d.data
    canvas.setAttribute("aria-label", t("gallery.demoAria", { n: i + 1, form: t(`form.${d.family}`) }))
    const cap = document.createElement("figcaption")
    const head = document.createElement("b")
    head.textContent = `#${String(i + 1).padStart(2, "0")} · ${t("gallery.demoTag")}`
    const line = document.createElement("span")
    line.textContent = `${t(`form.${d.family}`)} · ${t("poster.albums", { n: m.albums.length })} · ${tr.month(m.month)} ${m.year}`
    const why = document.createElement("small")
    why.textContent = t(`gallery.${d.key}`)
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
  span(fig, shown++, PUBLISHED)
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
async function loadPublished(first = false) {
  const state = $("#publishedState")
  if (!galleryReady) {
    state.textContent = t("gallery.notConfigured")
    return
  }
  if (first) state.textContent = t("gallery.loading")
  try {
    const { posters, next } = await listPosters({ before: cursor })
    cursor = next
    $("#publishedGrid").append(...posters.map(figureFor))
    state.textContent = shown ? t("gallery.publishedNote") : t("gallery.empty")
    $("#publishedMore").hidden = !next
    if (first && deepLink) document.getElementById(`p-${deepLink}`)?.scrollIntoView({ block: "center" })
  } catch {
    state.textContent = t("gallery.loadFailed")
  }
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
