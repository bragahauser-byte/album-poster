// Album Poster — editor. Everything runs in the browser: listening data and
// palettes stay on this device (localStorage). Only an album search leaves it,
// to Deezer and MusicBrainz (see lookup.js), and, when the person chooses to
// publish, the poster's image and the name they type (see gallery.js).
// Every visible word comes from locales/<lang>.json through t().
import { ALGORITHM, DEFAULT_SETTINGS, FAMILIES, PATHS, SHEET, compose } from "./engine/compose.js"
import { PAPERS, blueprintSvg, posterSvg, posterText, renderPoster } from "./engine/render.js"
import { fieldBlueprint } from "./engine/blueprint.js"
import { LAYOUTS } from "./engine/field.js"
import { describeCharacter } from "./engine/character.js"
import { readAlbum, readSong, searchAlbums, searchSongs } from "./lookup.js"
import { GENRES, genreByKey, genreRecipe } from "./genres.js"
import { extractPalette } from "./engine/palette.js"
import { DEMO_RECIPE } from "./demo-data.js"
import { dots } from "./dots.js"
import { monthFromHistory, monthsIn, readExport } from "./importers/spotify/extended-history.js"
import { parsePieText } from "./importers/spotify-pie/screenshot.js"
import { toRecipeAlbums } from "./importers/normalized.js"
import { applyDom, dict, langSwitch, onLang, savedLang, setLang, t, tr } from "./i18n.js"
import { GalleryError, NAME_MAX, cleanName, galleryReady, publishPoster } from "./gallery.js"

const $ = (s, r = document) => r.querySelector(s)
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "on") for (const [ev, f] of Object.entries(v)) e.addEventListener(ev, f)
    else if (k === "style" && typeof v === "object") Object.assign(e.style, v)
    else if (k === "html") e.innerHTML = v
    else if (v === true) e.setAttribute(k, "")
    else if (v !== false && v != null) e.setAttribute(k, v)
  }
  e.append(...kids.flat().filter((k) => k != null && k !== false))
  return e
}
const STORE = "album-poster/recipe/v1"
const VERSIONS = "album-poster/versions/v1"
const FONT = { display: '"Instrument Serif"', text: '"Instrument Sans"', displayFamily: "Instrument Serif", textFamily: "Instrument Sans" }
const meta = () => ({ ...FONT, tr })
const i18nJob = () => ({ lang: tr.lang, dict })
const dur = (m) => tr.duration(m ?? 0)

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
const S = () => state.recipe.settings
const albums = () => state.recipe.data.albums
const uid = () => "a" + Math.random().toString(36).slice(2, 9)
const save = () => localStorage.setItem(STORE, JSON.stringify(state.recipe))
// what the poster is made from: albums, songs or a genre (the search and the
// list adapt; the layers themselves can be mixed)
const subject = () => state.recipe.subject?.kind ?? "album"
const usesReading = () => S().family !== "field" // genre, mood and energy only shape Waves and Marbling

