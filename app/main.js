// Album Poster — editor. Everything runs in the browser: listening data,
// covers and palettes stay on this device (localStorage), nothing is sent.
import { ALGORITHM, DEFAULT_SETTINGS, FAMILIES, PATHS, SHEET, compose } from "./engine/compose.js"
import { PAPERS, posterSvg, posterText, renderPoster } from "./engine/render.js"
import { extractPalette } from "./engine/palette.js"
import { DEMO_RECIPE } from "./demo-data.js"

const $ = (s, r = document) => r.querySelector(s)
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "on") for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f)
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v)
    else if (v === true) e.setAttribute(k, "")
    else if (v !== false && v != null) e.setAttribute(k, v)
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false))
  return e
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const STORE = "album-poster/recipe/v1"
const FONT = { display: "Cormorant", text: '"Source Sans"', displayFamily: "Cormorant Garamond", textFamily: "Source Sans 3" }

// ── state ────────────────────────────────────────────────────────────────────
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE))
    if (saved?.data?.albums) return saved
  } catch {}
  return structuredClone(DEMO_RECIPE)
}
const state = {
  recipe: load(),
  selected: null,
  seeds: [],
  zoom: "fit",
  scale: 1,
  comp: null,
}
state.recipe.settings = { ...DEFAULT_SETTINGS, ...state.recipe.settings }
state.selected = state.recipe.data.albums[0]?.id ?? null
const S = () => state.recipe.settings
const albums = () => state.recipe.data.albums
const current = () => albums().find((a) => a.id === state.selected)
const uid = () => "a" + Math.random().toString(36).slice(2, 9)
const save = () => localStorage.setItem(STORE, JSON.stringify(state.recipe))

// ── groups ───────────────────────────────────────────────────────────────────
const GROUPS = [
  { id: "period", title: "Your Music / Period", build: buildPeriod },
  { id: "albums", title: "Albums", build: buildAlbums },
  { id: "listening", title: "Listening Data", build: buildListening },
  { id: "color", title: "Color", build: buildColor },
  { id: "flow", title: "Flow", build: buildFlow },
  { id: "texture", title: "Texture", build: buildTexture, closed: true },
  { id: "composition", title: "Composition", build: buildComposition, closed: true },
  { id: "export", title: "Export", build: buildExport, closed: true },
]
const bodies = {}
function mountGroups() {
  const wrap = $("#groups")
  const tpl = $("#groupTpl")
  for (const [i, g] of GROUPS.entries()) {
    const node = tpl.content.firstElementChild.cloneNode(true)
    node.dataset.group = g.id
    $(".idx", node).textContent = String(i + 1).padStart(2, "0")
    $(".title", node).textContent = g.title
    const head = $(".group-head", node)
    head.setAttribute("aria-expanded", String(!g.closed))
    head.addEventListener("click", () => head.setAttribute("aria-expanded", String(head.getAttribute("aria-expanded") !== "true")))
    bodies[g.id] = $(".group-body", node)
    wrap.append(node)
    $("#tabs").append(
      h("button", { class: "chip", "data-tab": g.id, on: { click: () => showTab(g.id) } }, g.title.replace(" / Period", "")),
    )
  }
  showTab("albums")
}
function showTab(id) {
  for (const g of document.querySelectorAll(".group")) g.classList.toggle("active", g.dataset.group === id)
  for (const t of document.querySelectorAll("[data-tab]")) t.setAttribute("aria-pressed", String(t.dataset.tab === id))
  openSheet(true)
}
function openSheet(open) {
  $("#panel").classList.toggle("open", open)
  $("#app").classList.toggle("sheet-open", open)
  setTimeout(() => { applyZoom(); schedule() }, 470)
}
function refresh(...ids) {
  for (const id of ids) {
    const g = GROUPS.find((x) => x.id === id)
    bodies[id].replaceChildren(...[g.build()].flat())
  }
}
const refreshAll = () => refresh(...GROUPS.map((g) => g.id))

/** a change to the recipe: save, re-render the poster, and refresh `ids` */
function changed(...ids) {
  save()
  if (ids.length) refresh(...ids)
  $("#demoFlag").hidden = !albums().some((a) => a.demo)
  schedule()
}

