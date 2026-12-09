// Genres: a poster made from a kind of music instead of a record.
//
// An album gives the poster its colours (its cover) and its form (when and
// how much it was heard). A genre has no cover and nobody's month, so each
// one here is a reading of the genre, written by hand and documented:
//
//   LAYERS      two or three real, well-known currents of the genre (no
//               invented names), each a layer of the poster, as albums are
//   PIGMENTS    a palette designed for the genre's visual culture, not taken
//               from any cover; the only place in Album Poster where colour
//               is chosen for a genre (album posters never do this)
//   RHYTHM      the genre's pulse written as a month: which days of the week
//               it lives on, and how hard (minutes per day)
//   CHARACTER   energy, mood and song length, from the same genre table the
//               catalogue reading uses (engine/character.js)
//   FORM        the family and arrangement that suit it, with its settings
//
// Choosing a genre builds the poster from these; everything stays editable,
// and albums or songs can be added on top as further layers.

const P = (...pairs) => pairs.map(([hex, weight]) => ({ hex, weight }))
const C = (genre, energy, valence, length) => ({ genre, energy, valence, length, sources: ["genre"] })

/**
 * The pulse of a genre over a month: rule(weekday, day) → minutes that day
 * (weekday 0 = Monday … 6 = Sunday; 0 or nothing = not heard).
 */
function pulse(year, month, rule) {
  const n = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const first = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7
  const days = [], dayMinutes = {}
  for (let d = 1; d <= n; d++) {
    const m = Math.round(rule((first + d - 1) % 7, d, n) || 0)
    if (m > 0) { days.push(d); dayMinutes[d] = m }
  }
  return { days, dayMinutes, minutes: Object.values(dayMinutes).reduce((s, v) => s + v, 0) }
}
const FRI = 4, SAT = 5, SUN = 6