// ── groups ───────────────────────────────────────────────────────────────────
const GROUPS = [
  { id: "albums", build: buildAlbums },
  { id: "import", build: buildImport, closed: true },
  { id: "period", build: buildPeriod, closed: true },
  { id: "flow", build: buildFlow, closed: true },
  { id: "color", build: buildColor, closed: true },
  { id: "texture", build: buildTexture, closed: true },
  { id: "composition", build: buildComposition, closed: true },
  { id: "export", build: buildExport, closed: true },
]
const bodies = {}
function mountGroups() {
  const wrap = $("#groups")
  const tpl = $("#groupTpl")
  for (const [i, g] of GROUPS.entries()) {
    const node = tpl.content.firstElementChild.cloneNode(true)
    node.dataset.group = g.id
    $(".idx", node).textContent = String(i + 1).padStart(2, "0")
    $(".title", node).dataset.i18n = `group.${g.id}`
    const head = $(".group-head", node)
    head.setAttribute("aria-expanded", String(!g.closed))
    head.addEventListener("click", () => head.setAttribute("aria-expanded", String(head.getAttribute("aria-expanded") !== "true")))
    bodies[g.id] = $(".group-body", node)
    wrap.append(node)
    $("#tabs").append(h("button", { class: "chip", "data-tab": g.id, "data-i18n": `group.${g.id}`, on: { click: () => showTab(g.id) } }))
  }
  showTab("albums", false)
}
function showTab(id, open = true) {
  for (const g of document.querySelectorAll(".group")) g.classList.toggle("active", g.dataset.group === id)
  for (const x of document.querySelectorAll("[data-tab]")) x.setAttribute("aria-pressed", String(x.dataset.tab === id))
  const head = $(`.group[data-group="${id}"] .group-head`)
  head?.setAttribute("aria-expanded", "true")
  if (open) openSheet(true)
}
function openSheet(open) {
  $("#panel").classList.toggle("open", open)
  $("#app").classList.toggle("sheet-open", open)
  setTimeout(() => { applyZoom(); schedule() }, 470)
}
function refresh(...ids) {
  for (const raw of new Set(ids)) {
    const g = GROUPS.find((x) => x.id === raw)
    if (!g) continue
    // keep the search box (and what is typed in it) across refreshes
    if (raw === "albums" && searchBox.isConnected) {
      bodies.albums.replaceChildren(...[buildAlbums()].flat(Infinity).filter(Boolean))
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
  const input = h("input", { type: "range", min: 0, max: 1, step: 0.01, value, "aria-label": `${left} — ${right}` })
  const paint = () => input.style.setProperty("--v", `${input.value * 100}%`)
  paint()
  input.addEventListener("input", () => { paint(); onSet(+input.value) })
  return h("label", { class: "field bipolar" }, input, h("span", { class: "ends" }, h("span", {}, left), h("span", {}, right)))
}
function seg(options, value, onPick, n) {
  return h("div", { class: "seg", style: { "--n": n ?? options.length }, role: "group" },
    options.map(([v, label]) => h("button", { type: "button", "aria-pressed": String(v === value), on: { click: () => onPick(v) } }, label)))
}
function numberField(label, value, onSet, { placeholder = "" } = {}) {
  return h("label", { class: "field" }, h("span", {}, label),
    h("input", { type: "number", min: 0, inputmode: "numeric", value: value ?? "", placeholder, on: { change: (e) => onSet(e.target.value === "" ? null : +e.target.value) } }))
}

// what the poster is made of, at a glance (in the column's head)
function summary() {
  const st = state.comp?.stats
  const d = state.recipe.data
  if (!st) return ($("#summary").textContent = "")
  // the same words as the key on the poster: albums, songs, a genre's currents
  $("#summary").textContent = [`${tr.month(d.month, "short")} ${d.year}`, posterText(state.comp, tr).line1].filter(Boolean).join(" · ")
}
/** what the engine could not know, said plainly */
function notices() {
  const list = state.comp?.stats?.notices ?? []
  if (!list.length) return null
  return h("ul", { class: "notices", "aria-label": t("notice.title") },
    list.map((n) => h("li", {}, t(`notice.${n.code}`, { albums: (n.albums ?? []).join(", ") }))))
}

// 03 — month
function buildPeriod() {
  const d = state.recipe.data
  return [
    h("div", { class: "months" },
      Array.from({ length: 12 }, (_, i) =>
        h("button", { class: "chip", "aria-pressed": String(d.month === i + 1), on: { click: () => { d.month = i + 1; repulse(); changed("period", "albums") } } }, tr.month(i + 1, "short")))),
    h("div", { class: "stepper" },
      h("button", { class: "btn", "aria-label": t("period.prevYear"), on: { click: () => { d.year--; repulse(); changed("period") } } }, "−"),
      h("div", { class: "value" }, d.year),
      h("button", { class: "btn", "aria-label": t("period.nextYear"), on: { click: () => { d.year++; repulse(); changed("period") } } }, "+")),
    h("p", { class: "note" }, t("period.note")),
  ]
}

/** a genre's pulse is written on the weekdays: a new month moves its days */
function repulse() {
  const { year, month } = state.recipe.data
  for (const g of new Set(albums().filter((a) => a.kind === "genre").map((a) => a.genre))) {
    if (!genreByKey[g]) continue
    const fresh = genreRecipe(genreByKey[g], year, month).data.albums
    for (const a of albums()) {
      const f = a.kind === "genre" && a.genre === g && fresh.find((x) => x.id === a.id)
      if (f) Object.assign(a, { days: f.days, dayMinutes: f.dayMinutes, minutes: f.minutes })
    }
  }
}

// 01 — albums, songs or a genre: find by name, then everything else is optional
const searchInput = h("input", { type: "search", autocomplete: "off", spellcheck: "false", id: "albumSearch", "data-i18n-attr": "placeholder: search.placeholder; aria-label: search.aria" })
const searchResults = h("div", { class: "results", role: "listbox", "data-i18n-attr": "aria-label: search.results" })
const searchStatus = h("p", { class: "note search-status", role: "status", "aria-live": "polite" })
const searchBox = h("div", { class: "search" },
  h("label", { class: "search-label", for: "albumSearch", "data-i18n": "search.label" }),
  h("div", { class: "search-field" }, searchInput),
  searchStatus,
  searchResults)
let searchTimer = null, searchTicket = 0
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer)
  const q = searchInput.value
  if (!q.trim()) { searchResults.replaceChildren(); searchStatus.textContent = ""; return }
  searchTimer = setTimeout(async () => {
    const my = ++searchTicket
    searchStatus.textContent = t("search.searching")
    try {
      const found = subject() === "song" ? await searchSongs(q) : await searchAlbums(q)
      if (my !== searchTicket) return
      searchStatus.textContent = found.length ? "" : t("search.none")
      searchResults.replaceChildren(...found.map((r) =>
        h("button", { class: "result", role: "option", type: "button", on: { click: () => addFound(r) } },
          h("span", { class: "t" }, r.title), h("span", { class: "a" }, r.kind === "song" ? [r.artist, r.album].filter(Boolean).join(" · ") : r.tracks ? `${r.artist} · ${t("poster.tracks", { n: r.tracks })}` : r.artist))))
    } catch {
      if (my === searchTicket) searchStatus.textContent = t("search.error")
    }
  }, 320)
})
searchInput.addEventListener("keydown", (e) => { if (e.key === "Enter") searchResults.querySelector(".result")?.click() })

async function addFound(r) {
  // the demonstration albums leave as soon as real music arrives
  const fresh = albums().every((a) => a.demo) || !albums().length
  if (fresh) state.recipe.data.albums = []
  const song = r.kind === "song"
  // a poster begun from a song is drawn as Waves, the form that answers to
  // the music itself (energy, mood, song length), not only to when it played
  if (fresh && song && S().family === "field") {
    S().family = "waves"
    for (const k of ["span", "anchor"]) S()[k] = DEFAULT_SETTINGS[k]
    refresh("flow", "composition")
  }
  const a = { id: uid(), kind: song ? "song" : "album", title: r.title, artist: r.artist, tracks: song ? 1 : r.tracks, palette: [], loading: "album" }
  albums().push(a)
  state.selected = a.id
  searchInput.value = ""
  searchResults.replaceChildren()
  searchStatus.textContent = ""
  changed("albums")
  try {
    const read = await (song ? readSong : readAlbum)(r.id, (stage) => { a.loading = stage; refresh("albums") })
    Object.assign(a, read)
  } catch {
    a.failed = true
  }
  delete a.loading
  changed("albums", "color")
}