// ── controls ─────────────────────────────────────────────────────────────────
function slider(label, key, { min = 0, max = 1, step = 0.01, fmt = (v) => Math.round(v * 100) } = {}) {
  const out = h("output", {}, fmt(S()[key]))
  const input = h("input", { type: "range", min, max, step, value: S()[key], "aria-label": label })
  const paint = () => input.style.setProperty("--v", `${((input.value - min) / (max - min)) * 100}%`)
  paint()
  input.addEventListener("input", () => {
    S()[key] = +input.value
    out.textContent = fmt(+input.value)
    paint()
    changed()
  })
  return h("label", { class: "field" }, h("span", { class: "label-row" }, label, out), input)
}
function seg(options, value, onPick, n) {
  return h(
    "div",
    { class: "seg", style: { "--n": n ?? options.length }, role: "group" },
    options.map(([v, label]) =>
      h("button", { type: "button", "aria-pressed": String(v === value), on: { click: () => onPick(v) } }, label),
    ),
  )
}
function numberField(label, value, onSet, { placeholder = "auto" } = {}) {
  return h(
    "label",
    { class: "field" },
    h("span", {}, label),
    h("input", {
      type: "number", min: 0, inputmode: "numeric", value: value ?? "", placeholder,
      on: { change: (e) => onSet(e.target.value === "" ? null : +e.target.value) },
    }),
  )
}

// 01 — period
function buildPeriod() {
  const d = state.recipe.data
  return [
    h("div", { class: "months" },
      MONTHS.map((m, i) =>
        h("button", { class: "chip", "aria-pressed": String(d.month === i + 1), on: { click: () => { d.month = i + 1; changed("period", "listening") } } }, m))),
    h("div", { class: "stepper" },
      h("button", { class: "btn", "aria-label": "Previous year", on: { click: () => { d.year--; changed("period") } } }, "−"),
      h("div", { class: "value" }, d.year),
      h("button", { class: "btn", "aria-label": "Next year", on: { click: () => { d.year++; changed("period") } } }, "+")),
    h("div", { class: "row" },
      h("button", { class: "btn small ghost", on: { click: () => { state.recipe = structuredClone(DEMO_RECIPE); state.recipe.settings = { ...DEFAULT_SETTINGS }; state.selected = albums()[0].id; changed(); refreshAll() } } }, "Load demo"),
      h("button", { class: "btn small ghost", on: { click: () => { const id = uid(); d.albums = [{ id, title: "", artist: "", palette: [] }]; state.selected = id; changed(); refreshAll(); showTab("albums") } } }, "Start empty")),
    h("p", { class: "note" }, "The month is read day by day: what you heard first is laid down first, and later listening pushes it outward."),
  ]
}

// 02 — albums
let dragId = null
function buildAlbums() {
  const list = h("div", { class: "albums" })
  albums().forEach((a, i) => {
    const sel = a.id === state.selected
    const move = (dir) => {
      const arr = albums(), j = i + dir
      if (j < 0 || j >= arr.length) return
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
      changed("albums")
    }
    const card = h("div", {
      class: "album", "aria-current": String(sel), draggable: "true",
      on: {
        dragstart: (e) => { dragId = a.id; card.classList.add("dragging"); e.dataTransfer.effectAllowed = "move" },
        dragend: () => card.classList.remove("dragging"),
        dragover: (e) => e.preventDefault(),
        drop: (e) => {
          e.preventDefault()
          const arr = albums(), from = arr.findIndex((x) => x.id === dragId)
          if (from < 0 || from === i) return
          arr.splice(i, 0, arr.splice(from, 1)[0])
          changed("albums")
        },
      },
    },
      h("div", { class: "album-row", on: { click: () => { state.selected = a.id; refresh("albums", "listening", "color") } } },
        h("span", { class: "rank", title: "Drag to reorder: order is preference" }, String(i + 1).padStart(2, "0")),
        h("div", { style: { minWidth: 0 } },
          h("div", { class: "t" }, a.title || "Untitled album"),
          h("div", { class: "a" }, a.artist || "Artist"),
          h("div", { class: "swatches" }, (a.palette || []).map((c) => h("i", { style: { background: c.hex, flex: c.weight || 1 } })))),
        h("div", { class: "album-tools" },
          h("button", { class: "btn icon", "aria-label": "Move up", on: { click: (e) => { e.stopPropagation(); move(-1) } } }, "↑"),
          h("button", { class: "btn icon", "aria-label": "Move down", on: { click: (e) => { e.stopPropagation(); move(1) } } }, "↓"),
          h("button", { class: "btn icon", "aria-label": "Remove album", on: { click: (e) => {
            e.stopPropagation()
            albums().splice(i, 1)
            if (sel) state.selected = albums()[0]?.id ?? null
            changed("albums", "listening", "color")
          } } }, "×"))),
      sel && h("div", { class: "album-edit" },
        h("input", { type: "text", placeholder: "Album", value: a.title, "aria-label": "Album title", on: { input: (e) => { a.title = e.target.value; delete a.demo; $(".t", card).textContent = a.title || "Untitled album"; changed() } } }),
        h("input", { type: "text", placeholder: "Artist", value: a.artist, "aria-label": "Artist", on: { input: (e) => { a.artist = e.target.value; delete a.demo; $(".a", card).textContent = a.artist || "Artist"; changed() } } })),
    )
    list.append(card)
  })
  return [
    list,
    h("button", { class: "btn wide", on: { click: () => {
      const id = uid()
      albums().push({ id, title: "", artist: "", palette: [] })
      state.selected = id
      changed("albums", "listening", "color")
      setTimeout(() => $('.album[aria-current="true"] input')?.focus(), 0)
    } } }, "+ Add album"),
    h("p", { class: "note" }, "Order is preference: the first album runs through the centre of the sheet. Albums need a title and an artist to enter the poster."),
  ]
}

