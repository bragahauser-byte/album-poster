// What an album is like, in the general consensus: its genre, how agitated it
// is, how melancholic or joyful, how long its songs run. The poster does not
// listen to the audio. It reads what listeners agree on (genre tags voted on
// MusicBrainz) and what the catalogue measures (tempo, loudness and length
// of each track on Deezer), and turns that into four numbers:
//
//   energy   0 calm … 1 agitated
//   valence  0 melancholic … 1 joyful
//   length   average song length, in seconds
//   gesture  which way of moving the water suits it: comb, rings or breath
//
// The table is a reading of common descriptions of each genre, not a
// measurement. Each value can be changed by hand in the editor.

/** genre → [energy, valence, gesture] */
const GENRES = [
  // heavy, fast, loud
  ["grindcore", 1, 0.2, "comb"], ["death metal", 0.97, 0.15, "comb"], ["black metal", 0.95, 0.1, "comb"],
  ["thrash", 0.95, 0.35, "comb"], ["hardcore", 0.95, 0.35, "comb"], ["metalcore", 0.92, 0.3, "comb"],
  ["nu metal", 0.88, 0.3, "comb"], ["heavy metal", 0.88, 0.4, "comb"], ["metal", 0.88, 0.35, "comb"],
  ["sludge", 0.8, 0.15, "comb"], ["doom", 0.55, 0.1, "breath"], ["stoner", 0.7, 0.4, "comb"],
  ["punk", 0.92, 0.55, "comb"], ["pop punk", 0.85, 0.7, "comb"], ["post-hardcore", 0.88, 0.3, "comb"],
  ["emo", 0.75, 0.2, "comb"], ["grunge", 0.82, 0.25, "comb"], ["noise", 0.9, 0.25, "comb"],
  ["garage", 0.82, 0.6, "comb"], ["hard rock", 0.85, 0.55, "comb"], ["funk rock", 0.8, 0.72, "comb"],
  ["alternative rock", 0.72, 0.42, "comb"], ["indie rock", 0.66, 0.5, "comb"], ["post-punk", 0.7, 0.3, "comb"],
  ["psychedelic", 0.55, 0.55, "rings"], ["progressive", 0.62, 0.45, "rings"], ["post-rock", 0.5, 0.35, "breath"],
  ["shoegaze", 0.55, 0.35, "breath"], ["dream pop", 0.38, 0.45, "breath"], ["rock", 0.72, 0.55, "comb"],
  // dance and electronic
  ["drum and bass", 0.92, 0.55, "rings"], ["techno", 0.85, 0.45, "rings"], ["trance", 0.8, 0.6, "rings"],
  ["house", 0.78, 0.72, "rings"], ["edm", 0.88, 0.7, "rings"], ["dubstep", 0.88, 0.4, "rings"],
  ["electro", 0.8, 0.6, "rings"], ["synthwave", 0.65, 0.5, "rings"], ["synth-pop", 0.65, 0.65, "rings"],
  ["disco", 0.8, 0.88, "rings"], ["dance", 0.8, 0.78, "rings"], ["electronic", 0.68, 0.55, "rings"],
  ["trip hop", 0.4, 0.3, "breath"], ["downtempo", 0.3, 0.45, "breath"], ["idm", 0.6, 0.4, "rings"],
  ["ambient", 0.1, 0.45, "breath"], ["new age", 0.1, 0.6, "breath"], ["drone", 0.12, 0.25, "breath"],
  // pop, hip hop, r&b
  ["k-pop", 0.8, 0.8, "rings"], ["j-pop", 0.75, 0.78, "rings"], ["dance-pop", 0.8, 0.82, "rings"],
  ["indie pop", 0.55, 0.62, "rings"], ["art pop", 0.5, 0.5, "rings"], ["pop", 0.68, 0.75, "rings"],
  ["trap", 0.78, 0.4, "comb"], ["drill", 0.8, 0.25, "comb"], ["hip hop", 0.72, 0.55, "comb"], ["hip-hop", 0.72, 0.55, "comb"],
  ["rap", 0.75, 0.5, "comb"], ["r&b", 0.5, 0.6, "breath"], ["rnb", 0.5, 0.6, "breath"], ["neo soul", 0.4, 0.6, "breath"],
  ["soul", 0.5, 0.65, "breath"], ["funk", 0.78, 0.85, "rings"], ["gospel", 0.6, 0.8, "breath"],
  // acoustic and older forms
  ["singer-songwriter", 0.3, 0.4, "breath"], ["folk", 0.3, 0.5, "breath"], ["indie folk", 0.32, 0.45, "breath"],
  ["acoustic", 0.3, 0.5, "breath"], ["country", 0.5, 0.62, "comb"], ["americana", 0.42, 0.5, "breath"],
  ["blues", 0.45, 0.3, "breath"], ["jazz", 0.45, 0.6, "rings"], ["bebop", 0.75, 0.65, "rings"], ["swing", 0.7, 0.8, "rings"],
  ["bossa nova", 0.3, 0.68, "breath"], ["classical", 0.3, 0.5, "breath"], ["opera", 0.5, 0.45, "breath"],
  ["baroque", 0.45, 0.6, "rings"], ["minimalism", 0.25, 0.5, "rings"], ["soundtrack", 0.4, 0.45, "breath"],
  ["lo-fi", 0.25, 0.45, "breath"], ["chill", 0.2, 0.6, "breath"],
  // latin and brazilian
  ["reggaeton", 0.82, 0.8, "rings"], ["salsa", 0.85, 0.88, "rings"], ["cumbia", 0.75, 0.85, "rings"],
  ["latin", 0.75, 0.78, "rings"], ["reggae", 0.5, 0.78, "rings"], ["dancehall", 0.75, 0.75, "rings"], ["ska", 0.85, 0.85, "comb"],
  ["mpb", 0.4, 0.6, "breath"], ["samba", 0.8, 0.88, "rings"], ["pagode", 0.75, 0.85, "rings"], ["axé", 0.88, 0.92, "rings"],
  ["forró", 0.8, 0.85, "rings"], ["sertanejo", 0.6, 0.55, "comb"], ["funk carioca", 0.88, 0.75, "rings"],
  ["brazilian", 0.6, 0.72, "rings"], ["afrobeat", 0.8, 0.82, "rings"], ["afrobeats", 0.78, 0.82, "rings"], ["flamenco", 0.7, 0.45, "comb"],
]