let dragId = null
function buildAlbums() {
  const kind = subject()
  const pick = h("div", { class: "subject" },
    seg([["album", t("subject.album")], ["song", t("subject.song")], ["genre", t("subject.genre")]], kind, (v) => {
      state.recipe.subject = { ...(state.recipe.subject ?? {}), kind: v }
      save()
      refresh("albums")
      if (v !== "genre") setTimeout(() => searchInput.focus(), 0)
    }))
  // the search box reads as what it looks for
  const sfx = kind === "song" ? "Song" : ""
  searchInput.dataset.i18nAttr = `placeholder: search.placeholder${sfx}; aria-label: search.aria${sfx}`
  searchInput.placeholder = t(`search.placeholder${sfx}`)
  searchInput.setAttribute("aria-label", t(`search.aria${sfx}`))
  const label = searchBox.querySelector(".search-label")
  label.dataset.i18n = `search.label${sfx}`
  label.textContent = t(`search.label${sfx}`)
  if (kind === "genre") return [pick, buildGenres(), buildAlbumList()]
  return [pick, searchBox, buildAlbumList()]
}
// a genre: its currents become the layers, and its form is applied
function buildGenres() {
  const current = state.recipe.subject?.genre
  return h("div", { class: "genres-pick" },
    h("div", { class: "genres", role: "group", "aria-label": t("subject.genre") },
      GENRES.map((g) => h("button", { class: "chip genre", type: "button", "aria-pressed": String(current === g.key && albums().some((a) => a.genre === g.key)), on: { click: () => useGenre(g.key) } },
        h("b", {}, t(`genre.${g.key}`)), h("small", {}, t(`genre.${g.key}.blurb`))))),
    h("p", { class: "note" }, t("subject.genreNote")))
}
function useGenre(key) {
  const g = genreByKey[key]
  const { year, month } = state.recipe.data
  const r = genreRecipe(g, year, month)
  // albums and songs already chosen stay, after the genre's currents
  const kept = albums().filter((a) => !a.demo && a.kind !== "genre")
  state.recipe = { ...state.recipe, seed: r.seed, subject: r.subject, data: { year, month, albums: [...r.data.albums, ...kept] }, settings: { ...DEFAULT_SETTINGS, ...r.settings, text: S().text, border: S().border } }
  state.selected = null
  state.seeds = []
  changed()
  refreshAll()
}
function readingOf(a) {
  if (a.loading) return t(`reading.loading.${a.loading}`)
  if (a.failed) return t("reading.failed")
  const facts = []
  if (a.minutes) facts.push(dur(a.minutes))
  else if (a.plays) facts.push(t("unit.plays", { n: a.plays }))
  if (a.days?.length) facts.push(t("unit.days", { n: a.days.length }))
  if (a.imported) return t("reading.imported", { facts: facts.join(" · ") || "—" })
  const ch = a.character
  const music = ch && usesReading()
    ? [ch.genre, ...describeCharacter({ energy: a.energy ?? ch.energy, valence: a.valence ?? ch.valence, length: a.length ?? ch.length }).map((w) => t(`char.${w.replace(" ", "_")}`))].filter(Boolean)
    : ch?.genre ? [ch.genre] : []
  const all = [...music, ...facts]
  return all.length ? all.join(" · ") : t("reading.none")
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
        h("span", { class: "rank", title: t("album.dragHint") }, String(i + 1).padStart(2, "0")),
        h("div", { style: { minWidth: 0 } },
          h("div", { class: "t" }, a.title || t("album.untitled")),
          h("div", { class: "a" }, a.kind === "genre" ? t("album.genreOf", { genre: t(`genre.${a.genre}`) }) : a.kind === "song" ? [a.artist || t("album.artist"), a.album].filter(Boolean).join(" · ") : a.artist || t("album.artist")),
          h("div", { class: "reading" }, readingOf(a)),
          h("div", { class: "swatches" }, (a.palette || []).map((c) => h("i", { style: { background: c.hex, flex: c.weight || 1 } })))),
        h("div", { class: "album-tools" },
          h("button", { class: "btn icon", "aria-label": t("album.up"), on: { click: (e) => { e.stopPropagation(); move(-1) } } }, "↑"),
          h("button", { class: "btn icon", "aria-label": t("album.down"), on: { click: (e) => { e.stopPropagation(); move(1) } } }, "↓"),
          h("button", { class: "btn icon", "aria-label": t("album.remove"), on: { click: (e) => {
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
      } } }, t("albums.addByHand")),
      h("button", { class: "btn small ghost", on: { click: () => { state.recipe = structuredClone(DEMO_RECIPE); state.recipe.settings = { ...DEFAULT_SETTINGS }; state.selected = null; changed(); refreshAll() } } }, t("albums.demo")),
      h("label", { class: "btn small ghost file" }, t("export.openRecipe"),
        h("input", { type: "file", accept: "application/json,.json", on: { change: (e) => e.target.files[0] && openRecipe(e.target.files[0]) } }))),
    notices(),
    h("p", { class: "note" }, t("albums.note")),
  ]
}