// 03 — listening data of the selected album
function buildListening() {
  const a = current()
  if (!a) return h("p", { class: "note" }, "Add an album to enter its listening data.")
  const { year, month } = state.recipe.data
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const first = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7 // monday first
  const set = new Set(a.days || [])
  const est = state.comp?.stats.estimated.filter((s) => s.startsWith(a.title + ":")).map((s) => s.split(": ")[1]) ?? []
  const favs = a.favorites || (a.favorites = [])
  return [
    h("p", { class: "note" }, h("strong", {}, a.title || "Untitled album"), " — everything here is optional."),
    h("div", { class: "grid3" },
      numberField("Plays", a.plays, (v) => { a.plays = v; changed() }),
      numberField("Minutes", a.minutes, (v) => { a.minutes = v; changed() }),
      numberField("Tracks", a.tracks, (v) => { a.tracks = v; changed() })),
    est.length ? h("p", { class: "note" }, `Estimated for now: ${est.join(", ")}.`) : null,
    h("div", { class: "field" },
      h("span", { class: "label-row" }, "Days you listened", h("output", {}, set.size ? `${set.size} days` : "auto")),
      h("div", { class: "calendar" },
        ["M", "T", "W", "T", "F", "S", "S"].map((d) => h("div", { class: "wd" }, d)),
        Array.from({ length: first }, () => h("span")),
        Array.from({ length: days }, (_, i) => {
          const d = i + 1
          return h("button", { class: "chip", "aria-pressed": String(set.has(d)), on: { click: () => {
            set.has(d) ? set.delete(d) : set.add(d)
            a.days = [...set].sort((x, y) => x - y)
            changed("listening")
          } } }, d)
        }))),
    h("div", { class: "field" },
      h("span", {}, "Favourite tracks"),
      h("div", { class: "favs" },
        favs.map((f, i) => h("div", { class: "fav" },
          h("input", { type: "text", value: f.title, placeholder: "Track", "aria-label": "Track", on: { change: (e) => { f.title = e.target.value; changed() } } }),
          h("input", { type: "number", min: 1, value: f.plays ?? "", placeholder: "plays", "aria-label": "Plays", on: { change: (e) => { f.plays = +e.target.value || null; changed() } } }),
          h("button", { class: "btn icon", "aria-label": "Remove track", on: { click: () => { favs.splice(i, 1); changed("listening") } } }, "×")))),
      h("button", { class: "btn small", on: { click: () => { favs.push({ title: "", plays: null }); refresh("listening") } } }, "+ Favourite track")),
    h("p", { class: "note" }, "Plays add rings (repetition), minutes set how far the ink spreads, the days set when it is dropped, favourites become the most saturated cores."),
  ]
}

