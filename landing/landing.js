// Landing: the posters on this page are rendered live from the demo data,
// in the same worker the editor uses, as they scroll into view.
import { ALGORITHM, DEFAULT_SETTINGS } from "../app/engine/compose.js"
import { DEMO_RECIPE } from "../app/demo-data.js"

for (const e of document.querySelectorAll("[data-algo]")) e.textContent = ALGORITHM

// The colour band (after Album Colors): the page takes one pigment of the
// month's covers; a click picks another. The ink is the same hue, very dark,
// or white on dark pigments.
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
const { data } = DEMO_RECIPE
for (const e of document.querySelectorAll("[data-month]")) e.innerHTML = `${MONTHS[data.month - 1]}<br>${data.year}`
const pigments = data.albums.flatMap((a) => a.palette.map((p) => p.hex))
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const lum = (hex) => rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
const inkOf = (hex) => (lum(hex) < 0.22 ? "#ffffff" : `rgb(${rgb(hex).map((c) => Math.round(c * 255 * 0.22)).join(",")})`)
const band = document.querySelector(".colors")
function paint(hex) {
  band.style.setProperty("--band", hex)
  band.style.setProperty("--band-ink", inkOf(hex))
}
let current = pigments[Math.floor(Math.random() * pigments.length)]
paint(current)
document.querySelector("#recolor").addEventListener("click", () => {
  const others = pigments.filter((p) => p !== current)
  current = others[Math.floor(Math.random() * others.length)]
  paint(current)
})
const el = (tag, attrs = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), attrs)
  e.append(...kids)
  return e
}
document.querySelector("#albumList").append(...data.albums.map((a) => {
  const chips = el("div", { className: "chips" }, ...a.palette.map((p) => {
    const b = el("button", { type: "button", title: p.hex, ariaLabel: `Paint the band ${p.hex}` })
    b.style.background = p.hex
    b.addEventListener("click", () => { current = p.hex; paint(p.hex) })
    return b
  }))
  return el("li", {}, a.artist, el("br"), a.title, chips, el("span", { className: "hex" }, a.palette.map((p) => p.hex).join("  ")))
}))
const worker = new Worker("app/render-worker.js", { type: "module" })
let id = 0
const pending = new Map()
worker.onmessage = ({ data }) => {
  const done = pending.get(data.id)
  if (!done || data.progress != null) return
  pending.delete(data.id)
  done(data)
}
// one at a time, so the first one on screen is ready first
let queue = Promise.resolve()
function render(fig) {
  queue = queue.then(() => new Promise((resolve) => {
    const canvas = fig.querySelector("canvas")
    const width = Math.min(1100, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1)))
    const recipe = structuredClone(DEMO_RECIPE)
    recipe.seed = +fig.dataset.seed
    recipe.settings = { ...DEFAULT_SETTINGS, family: fig.dataset.family }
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
    worker.postMessage({ id: n, kind: "landing", recipe, width })
  }))
}
const io = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) { io.unobserve(e.target); render(e.target) }
}, { rootMargin: "300px" })
for (const fig of document.querySelectorAll(".poster")) io.observe(fig)
