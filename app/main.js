// Album Poster — editor. Everything runs in the browser: listening data and
// palettes stay on this device (localStorage). Only an album search leaves it,
// to Deezer and MusicBrainz (see lookup.js).
import { ALGORITHM, DEFAULT_SETTINGS, FAMILIES, PATHS, SHEET, compose } from "./engine/compose.js"
import { PAPERS, blueprintSvg, hoursAndMinutes, posterSvg, posterText, renderPoster } from "./engine/render.js"
import { describeCharacter } from "./engine/character.js"
import { readAlbum, searchAlbums } from "./lookup.js"
import { extractPalette } from "./engine/palette.js"
import { DEMO_RECIPE } from "./demo-data.js"
import { dots } from "./dots.js"
import { monthFromHistory, monthsIn, readExport } from "./importers/spotify/extended-history.js"
import { parsePieText } from "./importers/spotify-pie/screenshot.js"
import { toRecipeAlbums } from "./importers/normalized.js"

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
const VERSIONS = "album-poster/versions/v1"
const FONT = { display: '"Instrument Serif"', text: '"Instrument Sans"', displayFamily: "Instrument Serif", textFamily: "Instrument Sans" }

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
  versions: (() => { try { return JSON.parse(localStorage.getItem(VERSIONS)) || [] } catch { return [] } })(),
  compare: null,
}
state.recipe.settings = { ...DEFAULT_SETTINGS, ...state.recipe.settings }
state.selected = null
const S = () => state.recipe.settings
const albums = () => state.recipe.data.albums
const current = () => albums().find((a) => a.id === state.selected)
const uid = () => "a" + Math.random().toString(36).slice(2, 9)
const save = () => localStorage.setItem(STORE, JSON.stringify(state.recipe))