// one album, opened: title and artist, the listening data (optional), and,
// for the forms that use it, the music's reading
function albumDetail(a) {
  const ch = a.character ?? {}
  const tags = (a.tags ?? []).slice(0, 6).map((x) => x.name)
  return h("div", { class: "album-detail" },
    h("div", { class: "field" },
      h("span", {}, t("album.titleArtist")),
      h("input", { type: "text", placeholder: t("album.titlePh"), value: a.title, "aria-label": t("album.titlePh"), on: { change: (e) => { a.title = e.target.value; delete a.demo; changed("albums") } } }),
      h("input", { type: "text", placeholder: t("album.artist"), value: a.artist, "aria-label": t("album.artist"), on: { change: (e) => { a.artist = e.target.value; delete a.demo; changed("albums") } } })),
    h("details", { class: "advanced", open: Boolean(a.minutes || a.plays || a.days?.length || a.favorites?.length) },
      h("summary", {}, t("listen.summary")), h("div", {}, buildListening(a))),
    h("details", { class: "advanced" }, h("summary", {}, t("music.summary")),
      h("div", {},
        h("p", { class: "note" }, usesReading() ? t("music.used") : t("music.unused")),
        tags.length ? h("div", { class: "tags" }, tags.map((x) => h("span", {}, x))) : null,
        bipolar(t("music.calm"), t("music.agitated"), a.energy ?? ch.energy ?? 0.5, (v) => { a.energy = v; changed() }),
        bipolar(t("music.melancholic"), t("music.joyful"), a.valence ?? ch.valence ?? 0.5, (v) => { a.valence = v; changed() }),
        (a.energy != null || a.valence != null) && h("button", { class: "btn small ghost", on: { click: () => { delete a.energy; delete a.valence; changed("albums") } } }, t("music.reset")))),
  )
}

// listening data of one album: all optional
function buildListening(a) {
  const { year, month } = state.recipe.data
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const first = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7 // monday first
  const set = new Set(a.days || [])
  const favs = a.favorites || (a.favorites = [])
  const weekday = (i) => new Intl.DateTimeFormat(tr.lang, { weekday: "narrow", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i)))
  return [
    h("p", { class: "note" }, t("listen.intro")),
    h("div", { class: "grid2" },
      numberField(t("listen.minutes"), a.minutes, (v) => { a.minutes = v; delete a.dayMinutes; changed("albums") }),
      numberField(t("listen.plays"), a.plays, (v) => { a.plays = v; changed("albums") })),
    h("div", { class: "field" },
      h("span", { class: "label-row" }, t("listen.days"), h("output", {}, set.size ? t("unit.days", { n: set.size }) : t("listen.noDays"))),
      h("div", { class: "calendar" },
        Array.from({ length: 7 }, (_, i) => h("div", { class: "wd" }, weekday(i))),
        Array.from({ length: first }, () => h("span")),
        Array.from({ length: days }, (_, i) => {
          const d = i + 1
          return h("button", { class: "chip", "aria-pressed": String(set.has(d)), "aria-label": t("listen.dayN", { n: d }), on: { click: (e) => {
            set.has(d) ? set.delete(d) : set.add(d)
            a.days = [...set].sort((x, y) => x - y)
            delete a.dayMinutes
            e.currentTarget.setAttribute("aria-pressed", String(set.has(d)))
            changed()
          } } }, d)
        }))),
    h("div", { class: "field" },
      h("span", {}, t("listen.favourites")),
      h("div", { class: "favs" },
        favs.map((f, i) => h("div", { class: "fav" },
          h("input", { type: "text", value: f.title, placeholder: t("listen.track"), "aria-label": t("listen.track"), on: { change: (e) => { f.title = e.target.value; changed() } } }),
          h("input", { type: "number", min: 1, value: f.plays ?? "", placeholder: t("listen.playsPh"), "aria-label": t("listen.plays"), on: { change: (e) => { f.plays = +e.target.value || null; changed() } } }),
          h("button", { class: "btn icon", "aria-label": t("listen.removeTrack"), on: { click: () => { favs.splice(i, 1); changed("albums") } } }, "×")))),
      h("button", { class: "btn small", on: { click: () => { favs.push({ title: "", plays: null }); refresh("albums") } } }, t("listen.addFavourite"))),
  ]
}