export const GENRES = [
  {
    // Heavy metal: density and pressure. The ribbon is driven to its most
    // lobed and folded (energy near the top of the scale), hairlines in
    // steel and bone over black, a thread of oxblood; thrash hits hardest on
    // Friday and Saturday, doom drags through Sunday in long songs.
    key: "metal", seed: 6660, family: "waves",
    settings: { span: 1.55, anchor: [0.5, 0.46], density: 1, vibration: 1, turbulence: 0.9, flow: 1, chroma: 0.9, grain: 0.6, bleed: 0.3 },
    layers: [
      { title: "Heavy metal", palette: P(["#0A0A0B", 0.62], ["#9AA0A6", 0.14], ["#D8D2C4", 0.1], ["#3A3D42", 0.09], ["#7A1016", 0.05]), character: C("heavy metal", 0.93, 0.3, 290),
        rule: (w) => (w === FRI || w === SAT ? 150 : 70) },
      { title: "Thrash metal", palette: P(["#C9CDD2", 0.4], ["#5E636A", 0.3], ["#1C1D20", 0.2], ["#8E1A1F", 0.1]), character: C("thrash", 0.98, 0.25, 250),
        rule: (w) => (w === FRI || w === SAT ? 170 : w === 2 ? 40 : 0) },
      { title: "Doom metal", palette: P(["#4A2A2C", 0.4], ["#2A2B2F", 0.3], ["#B9AE9A", 0.2], ["#6B6F75", 0.1]), character: C("doom", 0.6, 0.1, 470),
        rule: (w) => (w === SUN ? 190 : w === 2 ? 60 : 0) },
    ],
  },
  {
    // Brazilian funk: the tamborzão loop and the baile on the weekend. The
    // month on its grid, left to right, repeats the same three nights every
    // week: four identical bursts, a beat you can see. Night ground; lime,
    // magenta and cyan that read as screen light and sound system LEDs.
    key: "funk", seed: 1300, family: "field",
    settings: { layout: "drift", reach: 0.9, density: 1, flow: 0.95, turbulence: 0.75, chroma: 1.15, grain: 0.5 },
    layers: [
      { title: "Funk carioca", palette: P(["#C8FF1F", 0.34], ["#FF2E8A", 0.3], ["#15F0FF", 0.18], ["#FFFFFF", 0.1], ["#2A0B57", 0.08]), character: C("funk carioca", 0.9, 0.74, 170),
        rule: (w) => (w === FRI ? 180 : w === SAT ? 240 : w === SUN ? 110 : 0) },
      { title: "Funk ostentação", palette: P(["#F4C430", 0.4], ["#FFFFFF", 0.25], ["#FF2E8A", 0.2], ["#101010", 0.15]), character: C("funk carioca", 0.85, 0.8, 190),
        rule: (w) => (w === 3 ? 50 : w === SAT ? 80 : 0) },
      { title: "Brega funk", palette: P(["#FF5BC8", 0.4], ["#8B5CFF", 0.3], ["#15F0FF", 0.2], ["#FFFFFF", 0.1]), character: C("funk carioca", 0.88, 0.85, 160),
        rule: (w) => (w === SUN ? 90 : w === 1 ? 30 : 0) },
    ],
  },
  {
    // Samba: the roda. Time runs around a centre, the layers are its rings;
    // partido-alto on the weekend, samba-enredo swelling at the end of the
    // month. Terracotta, ochre, deep green and the cream of whitewashed
    // walls: the backyard, not the postcard.
    key: "samba", seed: 1916, family: "field",
    settings: { layout: "radial", reach: 0.55, density: 0.9, flow: 0.75, turbulence: 0.5, chroma: 1.05 },
    layers: [
      { title: "Samba de roda", palette: P(["#B5523B", 0.35], ["#E2A73E", 0.25], ["#1F4D3A", 0.2], ["#EFE5CF", 0.12], ["#7A2E22", 0.08]), character: C("samba", 0.78, 0.86, 200),
        rule: (w) => (w === SAT || w === SUN ? 140 : w === 2 ? 40 : 0) },
      { title: "Partido-alto", palette: P(["#2E6B4F", 0.4], ["#D98C5F", 0.3], ["#F2E8D5", 0.2], ["#3B2A20", 0.1]), character: C("samba", 0.75, 0.88, 210),
        rule: (w) => (w === FRI || w === SAT ? 90 : 0) },
      { title: "Samba-enredo", palette: P(["#E2A73E", 0.4], ["#C0392B", 0.3], ["#FFFFFF", 0.2], ["#1F4D3A", 0.1]), character: C("samba", 0.86, 0.9, 260),
        rule: (w, d, n) => (d > n - 10 ? 40 + (d - (n - 10)) * 14 : 0) },
    ],
  },
  {
    // MPB: song as conversation, heard every day, quietly. Lines rising
    // slowly like the hills of Minas; sea, sand and a coral voice.
    key: "mpb", seed: 1967, family: "field",
    settings: { layout: "rise", reach: 0.45, density: 0.8, flow: 0.55, turbulence: 0.3 },
    layers: [
      { title: "MPB", palette: P(["#1F5751", 0.34], ["#22303A", 0.22], ["#C2573E", 0.18], ["#5F8BA0", 0.16], ["#A88A4E", 0.1]), character: C("mpb", 0.42, 0.6, 230),
        rule: (w) => (w === SUN ? 110 : 55) },
      { title: "Bossa nova", palette: P(["#3E7590", 0.4], ["#1F5751", 0.3], ["#A88A4E", 0.2], ["#22303A", 0.1]), character: C("bossa nova", 0.3, 0.68, 180),
        rule: (w) => (w === 2 || w === SUN ? 60 : 0) },
      { title: "Tropicália", palette: P(["#C2573E", 0.35], ["#C9962A", 0.3], ["#2F6B45", 0.2], ["#22303A", 0.15]), character: C("mpb", 0.62, 0.66, 200),
        rule: (w) => (w === FRI ? 70 : 0) },
    ],
  },
  {
    // Forró: the dance in pairs, a triangle, a zabumba and an accordion. Two
    // currents that step together, Friday to Sunday, the arrasta-pé of June.
    key: "forro", seed: 1946, family: "waves",
    settings: { span: 1.3, anchor: [0.5, 0.45], density: 0.85, vibration: 0.75, turbulence: 0.45, flow: 0.85, chroma: 1.1 },
    layers: [
      { title: "Forró pé-de-serra", palette: P(["#E8D5A8", 0.5], ["#B8432F", 0.2], ["#1E5B8C", 0.15], ["#E39B2E", 0.1], ["#2B2420", 0.05]), character: C("forró", 0.8, 0.85, 190),
        rule: (w) => (w >= FRI ? 120 : 0) },
      { title: "Baião", palette: P(["#E39B2E", 0.4], ["#1E5B8C", 0.3], ["#B8432F", 0.2], ["#F5EEDC", 0.1]), character: C("forró", 0.74, 0.8, 175),
        rule: (w) => (w === 2 ? 70 : w === SUN ? 50 : 0) },
    ],
  },
  {
    // Brazilian music as a whole: samba, baião, bossa nova and tropicália
    // braided into one long current, a different one leading each week.
    key: "brasil", seed: 1500, family: "field",
    settings: { layout: "diagonal", reach: 0.6, density: 0.9, flow: 0.7, turbulence: 0.45, chroma: 1.05 },
    layers: [
      { title: "Samba", palette: P(["#1F6B45", 0.34], ["#203A5C", 0.24], ["#A63A26", 0.18], ["#C8901E", 0.14], ["#2B2420", 0.1]), character: C("samba", 0.8, 0.88, 200),
        rule: (w, d) => (d <= 8 ? 120 : w === SAT ? 60 : 0) },
      { title: "Baião", palette: P(["#C8901E", 0.4], ["#A63A26", 0.3], ["#203A5C", 0.2], ["#2B2420", 0.1]), character: C("forró", 0.74, 0.8, 180),
        rule: (w, d) => (d > 8 && d <= 16 ? 110 : w === FRI ? 40 : 0) },
      { title: "Bossa nova", palette: P(["#3E7590", 0.4], ["#1F6B45", 0.3], ["#203A5C", 0.2], ["#C8901E", 0.1]), character: C("bossa nova", 0.3, 0.68, 180),
        rule: (w, d) => (d > 16 && d <= 23 ? 100 : w === SUN ? 40 : 0) },
      { title: "Tropicália", palette: P(["#C8901E", 0.35], ["#A63A26", 0.3], ["#3E7590", 0.2], ["#203A5C", 0.15]), character: C("mpb", 0.62, 0.66, 200),
        rule: (w, d) => (d > 23 ? 110 : 0) },
    ],
  },
  {
    // Rock: the riff as a diagonal force. Red, black and cream, the
    // loudest on Saturday; hard rock and punk cutting across.
    key: "rock", seed: 1969, family: "field",
    settings: { layout: "diagonal", reach: 0.7, density: 0.95, flow: 0.9, turbulence: 0.6, chroma: 1.1 },
    layers: [
      { title: "Rock", palette: P(["#C8102E", 0.36], ["#121212", 0.26], ["#F1E9D8", 0.2], ["#3B5B8C", 0.1], ["#8A8A8A", 0.08]), character: C("rock", 0.75, 0.55, 240),
        rule: (w) => (w === SAT ? 150 : w >= 3 ? 70 : 30) },
      { title: "Hard rock", palette: P(["#121212", 0.4], ["#E3B23C", 0.3], ["#C8102E", 0.2], ["#F1E9D8", 0.1]), character: C("hard rock", 0.86, 0.55, 260),
        rule: (w) => (w === FRI ? 120 : 0) },
      { title: "Punk", palette: P(["#F1E9D8", 0.4], ["#C8102E", 0.3], ["#121212", 0.3]), character: C("punk", 0.92, 0.55, 150),
        rule: (w, d) => (d % 9 === 0 ? 140 : 0) },
    ],
  },
  {
    // Indie rock: one current, drifting, guitars in faded colours, the
    // records changing hands from week to week.
    key: "indie", seed: 2001, family: "field",
    settings: { layout: "drift", reach: 0.55, density: 0.85, flow: 0.7, turbulence: 0.4 },
    layers: [
      { title: "Indie rock", palette: P(["#2F5E61", 0.32], ["#9C7A2E", 0.22], ["#9E4F55", 0.2], ["#2F3A40", 0.16], ["#5C7F8A", 0.1]), character: C("indie rock", 0.66, 0.5, 220),
        rule: (w, d) => (Math.floor(d / 7) % 2 === 0 ? 90 : w >= FRI ? 60 : 20) },
      { title: "Post-punk", palette: P(["#2F3A40", 0.45], ["#9E4F55", 0.35], ["#5C7F8A", 0.2]), character: C("post-punk", 0.7, 0.3, 230),
        rule: (w, d) => (Math.floor(d / 7) % 2 === 1 ? 80 : 0) },
      { title: "Garage rock", palette: P(["#9C7A2E", 0.5], ["#2F3A40", 0.3], ["#A04A35", 0.2]), character: C("garage", 0.82, 0.6, 170),
        rule: (w) => (w === SAT ? 70 : 0) },
    ],
  },
  {
    // Electronic music: the long night. Techno on the weekend, house in
    // between, ambient to come down; a ribbon larger than the sheet, in
    // ultramarine, silver and one acid line.
    key: "electronic", seed: 909, family: "waves",
    settings: { span: 1.95, anchor: [0.5, 0.5], density: 1, vibration: 0.85, turbulence: 0.35, flow: 0.8, chroma: 1.05 },
    layers: [
      { title: "Techno", palette: P(["#0B0E1A", 0.55], ["#3949FF", 0.2], ["#C9CED8", 0.15], ["#D7FF3A", 0.1]), character: C("techno", 0.86, 0.45, 390),
        rule: (w) => (w === FRI || w === SAT ? 220 : 0) },
      { title: "House", palette: P(["#3949FF", 0.4], ["#FF6BD5", 0.25], ["#E8EAF2", 0.25], ["#0B0E1A", 0.1]), character: C("house", 0.78, 0.72, 360),
        rule: (w) => (w >= 1 && w <= 3 ? 80 : 0) },
      { title: "Ambient", palette: P(["#C9CED8", 0.5], ["#7C8BFF", 0.3], ["#0B0E1A", 0.2]), character: C("ambient", 0.1, 0.45, 520),
        rule: (w) => (w === SUN ? 160 : 0) },
    ],
  },
  {
    // Hip-hop: the beat and the verse. Strokes climbing hard from the foot
    // of the sheet, gold and white on black, trap heavier than boom bap.
    key: "hiphop", seed: 1973, family: "field",
    settings: { layout: "rise", reach: 0.75, density: 0.95, flow: 0.9, turbulence: 0.55, chroma: 1.1 },
    layers: [
      { title: "Hip-hop", palette: P(["#D4A017", 0.32], ["#F2F2F2", 0.28], ["#121212", 0.2], ["#7A1E2C", 0.12], ["#5C5C5C", 0.08]), character: C("hip hop", 0.72, 0.55, 220),
        rule: (w) => (w <= 4 ? 70 : 40) },
      { title: "Trap", palette: P(["#121212", 0.4], ["#9B5DE5", 0.3], ["#F2F2F2", 0.3]), character: C("trap", 0.78, 0.4, 180),
        rule: (w) => (w === FRI || w === SAT ? 130 : 0) },
      { title: "Boom bap", palette: P(["#C9A66B", 0.4], ["#3A3A3A", 0.3], ["#F2F2F2", 0.3]), character: C("hip hop", 0.68, 0.5, 230),
        rule: (w) => (w === 1 || w === 3 ? 60 : 0) },
    ],
  },
  {
    // Jazz: improvisation around a standard. Contours that keep the theme
    // and wander from it, navy and brass, late at night.
    key: "jazz", seed: 1959, family: "waves",
    settings: { span: 1.2, anchor: [0.5, 0.44], density: 0.8, vibration: 0.6, turbulence: 0.55, flow: 0.75 },
    layers: [
      { title: "Jazz", palette: P(["#14213D", 0.55], ["#C9A227", 0.18], ["#EDE3CF", 0.12], ["#6C8EAD", 0.1], ["#7A2E2E", 0.05]), character: C("jazz", 0.45, 0.6, 330),
        rule: (w) => (w >= 3 ? 90 : 30) },
      { title: "Bebop", palette: P(["#C9A227", 0.5], ["#EDE3CF", 0.3], ["#7A2E2E", 0.2]), character: C("bebop", 0.75, 0.65, 280),
        rule: (w) => (w === FRI || w === SAT ? 90 : 0) },
      { title: "Cool jazz", palette: P(["#6C8EAD", 0.5], ["#EDE3CF", 0.3], ["#14213D", 0.2]), character: C("jazz", 0.35, 0.55, 360),
        rule: (w) => (w === SUN || w === 1 ? 80 : 0) },
    ],
  },
  {
    // Pop: the chorus that comes back. Everything turning round one bright
    // centre, every day, in pink, lilac and sky.
    key: "pop", seed: 2010, family: "field",
    settings: { layout: "radial", reach: 0.7, density: 0.95, flow: 0.8, turbulence: 0.5, chroma: 1.1 },
    layers: [
      { title: "Pop", palette: P(["#FF5FA2", 0.32], ["#BFA8FF", 0.24], ["#7CC6FE", 0.2], ["#FFF4F8", 0.14], ["#2B1E3F", 0.1]), character: C("pop", 0.68, 0.75, 200),
        rule: () => 70 },
      { title: "Dance-pop", palette: P(["#7CC6FE", 0.4], ["#FF5FA2", 0.3], ["#FFF4F8", 0.3]), character: C("dance-pop", 0.8, 0.82, 200),
        rule: (w) => (w >= FRI ? 90 : 0) },
      { title: "Synth-pop", palette: P(["#BFA8FF", 0.4], ["#2B1E3F", 0.3], ["#7CC6FE", 0.3]), character: C("synth-pop", 0.65, 0.65, 230),
        rule: (w) => (w === 1 || w === 3 ? 50 : 0) },
    ],
  },
]

export const genreByKey = Object.fromEntries(GENRES.map((g) => [g.key, g]))

/**
 * The layers of a genre as albums of the recipe, for a given month.
 * @returns {object[]} entries for recipe.data.albums
 */
export function genreLayers(g, year, month) {
  return g.layers.map((l, i) => {
    const p = pulse(year, month, l.rule)
    return {
      id: `${g.key}-${i + 1}`,
      kind: "genre",
      genre: g.key,
      title: l.title,
      artist: "",
      tracks: null,
      palette: structuredClone(l.palette),
      character: { ...l.character, gesture: l.character.energy > 0.62 ? "comb" : l.character.energy < 0.38 ? "breath" : "rings" },
      days: p.days,
      dayMinutes: p.dayMinutes,
      minutes: p.minutes,
      favorites: [],
    }
  })
}

/** a whole recipe for a genre: its layers, its form and its seed */
export function genreRecipe(g, year, month) {
  return { seed: g.seed, data: { year, month, albums: genreLayers(g, year, month) }, settings: { family: g.family, ...g.settings }, subject: { kind: "genre", genre: g.key } }
}