// ── groups ───────────────────────────────────────────────────────────────────
// The first thing is always the music: find an album by its name. Everything
// after that is optional and starts closed.
const GROUPS = [
  { id: "albums", title: "Albums", build: buildAlbums },
  { id: "import", title: "Import", build: buildImport, closed: true },
  { id: "period", title: "Month", build: buildPeriod, closed: true },
  { id: "flow", title: "Form", build: buildFlow, closed: true },
  { id: "color", title: "Colour & Paper", build: buildColor, closed: true },
  { id: "texture", title: "Texture", build: buildTexture, closed: true },
  { id: "composition", title: "Composition", build: buildComposition, closed: true },
  { id: "export", title: "Export", build: buildExport, closed: true },
]
// older names of parts that now live inside another group
const ALIAS = { listening: "albums", music: null }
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
      h("button", { class: "chip", "data-tab": g.id, on: { click: () => showTab(g.id) } }, g.title),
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
  for (const raw of new Set(ids.map((id) => (id in ALIAS ? ALIAS[id] : id)))) {
    const g = GROUPS.find((x) => x.id === raw)
    if (!g) continue
    // keep the search box (and what is typed in it) across refreshes
    if (raw === "albums" && searchBox.isConnected) {
      bodies.albums.replaceChildren(searchBox, ...[buildAlbumList()].flat(Infinity).filter(Boolean))
      continue
    }
    bodies[raw].replaceChildren(...[g.build()].flat(Infinity).filter((k) => k != null && k !== false))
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
/** a slider between two words, for one album's reading */
function bipolar(left, right, value, onSet) {
  const input = h("input", { type: "range", min: 0, max: 1, step: 0.01, value, "aria-label": `${left} to ${right}` })
  const paint = () => input.style.setProperty("--v", `${input.value * 100}%`)
  paint()
  input.addEventListener("input", () => { paint(); onSet(+input.value) })
  return h("label", { class: "field bipolar" }, input, h("span", { class: "ends" }, h("span", {}, left), h("span", {}, right)))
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

// what the poster is made of, at a glance (in the column's head)
function summary() {
  const st = state.comp?.stats
  const d = state.recipe.data
  $("#summary").textContent = st
    ? `${MONTHS[d.month - 1]} ${d.year} · ${st.albums} ${st.albums === 1 ? "album" : "albums"} · ${st.tracks} tracks · ${hoursAndMinutes(st.minutes)}`
    : ""
}

// 02 — month
function buildPeriod() {
  const d = state.recipe.data
  return [
    h("div", { class: "months" },
      MONTHS.map((m, i) =>
        h("button", { class: "chip", "aria-pressed": String(d.month === i + 1), on: { click: () => { d.month = i + 1; changed("period", "albums") } } }, m))),
    h("div", { class: "stepper" },
      h("button", { class: "btn", "aria-label": "Previous year", on: { click: () => { d.year--; changed("period") } } }, "−"),
      h("div", { class: "value" }, d.year),
      h("button", { class: "btn", "aria-label": "Next year", on: { click: () => { d.year++; changed("period") } } }, "+")),
    h("p", { class: "note" }, "Each cell of the poster's grid is a day of this month. What you heard first is laid down first, and later listening pushes it outward."),
  ]
}

// 02 — import: the person's own Spotify history (JSON), or a Spotify Pie
// screenshot read with their help. Read on this device; nothing is uploaded.
// See docs/IMPORTERS.md.
const imp = { streams: null, files: [], skipped: 0, month: null, pick: new Set(), error: "", pie: null, pieImage: null }
const keyOf = (a) => `${a.title}␟${a.artist}`.toLowerCase()
function importedMonth() {
  if (!imp.streams || !imp.month) return null
  return monthFromHistory(imp.streams, { ...imp.month, files: imp.files })
}
async function readHistoryFiles(files) {
  imp.error = ""
  try {
    const arrays = await Promise.all([...files].map(async (f) => JSON.parse(await f.text())))
    const { streams, skipped } = readExport(arrays)
    if (!streams.length) throw new Error("No music streams were found in these files.")
    imp.streams = streams
    imp.skipped = skipped
    imp.files = [...files].map((f) => f.name)
    const months = monthsIn(streams)
    const d = state.recipe.data
    imp.month = months.find((m) => m.year === d.year && m.month === d.month) ?? months[0]
    imp.pick = new Set(importedMonth().albums.slice(0, 8).map(keyOf))
  } catch (e) {
    imp.streams = null
    imp.error = e instanceof SyntaxError ? "This file is not JSON. Choose the Streaming_History_Audio_*.json files from your Spotify data." : String(e.message ?? e)
  }
  refresh("import")
}
function useImported(month) {
  const chosen = { ...month, albums: month.albums.filter((a) => imp.pick.has(keyOf(a))) }
  if (!chosen.albums.length) return
  const d = state.recipe.data
  if (albums().every((a) => a.demo) || d.year !== month.period.year || d.month !== month.period.month) d.albums = []
  d.year = month.period.year
  d.month = month.period.month
  for (const a of toRecipeAlbums(chosen, { uid })) {
    const same = albums().find((x) => keyOf(x) === keyOf(a))
    if (same) Object.assign(same, { minutes: a.minutes, plays: a.plays, days: a.days, favorites: a.favorites, imported: a.imported })
    else albums().push(a)
  }
  changed("albums", "period", "import", "color")
  showTab("albums")
}
async function readCovers(btn) {
  const todo = albums().filter((a) => a.imported && !a.palette?.length && !a.failed)
  for (const [i, a] of todo.entries()) {
    btn.textContent = `Reading ${i + 1} of ${todo.length}…`
    try {
      const found = await searchAlbums(`${a.artist} ${a.title}`)
      const norm = (x) => x.toLowerCase().replace(/\s*[([].*?[)\]]\s*/g, "").trim()
      const hit = found.find((r) => norm(r.title) === norm(a.title)) ?? found.find((r) => norm(r.title).startsWith(norm(a.title)))
      if (!hit) { a.failed = true; continue }
      const read = await readAlbum(hit.id)
      // the listening stays the history's; the album lends colours and its reading
      for (const k of ["year", "tracks", "albumMinutes", "genres", "tags", "tempo", "loudness", "length", "character", "palette", "source"]) if (read[k] != null) a[k] = read[k]
    } catch { a.failed = true }
    changed("albums", "color")
  }
  refresh("import")
}
function buildImport() {
  const month = importedMonth()
  const fileInput = h("input", { type: "file", accept: "application/json,.json", multiple: true, on: { change: (e) => e.target.files.length && readHistoryFiles(e.target.files) } })
  const parts = [
    h("div", { class: "field" },
      h("span", { class: "label-row" }, "Spotify listening history"),
      h("p", { class: "note" }, "On spotify.com: Account → Privacy → download your data → ", h("strong", {}, "Extended streaming history"), ". Choose the Streaming_History_Audio files here. They are read on this device and never uploaded."),
      h("label", { class: "btn wide file" }, imp.streams ? `${imp.files.length} file${imp.files.length > 1 ? "s" : ""} read · choose others` : "Choose JSON files", fileInput),
      imp.error && h("p", { class: "note warn", role: "alert" }, imp.error)),
  ]
  if (month) {
    const months = monthsIn(imp.streams)
    parts.push(
      h("label", { class: "field" }, h("span", {}, "Month"),
        h("select", { on: { change: (e) => { const [y, m] = e.target.value.split("-").map(Number); imp.month = { year: y, month: m }; imp.pick = new Set(importedMonth().albums.slice(0, 8).map(keyOf)); refresh("import") } } },
          months.map((m) => h("option", { value: `${m.year}-${m.month}`, selected: m.year === imp.month.year && m.month === imp.month.month }, `${MONTHS[m.month - 1]} ${m.year} · ${hoursAndMinutes(m.minutes)}`)))),
      h("p", { class: "note" }, `${month.albums.length} albums · ${month.playCounts.total} plays (30 s or more) · ${hoursAndMinutes(month.listeningDuration.minutes)} · the whole month, not "top tracks".`),
      h("div", { class: "import-list", role: "group", "aria-label": "Albums of the month" },
        month.albums.slice(0, 40).map((a) => {
          const k = keyOf(a)
          return h("label", { class: "import-row" },
            h("input", { type: "checkbox", checked: imp.pick.has(k), on: { change: (e) => { e.target.checked ? imp.pick.add(k) : imp.pick.delete(k); refresh("import") } } }),
            h("span", { class: "import-main" }, h("b", {}, a.title), h("small", {}, `${a.artist} · ${a.plays} plays · ${hoursAndMinutes(a.minutes)} · ${a.days.length} days${a.favorites.length ? ` · ♥ ${a.favorites.map((f) => f.title).join(", ")}` : ""}`)))
        })),
      ...month.notes.map((n) => h("p", { class: "note" }, n)),
      h("button", { class: "btn primary wide", disabled: !imp.pick.size, on: { click: () => useImported(month) } }, `Use ${imp.pick.size} album${imp.pick.size === 1 ? "" : "s"} for ${MONTHS[month.period.month - 1]} ${month.period.year}`),
    )
  }
  if (albums().some((a) => a.imported && !a.palette?.length && !a.failed)) {
    const b = h("button", { class: "btn wide", on: { click: () => readCovers(b) } }, "Read covers and music")
    parts.push(b, h("p", { class: "note" }, "Sends each imported album's title and artist to Deezer and MusicBrainz, to borrow the cover's colours and the music's reading. Your listening numbers stay here."))
  }
  // Spotify Pie: a screenshot, read with your help
  const pieText = h("textarea", { rows: 6, placeholder: "Paste the text of the screenshot here, or type it:\nTop genres\nindie pop 32%\n…\nTop artists\n…", "aria-label": "Text of the Spotify Pie screenshot" })
  if (imp.pie?.text) pieText.value = imp.pie.text
  parts.push(
    h("details", { class: "advanced", open: Boolean(imp.pieImage || imp.pie) }, h("summary", {}, "Spotify Pie screenshot"),
      h("div", {},
        h("p", { class: "note" }, "Spotify Pie has no export. Open the screenshot, copy its text with your system (Live Text on iPhone and Mac, Text Extractor on Windows, Google Lens on Android) and paste it below. Review every line: nothing is read without you."),
        h("label", { class: "btn small ghost file" }, "Show a screenshot", h("input", { type: "file", accept: "image/*", on: { change: (e) => { const f = e.target.files[0]; if (!f) return; if (imp.pieImage) URL.revokeObjectURL(imp.pieImage); imp.pieImage = URL.createObjectURL(f); refresh("import") } } })),
        imp.pieImage && h("img", { class: "pie-shot", src: imp.pieImage, alt: "Your Spotify Pie screenshot (shown only here)" }),
        pieText,
        h("button", { class: "btn small", on: { click: () => { imp.pie = { text: pieText.value, data: parsePieText(pieText.value, state.recipe.data) }; refresh("import") } } }, "Read the text"),
        imp.pie?.data && h("div", { class: "pie-review" },
          imp.pie.data.genres.length ? h("p", { class: "note" }, h("strong", {}, "Genres: "), imp.pie.data.genres.map((g) => g.name + (g.share != null ? ` ${Math.round(g.share * 100)}%` : "")).join(" · ")) : null,
          imp.pie.data.artists.length ? h("div", { class: "field" }, h("span", {}, "Artists: search their albums"),
            h("div", { class: "tags" }, imp.pie.data.artists.map((a) => h("button", { class: "chip", type: "button", on: { click: () => { showTab("albums"); searchInput.value = a.name; searchInput.dispatchEvent(new Event("input")); searchInput.focus() } } }, a.name)))) : null,
          ...imp.pie.data.notes.map((n) => h("p", { class: "note" }, n)))))
  )
  return parts
}

// 01 — albums: find by name, then everything else is optional
const searchInput = h("input", { type: "search", placeholder: "Album or artist", "aria-label": "Search an album or artist", autocomplete: "off", spellcheck: "false" })
const searchResults = h("div", { class: "results", role: "listbox", "aria-label": "Albums found" })
const searchStatus = h("p", { class: "note search-status", role: "status", "aria-live": "polite" })
const searchBox = h("div", { class: "search" },
  h("label", { class: "search-label", for: "albumSearch" }, "Add an album"),
  h("div", { class: "search-field" }, searchInput),
  searchStatus,
  searchResults)
searchInput.id = "albumSearch"
let searchTimer = null, searchTicket = 0
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer)
  const q = searchInput.value
  if (!q.trim()) { searchResults.replaceChildren(); searchStatus.textContent = ""; return }
  searchTimer = setTimeout(async () => {
    const my = ++searchTicket
    searchStatus.textContent = "Searching…"
    try {
      const found = await searchAlbums(q)
      if (my !== searchTicket) return
      searchStatus.textContent = found.length ? "" : "Nothing found. Try the artist's name, or add the album by hand below."
      searchResults.replaceChildren(...found.map((r) =>
        h("button", { class: "result", role: "option", type: "button", on: { click: () => addFound(r) } },
          h("span", { class: "t" }, r.title), h("span", { class: "a" }, `${r.artist}${r.tracks ? ` · ${r.tracks} tracks` : ""}`))))
    } catch {
      if (my === searchTicket) searchStatus.textContent = "The search did not answer. Check the connection, or add the album by hand below."
    }
  }, 320)
})
searchInput.addEventListener("keydown", (e) => { if (e.key === "Enter") searchResults.querySelector(".result")?.click() })