// Deezer names genres in the visitor's language; the common ones, in
// Portuguese and Spanish, point at the table above.
const ALIASES = {
  alternativo: "alternative rock", alternative: "alternative rock", "música alternativa": "alternative rock",
  eletrônica: "electronic", electrónica: "electronic", electro: "electro", "música eletrônica": "electronic",
  clássica: "classical", clásica: "classical", "rap/hip hop": "hip hop", "hip hop/rap": "hip hop",
  "r&b/soul": "r&b", "soul & funk": "soul", "música brasileira": "brazilian", "brazilian music": "brazilian",
  "música latina": "latin", "latin music": "latin", "trilhas sonoras": "soundtrack", "bandas sonoras": "soundtrack", films: "soundtrack",
  "filmes/games": "soundtrack", "films/games": "soundtrack", infantil: "pop", kids: "pop", "música infantil": "pop",
  "música africana": "afrobeat", "african music": "afrobeat", "música asiática": "k-pop", "asian music": "k-pop",
  sertanejo: "sertanejo", pagode: "pagode", samba: "samba", forró: "forró", axé: "axé", mpb: "mpb",
  "música romântica": "singer-songwriter", "rock alternativo": "alternative rock", "pop internacional": "pop",
  "pop nacional": "pop", "indie/alternativo": "indie rock", indie: "indie rock", "dance/eletrônica": "dance",
}

// what listeners often tag directly as mood
const MOODS = [
  ["melancholic", null, -0.35], ["melancholy", null, -0.35], ["sad", -0.05, -0.4], ["depressive", -0.1, -0.45], ["dark", 0.05, -0.3],
  ["gloomy", -0.05, -0.35], ["bleak", 0, -0.35], ["mellow", -0.2, 0], ["calm", -0.3, 0.05], ["relaxing", -0.3, 0.1], ["chill", -0.3, 0.1],
  ["happy", 0.05, 0.35], ["uplifting", 0.1, 0.35], ["joyful", 0.1, 0.4], ["fun", 0.15, 0.3], ["party", 0.25, 0.3], ["summer", 0.1, 0.25],
  ["energetic", 0.3, 0.1], ["aggressive", 0.3, -0.15], ["angry", 0.3, -0.25], ["heavy", 0.25, -0.1], ["fast", 0.2, 0.05], ["slow", -0.25, -0.05],
  ["romantic", -0.1, 0.15], ["love", -0.05, 0.15], ["nostalgic", -0.1, -0.1], ["atmospheric", -0.2, -0.05], ["epic", 0.15, 0.05],
]