// 04 — colour
async function paletteFromFile(file, a) {
  const bmp = await createImageBitmap(file)
  const c = new OffscreenCanvas(64, 64)
  c.getContext("2d").drawImage(bmp, 0, 0, 64, 64)
  bmp.close()
  const px = c.getContext("2d").getImageData(0, 0, 64, 64).data
  a.palette = extractPalette(px, 5).slice(0, 5).map((p) => ({ hex: p.hex, weight: +p.weight.toFixed(3) }))
  delete a.demo
  changed("albums", "color")
}
function buildColor() {
  const a = current()
  const st = S()
  return [
    a
      ? h("div", { class: "field" },
          h("span", { class: "label-row" }, a.title || "Untitled album", h("output", {}, a.palette?.length ? "" : "auto")),
          h("div", { class: "palette" },
            (a.palette || []).map((c, i) =>
              h("div", { class: "swatch", style: { background: c.hex }, title: c.hex },
                h("input", { type: "color", value: c.hex.toLowerCase(), "aria-label": `Colour ${i + 1}`, on: { input: (e) => { c.hex = e.target.value.toUpperCase(); e.target.parentElement.style.background = c.hex; changed() }, change: () => refresh("albums") } }),
                h("button", { "aria-label": "Remove colour", on: { click: () => { a.palette.splice(i, 1); changed("albums", "color") } } }, "×"))),
            (a.palette?.length ?? 0) < 6 &&
              h("button", { class: "swatch add", "aria-label": "Add colour", on: { click: () => { (a.palette ||= []).push({ hex: "#888888", weight: 0.15 }); changed("albums", "color") } } }, "+")),
          h("label", { class: "btn file" }, "Extract from a cover image",
            h("input", { type: "file", accept: "image/*", on: { change: (e) => e.target.files[0] && paletteFromFile(e.target.files[0], a) } })),
          h("p", { class: "note" }, "The cover only lends its colour: it is read on this device, reduced to five pigments in OKLab, and never drawn on the poster or stored."))
      : null,
    slider("Chroma", "chroma", { min: 0.4, max: 1.4, fmt: (v) => `${Math.round(v * 100)}%` }),
    h("div", { class: "field" },
      h("span", {}, "Paper"),
      h("div", { class: "papers" },
        Object.entries(PAPERS).map(([k, p]) =>
          h("button", { class: "chip", "aria-pressed": String(st.paper === k), on: { click: () => { st.paper = k; changed("color") } } }, h("i", { style: { background: p.hex } }), p.label)))),
  ]
}

// 05 — flow
const GLYPH = {
  flow: '<svg viewBox="0 0 30 30" fill="none" stroke="#c6c6c6" stroke-width="1.6"><path d="M3 22c6-10 10 2 16-8s8-6 8-6"/><path d="M3 15c6-9 10 3 16-6" opacity=".55"/></svg>',
  rings: '<svg viewBox="0 0 30 30" fill="none" stroke="#c6c6c6" stroke-width="1.6"><circle cx="13" cy="15" r="3"/><circle cx="13" cy="15" r="7" opacity=".75"/><circle cx="17" cy="15" r="11" opacity=".45"/></svg>',
  cloud: '<svg viewBox="0 0 30 30"><defs><radialGradient id="g"><stop offset="0" stop-color="#c6c6c6"/><stop offset="1" stop-color="#c6c6c6" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="16" r="10" fill="url(#g)"/><circle cx="19" cy="12" r="8" fill="url(#g)" opacity=".7"/></svg>',
}
const BLURB = {
  flow: "Combed along the month: long ribbons that cross.",
  rings: "Drops and vibration: rings that interfere.",
  cloud: "Breath and bleed: fields that open and merge.",
}
function buildFlow() {
  const st = S()
  return [
    h("div", { class: "families" },
      Object.entries(FAMILIES).map(([k, f]) => {
        const b = h("button", { class: "btn family", "aria-pressed": String(st.family === k), on: { click: () => { st.family = k; changed("flow") } } },
          h("span", { class: "glyph" }), h("b", {}, f.label), h("small", {}, BLURB[k]))
        b.firstChild.innerHTML = GLYPH[k]
        return b
      })),
    slider("Flow", "flow"),
    slider("Vibration", "vibration"),
    h("details", { class: "advanced" }, h("summary", {}, "More"),
      h("div", {}, slider("Turbulence", "turbulence"), slider("Density", "density"))),
  ]
}

// 06 — texture
function buildTexture() {
  return [
    slider("Grain", "grain"),
    slider("Bleed", "bleed"),
    h("details", { class: "advanced" }, h("summary", {}, "More"), h("div", {}, slider("Porosity", "porosity"))),
  ]
}

