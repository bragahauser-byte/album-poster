// EXAMPLE DATA for the editor: the month of the first poster of the
// collection (demo-gallery.js). The three albums are real records, with the
// palettes the app reads from their covers and the catalogue's reading of
// their music; the listening (days, minutes, plays, favourite tracks) is
// imagined, to show the editor working. Each album carries `demo: true`, so
// the interface says so, and they leave as soon as real music arrives.
import { DEMO_GALLERY } from "./demo-gallery.js"

const first = DEMO_GALLERY[0]

export const DEMO_RECIPE = {
  seed: first.seed,
  data: {
    year: first.data.year,
    month: first.data.month,
    albums: first.data.albums.map((a, i) => ({ ...structuredClone(a), id: `demo-${i + 1}`, demo: true })),
  },
  settings: {},
}