// 02 — import your music data: files read on this device; nothing is uploaded
const imp = { streams: null, files: [], month: null, pick: new Set(), error: "", pie: null, pieImage: null, path: null }
const keyOf = (a) => `${a.title}␟${a.artist}`.toLowerCase()
function importedMonth() {
  if (!imp.streams || !imp.month) return null
  return monthFromHistory(imp.streams, { ...imp.month, files: imp.files })
}
async function readHistoryFiles(files) {
  imp.error = ""
  try {
    const arrays = await Promise.all([...files].map(async (f) => JSON.parse(await f.text())))
    const { streams } = readExport(arrays)
    if (!streams.length) throw new Error("empty")
    imp.streams = streams
    imp.files = [...files].map((f) => f.name)
    const months = monthsIn(streams)
    const d = state.recipe.data
    imp.month = months.find((m) => m.year === d.year && m.month === d.month) ?? months[0]
    imp.pick = new Set(importedMonth().albums.slice(0, 8).map(keyOf))
  } catch (e) {
    imp.streams = null
    imp.error = e instanceof SyntaxError ? t("import.errorJson") : e.message === "empty" ? t("import.errorEmpty") : t("import.errorNotHistory")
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
    if (same) Object.assign(same, { minutes: a.minutes, plays: a.plays, days: a.days, dayMinutes: a.dayMinutes, favorites: a.favorites, imported: a.imported })
    else albums().push(a)
  }
  changed("albums", "period", "import", "color")
  showTab("albums")
}
async function readCovers(btn) {
  const todo = albums().filter((a) => a.imported && !a.palette?.length && !a.failed)
  for (const [i, a] of todo.entries()) {
    btn.textContent = t("import.readingN", { i: i + 1, n: todo.length })
    try {
      const found = await searchAlbums(`${a.artist} ${a.title}`)
      const norm = (x) => x.toLowerCase().replace(/\s*[([].*?[)\]]\s*/g, "").trim()
      const hit = found.find((r) => norm(r.title) === norm(a.title)) ?? found.find((r) => norm(r.title).startsWith(norm(a.title)))
      if (!hit) { a.failed = true; continue }
      const read = await readAlbum(hit.id)
      // the listening stays the history's; the album lends its colours and its reading
      for (const k of ["year", "tracks", "albumMinutes", "genres", "tags", "tempo", "loudness", "length", "character", "palette", "source"]) if (read[k] != null) a[k] = read[k]
    } catch { a.failed = true }
    changed("albums", "color")
  }
  refresh("import")
}
function buildImport() {
  const paths = [
    ["history", t("import.pathHistory"), t("import.pathHistoryNote")],
    ["pie", t("import.pathPie"), t("import.pathPieNote")],
    ["apple", t("import.pathApple"), t("import.pathAppleNote")],
    ["manual", t("import.pathManual"), t("import.pathManualNote")],
  ]
  const parts = [
    h("p", { class: "note" }, t("import.intro")),
    h("div", { class: "paths", role: "group", "aria-label": t("group.import") },
      paths.map(([id, title, note]) => h("button", { class: "path", type: "button", "aria-pressed": String(imp.path === id), on: { click: () => {
        if (id === "manual") { imp.path = null; showTab("albums"); setTimeout(() => searchInput.focus(), 0); return }
        imp.path = imp.path === id ? null : id
        refresh("import")
      } } }, h("b", {}, title), h("small", {}, note)))),
  ]
  if (imp.path === "history") parts.push(buildHistory())
  if (imp.path === "pie") parts.push(buildPie())
  if (imp.path === "apple") parts.push(h("p", { class: "note" }, t("import.appleDetail")))
  if (albums().some((a) => a.imported && !a.palette?.length && !a.failed)) {
    const b = h("button", { class: "btn wide", on: { click: () => readCovers(b) } }, t("import.readCovers"))
    parts.push(b, h("p", { class: "note" }, t("import.readCoversNote")))
  }
  return parts
}
function buildHistory() {
  const month = importedMonth()
  const out = [
    h("p", { class: "note" }, t("import.historyHow")),
    h("label", { class: "btn wide file" }, imp.streams ? t("import.filesRead", { n: imp.files.length }) : t("import.chooseFiles"),
      h("input", { type: "file", accept: "application/json,.json", multiple: true, on: { change: (e) => e.target.files.length && readHistoryFiles(e.target.files) } })),
    imp.error && h("p", { class: "note warn", role: "alert" }, imp.error),
  ]
  if (!month) return h("div", { class: "import-box" }, out)
  const months = monthsIn(imp.streams)
  out.push(
    h("label", { class: "field" }, h("span", {}, t("import.month")),
      h("select", { on: { change: (e) => { const [y, m] = e.target.value.split("-").map(Number); imp.month = { year: y, month: m }; imp.pick = new Set(importedMonth().albums.slice(0, 8).map(keyOf)); refresh("import") } } },
        months.map((m) => h("option", { value: `${m.year}-${m.month}`, selected: m.year === imp.month.year && m.month === imp.month.month }, `${tr.month(m.month)} ${m.year} · ${dur(m.minutes)}`)))),
    h("p", { class: "note" }, t("import.monthSummary", { albums: month.albums.length, plays: month.playCounts.total, time: dur(month.listeningDuration.minutes) })),
    h("div", { class: "import-list", role: "group", "aria-label": t("import.review") },
      month.albums.slice(0, 40).map((a) => {
        const k = keyOf(a)
        const fav = a.favorites.length ? ` · ♥ ${a.favorites.map((f) => f.title).join(", ")}` : ""
        return h("label", { class: "import-row" },
          h("input", { type: "checkbox", checked: imp.pick.has(k), on: { change: (e) => { e.target.checked ? imp.pick.add(k) : imp.pick.delete(k); refresh("import") } } }),
          h("span", { class: "import-main" }, h("b", {}, a.title),
            h("small", {}, `${a.artist} · ${t("unit.plays", { n: a.plays })} · ${dur(a.minutes)} · ${t("unit.days", { n: a.days.length })}${fav}`)))
      })),
    ...month.notes.map((n) => h("p", { class: "note" }, t(`importNote.${n.code}`, { n: n.n }))),
    h("button", { class: "btn primary wide", disabled: !imp.pick.size, on: { click: () => useImported(month) } },
      t("import.use", { n: imp.pick.size, period: `${tr.month(month.period.month)} ${month.period.year}` })),
  )
  return h("div", { class: "import-box" }, out)
}
function buildPie() {
  const pieText = h("textarea", { rows: 6, placeholder: t("import.piePlaceholder"), "aria-label": t("import.pieText") })
  if (imp.pie?.text) pieText.value = imp.pie.text
  return h("div", { class: "import-box" },
    h("p", { class: "note" }, t("import.pieHow")),
    h("label", { class: "btn small ghost file" }, t("import.pieShow"), h("input", { type: "file", accept: "image/*", on: { change: (e) => { const f = e.target.files[0]; if (!f) return; if (imp.pieImage) URL.revokeObjectURL(imp.pieImage); imp.pieImage = URL.createObjectURL(f); refresh("import") } } })),
    imp.pieImage && h("img", { class: "pie-shot", src: imp.pieImage, alt: t("import.pieAlt") }),
    pieText,
    h("button", { class: "btn small", on: { click: () => { imp.pie = { text: pieText.value, data: parsePieText(pieText.value, state.recipe.data) }; refresh("import") } } }, t("import.pieRead")),
    imp.pie?.data && h("div", { class: "pie-review" },
      imp.pie.data.genres.length ? h("p", { class: "note" }, h("strong", {}, t("import.pieGenres") + " "), imp.pie.data.genres.map((g) => g.name + (g.share != null ? ` ${Math.round(g.share * 100)}%` : "")).join(" · ")) : null,
      imp.pie.data.artists.length ? h("div", { class: "field" }, h("span", {}, t("import.pieArtists")),
        h("div", { class: "tags" }, imp.pie.data.artists.map((a) => h("button", { class: "chip", type: "button", on: { click: () => { showTab("albums"); searchInput.value = a.name; searchInput.dispatchEvent(new Event("input")); searchInput.focus() } } }, a.name)))) : null,
      ...imp.pie.data.notes.map((n) => h("p", { class: "note" }, t(`importNote.${n.code}`)))))
}

