// By hand: the albums typed or found by name in the editor, as an import.
// What the person did not give stays null; the engine estimates it and says so
// (compose.js normalize → stats.estimated).
import { emptyImport } from "../normalized.js"

export function fromRecipe(recipe) {
  const { year, month, albums } = recipe.data
  const imp = emptyImport("manual", "By hand", { month, year })
  imp.albums = albums.filter((a) => !a.demo).map((a) => ({
    title: a.title,
    artist: a.artist,
    minutes: a.minutes ?? null,
    plays: a.plays ?? null,
    days: a.days ?? [],
    favorites: a.favorites ?? [],
    source: a.imported?.source ?? "manual",
    confidence: a.imported?.confidence ?? "manual",
  }))
  const known = imp.albums.filter((a) => a.minutes != null)
  imp.listeningDuration.minutes = known.length === imp.albums.length && known.length ? known.reduce((s, a) => s + a.minutes, 0) : null
  return imp
}
