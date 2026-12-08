// The one shape every importer produces. Nothing is invented: a field the
// source does not have stays null (or an empty list), and every album keeps
// where it came from and how sure we are of it.
//
// {
//   period: { month, year },
//   albums:  [{ title, artist, minutes, plays, days[], favorites[{title, plays}], source, confidence }],
//   artists: [{ name, minutes, plays }],
//   tracks:  [{ title, artist, album, minutes, plays }],
//   playCounts: { total },          // null when the source does not count plays
//   listeningDuration: { minutes }, // null when the source has no durations
//   genres:  [{ name, share }],     // share 0–1, or null when the source only lists them
//   source:  { kind, label, files? },
//   confidence: "exact" | "derived" | "manual",
//   notes: [{code, …}]              // what is missing or assumed; the interface words each code
// }
//
// confidence:
//   exact    read from a machine-readable export (the Spotify JSON)
//   derived  computed from exact data with a documented rule (e.g. favourites
//            = most played tracks of an album)
//   manual   typed or confirmed by the person (Spotify Pie, by hand)

export function emptyImport(kind, label, period) {
  return {
    period: period ?? { month: null, year: null },
    albums: [],
    artists: [],
    tracks: [],
    playCounts: { total: null },
    listeningDuration: { minutes: null },
    genres: [],
    source: { kind, label },
    confidence: "manual",
    notes: [],
  }
}

/** Albums of an import as albums of a recipe (the editor's own format). */
export function toRecipeAlbums(imp, { uid = () => "i" + Math.random().toString(36).slice(2, 9) } = {}) {
  return imp.albums.map((a) => ({
    id: uid(),
    title: a.title,
    artist: a.artist,
    minutes: a.minutes != null ? Math.round(a.minutes) : null,
    plays: a.plays ?? null,
    days: a.days ?? [],
    dayMinutes: a.dayMinutes ?? {},
    favorites: a.favorites ?? [],
    palette: [],
    imported: { source: imp.source.kind, confidence: a.confidence ?? imp.confidence },
  }))
}