// 05 — colour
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
  const a = albums().find((x) => x.id === state.selected) ?? albums()[0]
  const st = S()
  const ground = state.comp?.field
  return [
    a
      ? h("div", { class: "field" },
          h("span", { class: "label-row" }, a.title || t("album.untitled"), h("output", {}, a.palette?.length ? "" : t("color.auto"))),
          h("div", { class: "palette" },
            (a.palette || []).map((c, i) =>
              h("div", { class: "swatch", style: { background: c.hex }, title: c.hex },
                h("input", { type: "color", value: c.hex.toLowerCase(), "aria-label": t("color.colourN", { n: i + 1 }), on: { input: (e) => { c.hex = e.target.value.toUpperCase(); e.target.parentElement.style.background = c.hex; changed() }, change: () => refresh("albums") } }),
                h("button", { "aria-label": t("color.remove"), on: { click: () => { a.palette.splice(i, 1); changed("albums", "color") } } }, "×"))),
            (a.palette?.length ?? 0) < 6 &&
              h("button", { class: "swatch add", "aria-label": t("color.add"), on: { click: () => { (a.palette ||= []).push({ hex: "#888888", weight: 0.15 }); changed("albums", "color") } } }, "+")),
          h("label", { class: "btn file" }, t("color.extract"),
            h("input", { type: "file", accept: "image/*", on: { change: (e) => e.target.files[0] && paletteFromFile(e.target.files[0], a) } })),
          h("p", { class: "note" }, t("color.note")))
      : null,
    ground && h("p", { class: "note" }, h("span", { class: "ground-chip", style: { background: ground.ground } }), " ", t(`color.ground.${ground.groundKind}`)),
    slider(t("color.chroma"), "chroma", { min: 0.4, max: 1.4, fmt: (v) => `${Math.round(v * 100)}%` }),
    st.family !== "field" && st.family !== "waves" && h("div", { class: "field" },
      h("span", {}, t("color.paper")),
      h("div", { class: "papers" },
        Object.entries(PAPERS).map(([k, p]) =>
          h("button", { class: "chip", "aria-pressed": String(st.paper === k), on: { click: () => { st.paper = k; changed("color") } } }, h("i", { style: { background: p.hex } }), t(`paper.${k}`))))),
  ]
}

// 04 — form
const GLYPH = {
  field: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1"><path d="M3 9c6 0 9 3 13 3s7-2 11-2"/><path d="M3 14c6 0 8 2 12 2 3 0 4-3 7-3 2 0 3 2 5 2"/><path d="M3 20c5 0 8-3 11-1s3 5 7 5 4-3 6-3"/><circle cx="21" cy="13" r="2.2"/></svg>',
  waves: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1"><ellipse cx="15" cy="15" rx="12" ry="8" transform="rotate(-18 15 15)"/><ellipse cx="15" cy="15" rx="10" ry="6.4" transform="rotate(-8 15 15)"/><ellipse cx="15" cy="15" rx="8" ry="5" transform="rotate(4 15 15)"/><ellipse cx="15" cy="15" rx="6" ry="3.6" transform="rotate(16 15 15)"/></svg>',
  auto: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 10c5-4 8 4 13 0" /><circle cx="22" cy="10" r="4" opacity=".75"/><path d="M5 22c3-3 6-3 9 0s6 3 9 0" opacity=".55"/></svg>',
  flow: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 22c6-10 10 2 16-8s8-6 8-6"/><path d="M3 15c6-9 10 3 16-6" opacity=".55"/></svg>',
  rings: '<svg viewBox="0 0 30 30" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="13" cy="15" r="3"/><circle cx="13" cy="15" r="7" opacity=".75"/><circle cx="17" cy="15" r="11" opacity=".45"/></svg>',
  cloud: '<svg viewBox="0 0 30 30"><defs><radialGradient id="g"><stop offset="0" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient></defs><circle cx="12" cy="16" r="10" fill="url(#g)"/><circle cx="19" cy="12" r="8" fill="url(#g)" opacity=".7"/></svg>',
}
function buildFlow() {
  const st = S()
  return [
    h("div", { class: "families" },
      Object.keys(FAMILIES).map((k) =>
        h("button", { class: "btn family", "aria-pressed": String(st.family === k), on: { click: () => { st.family = k; changed("flow", "albums", "color", "composition") } } },
          h("span", { class: "glyph", html: GLYPH[k] }), h("b", {}, t(`form.${k}`)), h("small", {}, t(`form.${k}.blurb`))))),
    slider(t("flow.flow"), "flow"),
    st.family !== "field" && slider(t("flow.vibration"), "vibration"),
    h("details", { class: "advanced" }, h("summary", {}, t("common.more")),
      h("div", {}, slider(t("flow.turbulence"), "turbulence"), slider(t("flow.density"), "density"),
        st.family === "field" && h("p", { class: "note" }, t("flow.fieldNote")))),
  ]
}

