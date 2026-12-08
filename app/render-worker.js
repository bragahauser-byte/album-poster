// Renders posters off the page's thread, so the editor never freezes, not
// even during the 300 dpi export. Messages:
//   {id, recipe, width, kind: "preview"}  → {id, bitmap}
//   {id, recipe, width, kind: "png"}      → {id, progress} … {id, blob}
//   {id, recipe, width, kind: "publish"}  → {id, blob} (WebP, for the gallery)
//   {id, recipe, width, kind: "landing"}  → {id, bitmap}, never dropped
// Every job may carry {i18n: {lang, dict}} so the key on the poster is in the
// language of the page. A preview is dropped as soon as a newer one arrives.
import { compose } from "./engine/compose.js"
import { renderPoster } from "./engine/render.js"
import { makeTr } from "./i18n-core.js"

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
  const meta = { ...FONT, tr: job.i18n ? makeTr(job.i18n.lang, job.i18n.dict) : undefined, publish: job.kind === "publish", period: Boolean(job.period) }
  try {
    const comp = compose(job.recipe)
    const canvas = make(1, 1)
    if (job.kind === "preview" || job.kind === "landing") {
      const preview = job.kind === "preview"
      if (preview && job.id !== latestPreview) return
      await renderPoster(comp, canvas, {
        width: job.width, makeCanvas: make, meta,
        onProgress: () => { if (preview && job.id !== latestPreview) throw STALE },
      })
      const bitmap = canvas.transferToImageBitmap()
      self.postMessage({ id: job.id, bitmap, stats: comp.stats, palette: comp.palette, seed: comp.seed }, [bitmap])
    } else {
      await renderPoster(comp, canvas, {
        width: job.width, makeCanvas: make, meta,
        onProgress: (f) => self.postMessage({ id: job.id, progress: f }),
      })
      const blob = job.kind === "publish" ? await galleryImage(canvas) : await canvas.convertToBlob({ type: "image/png" })
      self.postMessage({ id: job.id, blob })
    }
  } catch (e) {
    if (e !== STALE) self.postMessage({ id: job.id, error: String(e?.message ?? e) })
  }
}

/** WebP (JPEG where the browser cannot write WebP), under the gallery's 900 KB */
export async function galleryImage(canvas) {
  let blob
  for (const q of [0.86, 0.76, 0.64, 0.5]) {
    blob = await canvas.convertToBlob({ type: "image/webp", quality: q })
    if (blob.type !== "image/webp") blob = await canvas.convertToBlob({ type: "image/jpeg", quality: q })
    if (blob.size <= 880 * 1024) break
  }
  return blob
}