async function addFound(r) {
  // the demonstration albums leave as soon as real music arrives
  if (albums().every((a) => a.demo)) state.recipe.data.albums = []
  const a = { id: uid(), title: r.title, artist: r.artist, tracks: r.tracks, palette: [], loading: "Reading the album" }
  albums().push(a)
  state.selected = a.id
  searchInput.value = ""
  searchResults.replaceChildren()
  searchStatus.textContent = ""
  changed("albums")
  try {
    const read = await readAlbum(r.id, (stage) => { a.loading = stage; refresh("albums") })
    Object.assign(a, read)
  } catch {
    a.failed = true
  }
  delete a.loading
  changed("albums", "color")
}

let dragId = null
function buildAlbums() {
  return [searchBox, buildAlbumList()]
}
function buildAlbumList() {
  const list = h("div", { class: "albums" })
  albums().forEach((a, i) => {
    const sel = a.id === state.selected
    const move = (dir) => {
      const arr = albums(), j = i + dir
      if (j < 0 || j >= arr.length) return
      ;[arr[i], arr[j]] = [arr[j], arr[i]]
      changed("albums")
    }
    const ch = a.character
    const reading = a.loading ? a.loading + "…"
      : a.failed ? "Could not read it: the colours and the reading are estimated."
      : ch ? [ch.genre, ...describeCharacter({ energy: a.energy ?? ch.energy, valence: a.valence ?? ch.valence, length: a.length ?? ch.length })].filter(Boolean).join(" · ")
      : a.imported ? `From your Spotify history: ${a.plays ?? "?"} plays · ${hoursAndMinutes(a.minutes ?? 0)} · ${a.days?.length ?? 0} days. Colours not read yet (Import → Read covers).`
      : "Not read yet: add it by search, or set it by hand."
    const card = h("div", {
      class: "album" + (a.loading ? " loading" : ""), "aria-current": String(sel), draggable: "true",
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
      h("div", { class: "album-row", on: { click: () => { state.selected = sel ? null : a.id; refresh("albums", "color") } } },
        h("span", { class: "rank", title: "Drag to reorder: order is preference" }, String(i + 1).padStart(2, "0")),
        h("div", { style: { minWidth: 0 } },
          h("div", { class: "t" }, a.title || "Untitled album"),
          h("div", { class: "a" }, a.artist || "Artist"),
          h("div", { class: "reading" }, reading),
          h("div", { class: "swatches" }, (a.palette || []).map((c) => h("i", { style: { background: c.hex, flex: c.weight || 1 } })))),
        h("div", { class: "album-tools" },
          h("button", { class: "btn icon", "aria-label": "Move up", on: { click: (e) => { e.stopPropagation(); move(-1) } } }, "↑"),
          h("button", { class: "btn icon", "aria-label": "Move down", on: { click: (e) => { e.stopPropagation(); move(1) } } }, "↓"),
          h("button", { class: "btn icon", "aria-label": "Remove album", on: { click: (e) => {
            e.stopPropagation()
            albums().splice(i, 1)
            if (sel) state.selected = null
            changed("albums", "color")
          } } }, "×"))),
      sel && !a.loading && albumDetail(a),
    )
    list.append(card)
  })
  return [
    list,
    h("div", { class: "row quiet" },
      h("button", { class: "btn small ghost", on: { click: () => {
        if (albums().every((x) => x.demo)) state.recipe.data.albums = []
        const id = uid()
        albums().push({ id, title: "", artist: "", palette: [] })
        state.selected = id
        changed("albums", "color")
        setTimeout(() => $('.album[aria-current="true"] input[type="text"]')?.focus(), 0)
      } } }, "+ Add by hand"),
      h("button", { class: "btn small ghost", on: { click: () => { state.recipe = structuredClone(DEMO_RECIPE); state.recipe.settings = { ...DEFAULT_SETTINGS }; state.selected = null; changed(); refreshAll() } } }, "Demo"),
      h("label", { class: "btn small ghost file" }, "Open recipe",
        h("input", { type: "file", accept: "application/json,.json", on: { change: (e) => e.target.files[0] && openRecipe(e.target.files[0]) } }))),
    h("p", { class: "note" }, "Searching sends only what you type to Deezer and MusicBrainz. The cover is read here for its colours: it is never drawn on the poster, and never kept. Order is preference: the first album leads."),
  ]
}

// one album, opened: its reading (editable), then the optional listening data
function albumDetail(a) {
  const ch = a.character ?? {}
  const facts = [
    a.genres?.length ? a.genres.join(", ") : null,
    a.tempo ? `${Math.round(a.tempo)} bpm` : null,
    (a.length ?? ch.length) ? `${Math.floor((a.length ?? ch.length) / 60)}:${String(Math.round((a.length ?? ch.length) % 60)).padStart(2, "0")} per song` : null,
  ].filter(Boolean).join(" · ")
  const tags = (a.tags ?? []).slice(0, 6).map((t) => t.name)
  return h("div", { class: "album-detail" },
    h("div", { class: "field" },
      h("span", {}, "What it is like"),
      ch.sources?.length ? h("p", { class: "note" }, `Read from its ${ch.sources.filter((x) => x !== "demo").join(", ") || "demonstration values"}.`) : null,
      facts && h("p", { class: "facts" }, facts),
      tags.length ? h("div", { class: "tags" }, tags.map((t) => h("span", {}, t))) : null,
      bipolar("Calm", "Agitated", a.energy ?? ch.energy ?? 0.5, (v) => { a.energy = v; changed() }),
      bipolar("Melancholic", "Joyful", a.valence ?? ch.valence ?? 0.5, (v) => { a.valence = v; changed() }),
      (a.energy != null || a.valence != null) && h("button", { class: "btn small ghost", on: { click: () => { delete a.energy; delete a.valence; changed("albums") } } }, "Back to the reading")),
    h("details", { class: "advanced" }, h("summary", {}, "Listening (optional)"), h("div", {}, buildListening(a))),
    h("details", { class: "advanced" }, h("summary", {}, "Title and artist"),
      h("div", {},
        h("input", { type: "text", placeholder: "Album", value: a.title, "aria-label": "Album title", on: { change: (e) => { a.title = e.target.value; delete a.demo; changed("albums") } } }),
        h("input", { type: "text", placeholder: "Artist", value: a.artist, "aria-label": "Artist", on: { change: (e) => { a.artist = e.target.value; delete a.demo; changed("albums") } } }))),
  )
}

// listening data of one album
function buildListening(a) {
  const { year, month } = state.recipe.data
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const first = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7 // monday first
  const set = new Set(a.days || [])
  const favs = a.favorites || (a.favorites = [])
  return [
    h("div", { class: "grid3" },
      numberField("Plays", a.plays, (v) => { a.plays = v; changed() }, { placeholder: "once" }),
      numberField("Minutes", a.minutes, (v) => { a.minutes = v; changed() }),
      numberField("Tracks", a.tracks, (v) => { a.tracks = v; changed() })),
    h("div", { class: "field" },
      h("span", { class: "label-row" }, "Days you listened", h("output", {}, set.size ? `${set.size} days` : "auto")),
      h("div", { class: "calendar" },
        ["M", "T", "W", "T", "F", "S", "S"].map((d) => h("div", { class: "wd" }, d)),
        Array.from({ length: first }, () => h("span")),
        Array.from({ length: days }, (_, i) => {
          const d = i + 1
          return h("button", { class: "chip", "aria-pressed": String(set.has(d)), on: { click: (e) => {
            set.has(d) ? set.delete(d) : set.add(d)
            a.days = [...set].sort((x, y) => x - y)
            e.currentTarget.setAttribute("aria-pressed", String(set.has(d)))
            changed()
          } } }, d)
        }))),
    h("div", { class: "field" },
      h("span", {}, "Favourite tracks: the goals"),
      h("div", { class: "favs" },
        favs.map((f, i) => h("div", { class: "fav" },
          h("input", { type: "text", value: f.title, placeholder: "Track", "aria-label": "Track", on: { change: (e) => { f.title = e.target.value; changed() } } }),
          h("input", { type: "number", min: 1, value: f.plays ?? "", placeholder: "plays", "aria-label": "Plays", on: { change: (e) => { f.plays = +e.target.value || null; changed() } } }),
          h("button", { class: "btn icon", "aria-label": "Remove track", on: { click: () => { favs.splice(i, 1); changed("albums") } } }, "×")))),
      h("button", { class: "btn small", on: { click: () => { favs.push({ title: "", plays: null }); refresh("albums") } } }, "+ Favourite track")),
    h("p", { class: "note" }, "Without these, the album counts as heard once, start to end, on days the seed picks. Plays add rings, minutes spread the ink, days place it in the grid, favourites become goals with a gravity field."),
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
  const a = current() ?? albums()[0]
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
          h("p", { class: "note" }, "Found albums bring their cover's colours. The cover only lends them: it is read on this device, reduced to five pigments in OKLab, and never drawn on the poster nor stored."))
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
  waves: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1"><ellipse cx="15" cy="15" rx="12" ry="8" transform="rotate(-18 15 15)"/><ellipse cx="15" cy="15" rx="10" ry="6.4" transform="rotate(-8 15 15)"/><ellipse cx="15" cy="15" rx="8" ry="5" transform="rotate(4 15 15)"/><ellipse cx="15" cy="15" rx="6" ry="3.6" transform="rotate(16 15 15)"/></svg>',
  auto: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 10c5-4 8 4 13 0" /><circle cx="22" cy="10" r="4" opacity=".75"/><path d="M5 22c3-3 6-3 9 0s6 3 9 0" opacity=".55"/></svg>',
  flow: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 22c6-10 10 2 16-8s8-6 8-6"/><path d="M3 15c6-9 10 3 16-6" opacity=".55"/></svg>',
  rings: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="13" cy="15" r="3"/><circle cx="13" cy="15" r="7" opacity=".75"/><circle cx="17" cy="15" r="11" opacity=".45"/></svg>',
  cloud: '<svg viewBox="0 0 30 30"><defs><radialGradient id="g"><stop offset="0" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="16" r="10" fill="url(#g)"/><circle cx="19" cy="12" r="8" fill="url(#g)" opacity=".7"/></svg>',
}
const BLURB = {
  waves: "One ribbon of hairline loops, read from the centre out: day 1 inside, the last day outside. The music bends it, the covers colour it.",
  auto: "Each album moves the water its own way: agitated music combs, rhythmic music vibrates, calm music breathes.",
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
    buildVersions(),
    slider("Border", "border", { min: 0, max: 20, step: 1, fmt: (v) => `${v} mm` }),
    h("label", { class: "toggle" }, "Reading key on the poster",
      h("input", { type: "checkbox", checked: st.text, on: { change: (e) => { st.text = e.target.checked; changed() } } })),
  ]
}
// versions: keep a poster to compare with, or to go back to
function buildVersions() {
  const list = h("div", { class: "versions" },
    state.versions.map((v, i) =>
      h("div", { class: "version", "aria-current": String(state.compare === i) },
        h("img", { src: v.thumb, alt: `Kept version ${i + 1}` }),
        h("div", { class: "v-meta" }, h("b", {}, `Seed ${v.recipe.seed}`), h("span", {}, `${FAMILIES[v.recipe.settings.family]?.label ?? ""} · ${v.recipe.data.albums.length} albums`)),
        h("div", { class: "v-tools" },
          h("button", { class: "btn small", "aria-pressed": String(state.compare === i), on: { click: () => setCompare(state.compare === i ? null : i) } }, "Compare"),
          h("button", { class: "btn small ghost", on: { click: () => restoreVersion(i) } }, "Restore"),
          h("button", { class: "btn icon", "aria-label": "Forget version", on: { click: () => forgetVersion(i) } }, "×")))))
  return h("div", { class: "field" },
    h("span", { class: "label-row" }, "Versions", h("output", {}, state.versions.length ? `${state.versions.length} kept` : "")),
    list,
    h("button", { class: "btn wide", on: { click: keepVersion } }, "Keep this version"))
}
function storeVersions() {
  try { localStorage.setItem(VERSIONS, JSON.stringify(state.versions)) } catch { state.versions.shift(); storeVersions() }
}
function keepVersion() {
  const c = document.createElement("canvas")
  c.width = 300
  c.height = Math.round((300 * SHEET.h) / SHEET.w)
  c.getContext("2d").drawImage(front, 0, 0, c.width, c.height)
  state.versions = [...state.versions, { recipe: structuredClone(state.recipe), thumb: c.toDataURL("image/jpeg", 0.82) }].slice(-8)
  storeVersions()
  setCompare(state.versions.length - 1)
}
function restoreVersion(i) {
  state.recipe = structuredClone(state.versions[i].recipe)
  state.selected = albums()[0]?.id ?? null
  setCompare(null)
  changed()
  refreshAll()
}
function forgetVersion(i) {
  state.versions.splice(i, 1)
  storeVersions()
  setCompare(state.compare === i ? null : state.compare > i ? state.compare - 1 : state.compare)
}
function setCompare(i) {
  state.compare = i
  const pane = $("#comparePane")
  pane.hidden = i == null
  $("#stageScroll").classList.toggle("comparing", i != null)
  $("#compareBtn").setAttribute("aria-pressed", String(i != null))
  $("#compareBtn").disabled = !state.versions.length
  if (i != null) {
    const v = state.versions[i]
    $("#compareImg").src = v.thumb
    $("#compareCap").textContent = `Kept · seed ${v.recipe.seed} · ${FAMILIES[v.recipe.settings.family]?.label ?? ""}`
  }
  refresh("composition")
  applyZoom()
  schedule()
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
let exporting = false
async function exportPng(width, tag) {
  if (exporting) return
  exporting = true
  const qe = $("#quickExport")
  const label = qe.textContent
  exportBar.hidden = false
  const progress = (f) => {
    exportBar.firstChild.style.width = `${Math.round(f * 100)}%`
    qe.textContent = f < 1 ? `${Math.round(f * 100)}%` : label
  }
  try {
    const blob = await renderJob({ kind: "png", recipe: structuredClone(state.recipe), width }, progress)
    download(blob, fileName("png", tag))
    alertLine(`Exported ${width} × ${Math.round((width * SHEET.h) / SHEET.w)} px.`)
  } catch (e) {
    alertLine(`Export failed: ${e.message}`)
  } finally {
    exporting = false
    exportBar.hidden = true
    qe.textContent = label
  }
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
// Rendering runs in a module worker (render-worker.js); browsers without
// module workers or OffscreenCanvas fall back to this thread.
let worker = null
try {
  if ("OffscreenCanvas" in self && "transferToImageBitmap" in OffscreenCanvas.prototype) worker = new Worker("render-worker.js", { type: "module" })
} catch { worker = null }
let jobId = 0
const jobs = new Map()
if (worker) {
  worker.onmessage = ({ data }) => {
    const j = jobs.get(data.id)
    if (!j) return data.bitmap?.close()
    if (data.progress != null) return j.progress?.(data.progress)
    jobs.delete(data.id)
    data.error ? j.reject(new Error(data.error)) : j.resolve(data.bitmap ?? data.blob)
  }
  worker.onerror = () => { worker = null; for (const j of jobs.values()) j.reject(new Error("worker")); jobs.clear() }
}
function renderJob(job, progress) {
  if (!worker) return renderHere(job, progress)
  const id = ++jobId
  // a newer preview replaces an older one: the older promise never settles
  if (job.kind === "preview") for (const [k, j] of jobs) if (j.kind === "preview") jobs.delete(k)
  return new Promise((resolve, reject) => {
    jobs.set(id, { resolve, reject, progress, kind: job.kind })
    worker.postMessage({ ...job, id })
  }).catch((e) => (e.message === "worker" ? renderHere(job, progress) : Promise.reject(e)))
}
async function renderHere(job, progress) {
  await document.fonts.ready
  const c = new OffscreenCanvas(1, 1)
  await renderPoster(compose(job.recipe), c, { width: job.width, makeCanvas: (w, hh) => new OffscreenCanvas(w, hh), meta: FONT, onProgress: progress })
  return job.kind === "png" ? c.convertToBlob({ type: "image/png" }) : c.transferToImageBitmap()
}
async function draw() {
  const my = ++ticket
  frame.classList.add("busy")
  const comp = compose(state.recipe)
  state.comp = comp
  summary()
  blueprint(comp)
  ambient(comp)
  info(comp)
  const target = Math.min(2000, Math.max(600, Math.round(frame.clientWidth * Math.min(2, devicePixelRatio || 1))))
  const t0 = performance.now()
  for (const width of [Math.min(420, target), target]) {
    let bitmap
    try { bitmap = await renderJob({ kind: "preview", recipe: structuredClone(state.recipe), width }) } catch (e) { alertLine(`Could not draw the poster: ${e.message}`); break }
    if (my !== ticket) return bitmap.close?.()
    back.width = bitmap.width
    back.height = bitmap.height
    back.getContext("2d").drawImage(bitmap, 0, 0)
    bitmap.close?.()
    swap()
    if (width === target) break
  }
  frame.classList.remove("busy")
  frame.dataset.ms = Math.round(performance.now() - t0)
}
function swap() {
  back.classList.remove("back")
  front.classList.add("back")
  ;[front, back] = [back, front]
  front.setAttribute("aria-label", "Generated poster")
  back.removeAttribute("aria-label")
}
function blueprint(comp) {
  const on = $("#blueprintBtn").getAttribute("aria-pressed") === "true"
  const layer = $("#blueprint")
  layer.hidden = !on
  if (on) layer.innerHTML = blueprintSvg(comp)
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
  const cw = state.compare != null ? (w - 24) / 2 : w
  return Math.max(140, Math.min(cw, (hh * SHEET.w) / SHEET.h))
}
function applyZoom() {
  const fit = fitWidth()
  // 1:1 uses CSS millimetres (96 px per inch): close to, not exactly, paper size
  const w = state.zoom === "fit" ? fit : state.zoom === "real" ? (SHEET.w / 25.4) * 96 : fit * state.scale
  frame.style.setProperty("--pw", `${Math.round(w)}px`)
  $("#comparePane").style.setProperty("--pw", `${Math.round(w)}px`)
  scroller.style.placeItems = w > fit + 1 ? "start center" : "center"
}
$("#zoomFit").onclick = () => { state.zoom = "fit"; state.scale = 1; applyZoom(); schedule() }
$("#zoomReal").onclick = () => { state.zoom = "real"; applyZoom(); schedule() }
$("#zoomIn").onclick = () => { state.zoom = "scale"; state.scale = Math.min(4, (state.scale || 1) * 1.25); applyZoom(); schedule() }
$("#zoomOut").onclick = () => { state.zoom = "scale"; state.scale = Math.max(0.5, (state.scale || 1) / 1.25); applyZoom(); schedule() }
$("#variation").onclick = variation
$("#blueprintBtn").onclick = () => {
  const b = $("#blueprintBtn")
  b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"))
  if (state.comp) blueprint(state.comp)
}
$("#compareBtn").onclick = () => setCompare(state.compare == null ? state.versions.length - 1 : null)
$("#quickExport").onclick = () => exportPng(3508, "A3-300dpi")
$("#sheetHandle").onclick = () => openSheet(!$("#panel").classList.contains("open"))
new ResizeObserver(() => { applyZoom(); schedule() }).observe(scroller)

// ── back to home ────────────────────────────────────────────────────────────
// The recipe is saved on every change, so leaving never loses the poster. The
// dialog only says so, and lets the person drop the draft. Coming from the
// home page, going back returns to the same place on it (history.back).
function goHome() {
  const ref = document.referrer && new URL(document.referrer)
  const home = new URL("../", location.href)
  if (ref && ref.origin === location.origin && ref.pathname === home.pathname && history.length > 1) history.back()
  else location.assign(home.href)
}
for (const a of document.querySelectorAll("[data-home]")) {
  a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    if (localStorage.getItem(STORE) == null) return goHome()
    const dlg = $("#leaveDlg")
    dlg.returnValue = ""
    dlg.showModal()
  })
}
$("#leaveDlg").addEventListener("close", () => {
  const v = $("#leaveDlg").returnValue
  if (v === "keep") { save(); goHome() }
  else if (v === "discard") { localStorage.removeItem(STORE); goHome() }
})
// the device's back button and closing the tab: the draft is already kept
addEventListener("pagehide", () => { if (localStorage.getItem(STORE) != null) save() })

// ── start ────────────────────────────────────────────────────────────────────
$("#algo").textContent = ALGORITHM
$("#stageInfo").append(h("span"), h("span"))
dots($("#stage"))
mountGroups()
refreshAll()
if (matchMedia("(max-width: 760px)").matches) openSheet(false)
$("#demoFlag").hidden = !albums().some((a) => a.demo)
$("#compareBtn").disabled = !state.versions.length
applyZoom()
schedule()
