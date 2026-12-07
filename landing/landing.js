// Landing: the posters on this page are rendered live from the demo data,
// in the same worker the editor uses, as they scroll into view.
import { ALGORITHM, DEFAULT_SETTINGS } from "../app/engine/compose.js"
import { DEMO_RECIPE } from "../app/demo-data.js"

for (const e of document.querySelectorAll("[data-algo]")) e.textContent = ALGORITHM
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
