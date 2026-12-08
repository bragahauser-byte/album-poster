// Renders posters off the page's thread, so the editor never freezes, not
// even during the 300 dpi export. Messages:
//   {id, recipe, width, kind: "preview"}  → {id, bitmap, comp}
//   {id, recipe, width, kind: "png"}      → {id, progress} … {id, blob}
//   {id, recipe, width, kind: "landing"}  → {id, bitmap}, never dropped
// A preview is dropped as soon as a newer one arrives.
import { compose } from "./engine/compose.js"
import { renderPoster } from "./engine/render.js"

const FONT = { display: '"Instrument Serif"', text: '"Instrument Sans"' }
const fontsReady = Promise.all([
  new FontFace("Instrument Sans", "url(fonts/instrument/InstrumentSans-Variable.ttf)", { weight: "400 700" }),
  new FontFace("Instrument Serif", "url(fonts/instrument/InstrumentSerif-Regular.ttf)", { weight: "400" }),
].map((f) => f.load().then((ff) => self.fonts.add(ff)))).catch(() => {})

let latestPreview = 0
const STALE = Symbol("stale")
const make = (w, h) => new OffscreenCanvas(w, h)

self.onmessage = async ({ data: job }) => {
  if (job.kind === "preview") latestPreview = job.id
  await fontsReady
  try {
    const comp = compose(job.recipe)
    const canvas = make(1, 1)
    if (job.kind === "preview" || job.kind === "landing") {
      const preview = job.kind === "preview"
      if (preview && job.id !== latestPreview) return
      await renderPoster(comp, canvas, {
        width: job.width, makeCanvas: make, meta: FONT,
        onProgress: () => { if (preview && job.id !== latestPreview) throw STALE },
      })
      const bitmap = canvas.transferToImageBitmap()
      self.postMessage({ id: job.id, bitmap, stats: comp.stats, palette: comp.palette, seed: comp.seed }, [bitmap])
    } else {
      await renderPoster(comp, canvas, {
        width: job.width, makeCanvas: make, meta: FONT,
        onProgress: (f) => self.postMessage({ id: job.id, progress: f }),
      })
      const blob = await canvas.convertToBlob({ type: "image/png" })
      self.postMessage({ id: job.id, blob })
    }
  } catch (e) {
    if (e !== STALE) self.postMessage({ id: job.id, error: String(e?.message ?? e) })
  }
}