const clamp01 = (v) => Math.min(1, Math.max(0, v))
const norm = (s) => String(s).toLowerCase().trim()

function genreRow(name) {
  const n = ALIASES[norm(name)] ?? norm(name)
  return GENRES.find(([g]) => n === g) ?? GENRES.find(([g]) => n.includes(g)) ?? null
}

/**
 * @param {{genres?:string[], tags?:{name:string,count:number}[], tempo?:number,
 *          loudness?:number, length?:number}} facts
 *   genres: the catalogue's genres; tags: community tags with vote counts;
 *   tempo: average bpm; loudness: average gain in dB; length: seconds per song
 * @returns {{energy:number, valence:number, length:number|null, gesture:string,
 *            genre:string|null, sources:string[]}}
 */
export function readCharacter(facts = {}) {
  const tags = [...(facts.tags ?? [])].sort((a, b) => b.count - a.count)
  const named = [
    ...tags.map((t) => ({ name: t.name, w: Math.max(1, t.count) })),
    ...(facts.genres ?? []).map((g) => ({ name: g, w: Math.max(1, tags[0]?.count ?? 1) * 0.6 })),
  ]
  let E = 0, V = 0, W = 0, genre = null
  const gestures = { comb: 0, rings: 0, breath: 0 }
  const sources = []
  for (const { name, w } of named) {
    const row = genreRow(name)
    if (!row) continue
    genre ??= row[0]
    E += row[1] * w
    V += row[2] * w
    W += w
    gestures[row[3]] += w
  }
  let energy = W ? E / W : 0.5
  let valence = W ? V / W : 0.5
  if (W) sources.push("genre")
  // moods tagged by listeners push the genre's reading
  for (const t of tags) {
    const m = MOODS.find(([k]) => norm(t.name) === k)
    if (!m) continue
    const k = Math.min(1, t.count / Math.max(1, tags[0].count))
    if (m[1] != null) energy += m[1] * k
    valence += m[2] * k
    if (!sources.includes("mood tags")) sources.push("mood tags")
  }
  // what the catalogue measures: faster and louder is more agitated
  if (Number.isFinite(facts.tempo) && facts.tempo > 0) {
    const fromTempo = clamp01((facts.tempo - 70) / 90) // 70 bpm calm … 160 bpm agitated
    energy = energy * 0.65 + fromTempo * 0.35
    sources.push("tempo")
  }
  if (Number.isFinite(facts.loudness)) {
    const fromGain = clamp01((facts.loudness + 16) / 12) // −16 dB quiet … −4 dB loud
    energy = energy * 0.8 + fromGain * 0.2
    sources.push("loudness")
  }
  // long songs read as slower and more inward; very short ones as urgent
  const length = Number.isFinite(facts.length) && facts.length > 0 ? facts.length : null
  if (length) {
    energy -= clamp01((length - 300) / 300) * 0.12
    energy += clamp01((150 - length) / 60) * 0.08
    sources.push("song length")
  }
  const gesture = W ? Object.entries(gestures).sort((a, b) => b[1] - a[1])[0][0] : energy > 0.62 ? "comb" : energy < 0.38 ? "breath" : "rings"
  return { energy: +clamp01(energy).toFixed(3), valence: +clamp01(valence).toFixed(3), length, gesture, genre, sources }
}

/** Words for the reading, in the editor and the key. */
export function describeCharacter(c) {
  const e = c.energy, v = c.valence
  const energy = e > 0.78 ? "agitated" : e > 0.6 ? "driving" : e > 0.4 ? "steady" : e > 0.22 ? "calm" : "still"
  const mood = v > 0.72 ? "joyful" : v > 0.56 ? "bright" : v > 0.42 ? "bittersweet" : v > 0.26 ? "melancholic" : "dark"
  const len = !c.length ? null : c.length > 330 ? "long songs" : c.length < 170 ? "short songs" : null
  return [energy, mood, len].filter(Boolean)
}