// 06 — texture
function buildTexture() {
  const marbling = !["field", "waves"].includes(S().family)
  return [
    slider(t("texture.grain"), "grain"),
    slider(S().family === "field" ? t("texture.weight") : t("texture.bleed"), "bleed"),
    marbling && h("details", { class: "advanced" }, h("summary", {}, t("common.more")), h("div", {}, slider(t("texture.porosity"), "porosity"))),
  ]
}

// 07 — composition
function buildComposition() {
  const st = S()
  return [
    !["field", "waves"].includes(st.family) && h("div", { class: "field" }, h("span", {}, t("comp.path")),
      seg(Object.keys(PATHS).map((k) => [k, t(`path.${k}`)]), st.path, (v) => { st.path = v; changed("composition") })),
    // Field: where the grid of time × layers lies, and how far lines travel
    st.family === "field" && h("div", { class: "field" }, h("span", {}, t("comp.layout")),
      seg(LAYOUTS.map((k) => [k, t(`layout.${k}`)]), st.layout ?? "drift", (v) => { st.layout = v; changed("composition") }, 2)),
    st.family === "field" && slider(t("comp.reach"), "reach"),
    h("div", { class: "field" },
      h("span", { class: "label-row" }, t("comp.seed"), h("output", {}, t("comp.algorithm", { v: ALGORITHM }))),
      h("div", { class: "row" },
        h("input", { type: "number", value: state.recipe.seed, "aria-label": t("comp.seed"), style: { flex: 1 }, on: { change: (e) => setSeed(+e.target.value || 0) } }),
        h("button", { class: "btn", on: { click: variation } }, t("tool.variation"))),
      state.seeds.length > 1 &&
        h("div", { class: "seeds" }, state.seeds.map((s) =>
          h("button", { class: "chip", "aria-pressed": String(s === state.recipe.seed), on: { click: () => setSeed(s) } }, s)))),
    h("p", { class: "note" }, t("comp.seedNote")),
    buildVersions(),
    slider(t("comp.border"), "border", { min: 0, max: 20, step: 1, fmt: (v) => `${v} mm` }),
    h("label", { class: "toggle" }, t("comp.key"),
      h("input", { type: "checkbox", checked: st.text, on: { change: (e) => { st.text = e.target.checked; changed() } } })),
  ]
}
// versions: keep a poster to compare with, or to go back to
function buildVersions() {
  const list = h("div", { class: "versions" },
    state.versions.map((v, i) =>
      h("div", { class: "version", "aria-current": String(state.compare === i) },
        h("img", { src: v.thumb, alt: t("versions.alt", { n: i + 1 }) }),
        h("div", { class: "v-meta" }, h("b", {}, t("poster.seed", { seed: v.recipe.seed })), h("span", {}, `${t(`form.${v.recipe.settings.family}`)} · ${t("poster.albums", { n: v.recipe.data.albums.length })}`)),
        h("div", { class: "v-tools" },
          h("button", { class: "btn small", "aria-pressed": String(state.compare === i), on: { click: () => setCompare(state.compare === i ? null : i) } }, t("tool.compare")),
          h("button", { class: "btn small ghost", on: { click: () => restoreVersion(i) } }, t("versions.restore")),
          h("button", { class: "btn icon", "aria-label": t("versions.forget"), on: { click: () => forgetVersion(i) } }, "×")))))
  return h("div", { class: "field" },
    h("span", { class: "label-row" }, t("versions.title"), h("output", {}, state.versions.length ? t("versions.kept", { n: state.versions.length }) : "")),
    list,
    h("button", { class: "btn wide", on: { click: keepVersion } }, t("versions.keep")))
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
  state.selected = null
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
    $("#compareCap").textContent = `${t("versions.keptOne")} · ${t("poster.seed", { seed: v.recipe.seed })} · ${t(`form.${v.recipe.settings.family}`)}`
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

// 08 — export and publish
const exportBar = h("div", { class: "progress", hidden: true }, h("i"))
function buildExport() {
  return [
    h("button", { class: "btn primary wide", on: { click: openPublish } }, t("publish.button")),
    h("p", { class: "note" }, galleryReady ? t("publish.note") : t("publish.unavailable")),
    h("button", { class: "btn wide", on: { click: () => exportPng(3508, "A3-300dpi") } }, t("export.pngA3")),
    h("div", { class: "row" },
      h("button", { class: "btn small", on: { click: () => exportPng(1600, "screen") } }, t("export.pngScreen")),
      h("button", { class: "btn small", on: { click: exportSvg } }, t("export.svg"))),
    h("div", { class: "row" },
      h("button", { class: "btn small ghost", on: { click: exportRecipe } }, t("export.saveRecipe")),
      h("label", { class: "btn small ghost file" }, t("export.openRecipe"),
        h("input", { type: "file", accept: "application/json,.json", on: { change: (e) => e.target.files[0] && openRecipe(e.target.files[0]) } }))),
    exportBar,
    h("p", { class: "note" }, t("export.note")),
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
  exportBar.hidden = false
  const progress = (f) => {
    exportBar.firstChild.style.width = `${Math.round(f * 100)}%`
    qe.textContent = f < 1 ? `${Math.round(f * 100)}%` : t("tool.export")
  }
  try {
    const blob = await renderJob({ kind: "png", recipe: structuredClone(state.recipe), width }, progress)
    download(blob, fileName("png", tag))
    alertLine(t("export.done", { w: width, h: Math.round((width * SHEET.h) / SHEET.w) }))
  } catch (e) {
    alertLine(t("export.failed", { error: e.message }))
  } finally {
    exporting = false
    exportBar.hidden = true
    qe.textContent = t("tool.export")
  }
}
function exportSvg() {
  download(new Blob([posterSvg(compose(state.recipe), meta())], { type: "image/svg+xml" }), fileName("svg"))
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
    state.selected = null
    if (r.algorithm !== ALGORITHM) alertLine(t("export.otherVersion", { v: r.algorithm, now: ALGORITHM }))
    changed()
    refreshAll()
  } catch {
    alertLine(t("export.notRecipe"))
  }
}
function alertLine(msg) {
  $("#stageInfo").lastElementChild.textContent = msg
}

// ── publish to the gallery: a name, a clear consent, the image ───────────────
let publishOpened = 0
function openPublish() {
  const dlg = $("#publishDlg")
  $("#publishState").textContent = ""
  $("#publishState").className = "note"
  $("#publishForm").hidden = false
  $("#publishDone").hidden = true
  $("#publishSubmit").disabled = !galleryReady
  $("#publishUnavailable").hidden = galleryReady
  const d = state.recipe.data
  $("#publishPeriodLabel").textContent = t("publish.showPeriod", { period: `${tr.month(d.month)} ${d.year}` })
  publishOpened = performance.now()
  dlg.showModal()
  setTimeout(() => $("#publishName").focus(), 0)
}
$("#publishCancel").onclick = () => $("#publishDlg").close()
$("#publishClose").onclick = () => $("#publishDlg").close()
$("#publishForm").addEventListener("submit", async (e) => {
  e.preventDefault()
  const name = cleanName($("#publishName").value)
  const stateLine = $("#publishState")
  stateLine.className = "note"
  if (name.length < 1) { stateLine.textContent = t("publish.nameRequired"); stateLine.classList.add("warn"); return }
  if (name.length > NAME_MAX) { stateLine.textContent = t("publish.nameTooLong", { n: NAME_MAX }); stateLine.classList.add("warn"); return }
  const btn = $("#publishSubmit")
  btn.disabled = true
  stateLine.textContent = t("publish.rendering")
  try {
    const showPeriod = $("#publishPeriod").checked
    const image = await renderJob({ kind: "publish", recipe: structuredClone(state.recipe), width: 1000, period: showPeriod })
    stateLine.textContent = t("publish.sending")
    const d = state.recipe.data
    const out = await publishPoster({
      name,
      period: showPeriod ? { year: d.year, month: d.month } : null,
      algorithm: ALGORITHM,
      image,
      website: $("#publishWebsite").value,
      elapsed: performance.now() - publishOpened,
    })
    $("#publishForm").hidden = true
    $("#publishDone").hidden = false
    $("#publishLink").href = `../?poster=${encodeURIComponent(out.id)}#posters`
    stateLine.textContent = ""
  } catch (err) {
    const code = err instanceof GalleryError ? err.code : "server"
    stateLine.textContent = t(`publish.error.${code}`) === `publish.error.${code}` ? t("publish.error.server") : t(`publish.error.${code}`)
    stateLine.classList.add("warn")
  } finally {
    btn.disabled = !galleryReady
  }
})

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
  job = { ...job, i18n: i18nJob() }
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
  await renderPoster(compose(job.recipe), c, { width: job.width, makeCanvas: (w, hh) => new OffscreenCanvas(w, hh), meta: { ...meta(), publish: job.kind === "publish", period: Boolean(job.period) }, onProgress: progress })
  if (job.kind === "png") return c.convertToBlob({ type: "image/png" })
  if (job.kind === "publish") {
    for (const q of [0.86, 0.76, 0.64, 0.5]) {
      let b = await c.convertToBlob({ type: "image/webp", quality: q })
      if (b.type !== "image/webp") b = await c.convertToBlob({ type: "image/jpeg", quality: q })
      if (b.size <= 880 * 1024 || q === 0.5) return b
    }
  }
  return c.transferToImageBitmap()
}
async function draw() {
  const my = ++ticket
  frame.classList.add("busy")
  const comp = compose(state.recipe)
  state.comp = comp
  summary()
  blueprint(comp)
  info(comp)
  const target = Math.min(2000, Math.max(600, Math.round(frame.clientWidth * Math.min(2, devicePixelRatio || 1))))
  const t0 = performance.now()
  for (const width of [Math.min(420, target), target]) {
    let bitmap
    try { bitmap = await renderJob({ kind: "preview", recipe: structuredClone(state.recipe), width }) } catch (e) { alertLine(t("poster.failed", { error: e.message })); break }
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
  front.setAttribute("aria-label", t("poster.aria"))
  back.removeAttribute("aria-label")
}
function blueprint(comp) {
  const on = $("#blueprintBtn").getAttribute("aria-pressed") === "true"
  const layer = $("#blueprint")
  layer.hidden = !on
  if (!on) return
  layer.innerHTML = comp.kind === "field"
    ? fieldBlueprint(comp, { mode: "overlay", t, monthName: tr.month(comp.month.month) }).svg
    : blueprintSvg(comp, { t })
}
function info(comp) {
  const tx = posterText(comp, tr)
  $("#stageInfo").replaceChildren(
    h("span", {}, `${tx.month} ${tx.year} · ${tx.line1}`),
    h("span", {}, `${t("poster.seed", { seed: comp.seed })} · A3 297 × 420 mm`),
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
$("#publishBtn").onclick = openPublish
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
langSwitch($("#langSlot"))
onLang(() => { refreshAll(); applyDom(); if (state.comp) { summary(); info(state.comp); blueprint(state.comp) } schedule() })
await setLang(savedLang())
if (matchMedia("(max-width: 760px)").matches) openSheet(false)
$("#demoFlag").hidden = !albums().some((a) => a.demo)
$("#compareBtn").disabled = !state.versions.length
applyZoom()