// 07 — composition
function buildComposition() {
  const st = S()
  return [
    h("div", { class: "field" }, h("span", {}, "The month's path"),
      seg(Object.entries(PATHS), st.path, (v) => { st.path = v; changed("composition") })),
    h("div", { class: "field" },
      h("span", { class: "label-row" }, "Seed", h("output", {}, `algorithm v${ALGORITHM}`)),
      h("div", { class: "row" },
        h("input", { type: "number", value: state.recipe.seed, "aria-label": "Seed", style: { flex: 1 }, on: { change: (e) => setSeed(+e.target.value || 0) } }),
        h("button", { class: "btn", on: { click: variation } }, "Variation")),
      state.seeds.length > 1 &&
        h("div", { class: "seeds" }, state.seeds.map((s) =>
          h("button", { class: "chip", "aria-pressed": String(s === state.recipe.seed), on: { click: () => setSeed(s) } }, s)))),
    h("p", { class: "note" }, "Same data, same seed and same algorithm version: the same poster. Another seed is a variation of the same month."),
    slider("Border", "border", { min: 0, max: 20, step: 1, fmt: (v) => `${v} mm` }),
    h("label", { class: "toggle" }, "Reading key on the poster",
      h("input", { type: "checkbox", checked: st.text, on: { change: (e) => { st.text = e.target.checked; changed() } } })),
  ]
}
function setSeed(s) {
  state.recipe.seed = s
  if (!state.seeds.includes(s)) state.seeds = [...state.seeds, s].slice(-6)
  changed("composition")
}
function variation() {
  if (!state.seeds.includes(state.recipe.seed)) state.seeds.push(state.recipe.seed)
  setSeed(Math.floor(Math.random() * 9000) + 1000)
}

