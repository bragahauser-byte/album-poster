// Landing: the posters on this page are rendered live from the demo data,
// in the same worker the editor uses, as they scroll into view.
import { ALGORITHM, DEFAULT_SETTINGS, compose } from "../app/engine/compose.js"
import { blueprintSvg } from "../app/engine/render.js"
import { DEMO_RECIPE } from "../app/demo-data.js"

for (const e of document.querySelectorAll("[data-algo]")) e.textContent = ALGORITHM

// a draft kept by the editor on this device: offer to continue it
try {
  if (localStorage.getItem("album-poster/recipe/v1")) for (const a of document.querySelectorAll("[data-editor]")) a.textContent = "→ CONTINUE YOUR DRAFT"
} catch {}

// The blueprint (after GenCup's): the opening poster, and over it how the
// data built it. Drawn from the same composition the worker renders.
// the blueprint explains the marbling engine (the figure under it is marbling)
const bp = compose({ ...structuredClone(DEMO_RECIPE), settings: { ...DEFAULT_SETTINGS, family: "auto" } })
const layer = document.querySelector("#blueprintLayer")
const drawBlueprint = () => {
  const wide = matchMedia("(min-width: 901px)").matches
  layer.classList.toggle("with-labels", wide)
  layer.innerHTML = blueprintSvg(bp, { labels: wide })
}
drawBlueprint()
matchMedia("(min-width: 901px)").addEventListener("change", drawBlueprint)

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
    recipe.settings = { ...DEFAULT_SETTINGS, family: fig.dataset.family || "auto", path: fig.dataset.path || "calendar" }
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