// 08 — export
const exportBar = h("div", { class: "progress", hidden: true }, h("i"))
function buildExport() {
  return [
    h("button", { class: "btn primary wide", on: { click: () => exportPng(3508, "A3-300dpi") } }, "PNG · A3 · 300 dpi"),
    h("div", { class: "row" },
      h("button", { class: "btn small", on: { click: () => exportPng(1600, "screen") } }, "PNG · screen"),
      h("button", { class: "btn small", on: { click: exportSvg } }, "SVG · vector")),
    h("div", { class: "row" },
      h("button", { class: "btn small ghost", on: { click: exportRecipe } }, "Save recipe"),
      h("label", { class: "btn small ghost file" }, "Open recipe",
        h("input", { type: "file", accept: "application/json,.json", on: { change: (e) => e.target.files[0] && openRecipe(e.target.files[0]) } }))),
    exportBar,
    h("p", { class: "note" }, "A3 at 300 dpi is 3508 × 4961 px, in sRGB. The SVG has the ink shapes and the key, without grain or paper. The recipe holds the data, seed, version, settings and palettes needed to make this poster again."),
  ]
}
const fileName = (ext, tag = "") => {
  const { year, month } = state.recipe.data
  return `album-poster-${year}-${String(month).padStart(2, "0")}-seed${state.recipe.seed}${tag ? "-" + tag : ""}.${ext}`
}
function download(blob, name) {
  const url = URL.createObjectURL(blob)
  h("a", { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
async function exportPng(width, tag) {
  const comp = compose(state.recipe)
  const c = document.createElement("canvas")
  exportBar.hidden = false
  await renderPoster(comp, c, {
    width, makeCanvas: (w, hh) => new OffscreenCanvas(w, hh), meta: FONT,
    onProgress: (f) => { exportBar.firstChild.style.width = `${Math.round(f * 100)}%` },
  })
  c.toBlob((b) => { download(b, fileName("png", tag)); exportBar.hidden = true }, "image/png")
}
function exportSvg() {
  download(new Blob([posterSvg(compose(state.recipe), FONT)], { type: "image/svg+xml" }), fileName("svg"))
}
function exportRecipe() {
  const comp = compose(state.recipe)
  const recipe = {
    app: "album-poster",
    algorithm: ALGORITHM,
    seed: state.recipe.seed,
    data: state.recipe.data,
    settings: comp.settings,
    palette: comp.palette,
    stats: comp.stats,
    sheet: { ...SHEET, unit: "mm" },
    created: new Date().toISOString(),
  }
  download(new Blob([JSON.stringify(recipe, null, 2)], { type: "application/json" }), fileName("json", "recipe"))
}
async function openRecipe(file) {
  try {
    const r = JSON.parse(await file.text())
    if (!r.data?.albums) throw new Error("not a recipe")
    state.recipe = { seed: r.seed, data: r.data, settings: { ...DEFAULT_SETTINGS, ...r.settings } }
    state.selected = albums()[0]?.id ?? null
    if (r.algorithm !== ALGORITHM) alertLine(`Recipe made with v${r.algorithm}; this is v${ALGORITHM}: the poster may differ.`)
    changed()
    refreshAll()
  } catch {
    alertLine("That file is not an Album Poster recipe.")
  }
}
function alertLine(msg) {
  $("#stageInfo").lastElementChild.textContent = msg
}

// ── poster ───────────────────────────────────────────────────────────────────
const frame = $("#posterFrame")
let front = $("#posterA"), back = $("#posterB")
back.classList.add("back")
let ticket = 0
let timer = null
function schedule() {
  clearTimeout(timer)
  timer = setTimeout(draw, 90)
}
async function draw() {
  const my = ++ticket
  frame.classList.add("busy")
  await document.fonts.ready
  const comp = compose(state.recipe)
  state.comp = comp
  const target = Math.min(2000, Math.max(600, Math.round(frame.clientWidth * Math.min(2, devicePixelRatio || 1))))
  for (const width of [Math.min(420, target), target]) {
    await renderPoster(comp, back, { width, makeCanvas: (w, hh) => new OffscreenCanvas(w, hh), meta: FONT })
    if (my !== ticket) return
    swap()
    if (width === target) break
    await new Promise((r) => setTimeout(r, 30))
    if (my !== ticket) return
  }
  frame.classList.remove("busy")
  ambient(comp)
  info(comp)
}
function swap() {
  back.classList.remove("back")
  front.classList.add("back")
  ;[front, back] = [back, front]
  front.setAttribute("aria-label", "Generated poster")
  back.removeAttribute("aria-label")
}
function ambient(comp) {
  const [a, b] = comp.palette
  const st = $("#stage").style
  st.setProperty("--ambient-1", a ? a + "2b" : "transparent")
  st.setProperty("--ambient-2", b ? b + "22" : "transparent")
}
function info(comp) {
  const t = posterText(comp)
  $("#stageInfo").replaceChildren(
    h("span", {}, `${t.month} ${t.year} · ${t.line1}`),
    h("span", {}, `Seed ${comp.seed} · A3 297 × 420 mm${comp.stats.estimated.length ? " · some values estimated" : ""}`),
  )
}

// ── zoom ─────────────────────────────────────────────────────────────────────
const scroller = $("#stageScroll")
function fitWidth() {
  const cs = getComputedStyle(scroller)
  const w = scroller.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
  const hh = scroller.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
  return Math.max(160, Math.min(w, (hh * SHEET.w) / SHEET.h))
}
function applyZoom() {
  const fit = fitWidth()
  // 1:1 uses CSS millimetres (96 px per inch): close to, not exactly, paper size
  const w = state.zoom === "fit" ? fit : state.zoom === "real" ? (SHEET.w / 25.4) * 96 : fit * state.scale
  frame.style.setProperty("--pw", `${Math.round(w)}px`)
  scroller.style.placeItems = w > fit + 1 ? "start center" : "center"
}
$("#zoomFit").onclick = () => { state.zoom = "fit"; state.scale = 1; applyZoom(); schedule() }
$("#zoomReal").onclick = () => { state.zoom = "real"; applyZoom(); schedule() }
$("#zoomIn").onclick = () => { state.zoom = "scale"; state.scale = Math.min(4, (state.scale || 1) * 1.25); applyZoom(); schedule() }
$("#zoomOut").onclick = () => { state.zoom = "scale"; state.scale = Math.max(0.5, (state.scale || 1) / 1.25); applyZoom(); schedule() }
$("#variation").onclick = variation
$("#quickExport").onclick = () => exportPng(3508, "A3-300dpi")
$("#sheetHandle").onclick = () => openSheet(!$("#panel").classList.contains("open"))
new ResizeObserver(() => { applyZoom(); schedule() }).observe(scroller)

// ── start ────────────────────────────────────────────────────────────────────
$("#algo").textContent = ALGORITHM
$("#stageInfo").append(h("span"), h("span"))
mountGroups()
refreshAll()
if (matchMedia("(max-width: 760px)").matches) openSheet(false)
$("#demoFlag").hidden = !albums().some((a) => a.demo)
applyZoom()
schedule()
