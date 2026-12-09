// DEMONSTRATION POSTERS for the gallery. Every album, artist and track below
// is invented ("(demo)" in each name); none describes a real record or a real
// person's listening. Each month is built to test a different situation of
// the engine: few or many albums, listening early or late in the month,
// steady or in bursts, months without dates or without counts, light and
// dark covers, near and far palettes. The posters are rendered live by the
// real engine (compose.js), never stored as pictures.

const P = (...pairs) => pairs.map(([hex, weight]) => ({ hex, weight }))
const range = (a, b, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step)
let n = 0
const A = (title, artist, palette, listen = {}) => ({ id: `g${++n}`, demo: true, title, artist: `${artist} (demo)`, palette, ...listen })
const fav = (title, plays) => ({ title, plays })

export const DEMO_GALLERY = [
  {
    key: "d01", seed: 1107, family: "field", size: "l",
    data: { year: 2026, month: 11, albums: [
      A("Salt Hours", "Harbour Lights", P(["#1F4E79", .42], ["#E9B44C", .27], ["#9FC5C9", .19], ["#0F1E2E", .12]), { minutes: 212, plays: 46, days: [2, 3, 5, 9, 10, 14, 16, 21, 22, 23, 28], favorites: [fav("Low Tide Choir", 14), fav("Glass Buoy", 7)] }),
      A("Ochre Season", "Lia Moreno", P(["#C8553D", .4], ["#F2D0A4", .3], ["#588B8B", .18], ["#2B2D42", .12]), { minutes: 96, plays: 21, days: [6, 7, 12, 13, 19, 20], favorites: [fav("Clay Window", 6)] }),
      A("Night Ferry Tapes", "Tide Tables", P(["#D7A6C8", .45], ["#5C4D7D", .3], ["#F4EDE4", .25]), { minutes: 58, plays: 12, days: [17, 25, 26, 29] }),
    ] },
  },
  {
    // one album, every day: the whole month is a single pigment
    key: "d02", seed: 3021, family: "field", size: "s",
    data: { year: 2026, month: 3, albums: [
      A("Paper Lanterns", "Seven Rooms", P(["#E63946", .5], ["#F1FAEE", .3], ["#1D3557", .2]), { minutes: 1320, plays: 300, days: range(1, 31), favorites: [fav("Kite", 40)] }),
    ] },
  },
  {
    // eight albums with a long tail: the log keeps the small ones visible
    key: "d03", seed: 512, family: "field", size: "m",
    data: { year: 2026, month: 5, albums: [
      A("Concrete Bloom", "Atlas Fern", P(["#2A9D8F", .5], ["#E9C46A", .3], ["#264653", .2]), { minutes: 1800, days: range(1, 31, 2), favorites: [fav("Spill", 30)] }),
      A("Low Season", "Mira Kade", P(["#F4A261", .6], ["#2B2B2B", .4]), { minutes: 600, days: range(2, 30, 4) }),
      A("Tin Moon", "The Quiet Era", P(["#A8DADC", .5], ["#457B9D", .5]), { minutes: 240, days: [4, 11, 18, 25] }),
      A("Moss Radio", "Fen Coast", P(["#6A994E", .6], ["#F2E8CF", .4]), { minutes: 120, days: [6, 7, 8] }),
      A("Glass Hymns", "Orla Vey", P(["#BC4749", .5], ["#F7EDE2", .5]), { minutes: 60, days: [15] }),
      A("Pocket Weather", "Nimbus Kid", P(["#8D99AE", .6], ["#EDF2F4", .4]), { minutes: 40, days: [20, 21] }),
      A("Cedar Static", "Yarrow", P(["#9C6644", .7], ["#EDE0D4", .3]), { minutes: 25, days: [27] }),
      A("Afterglow Dial", "Low Orbit", P(["#FFB4A2", .6], ["#6D6875", .4]), { minutes: 12, days: [30] }),
    ] },
  },
  {
    // everything in the first week, then silence
    key: "d04", seed: 88, family: "field", size: "s",
    data: { year: 2026, month: 2, albums: [
      A("Winter Index", "North Arcade", P(["#0B132B", .4], ["#5BC0BE", .35], ["#FFFFFF", .25]), { minutes: 420, days: [1, 2, 3, 4, 5], dayMinutes: { 1: 40, 2: 70, 3: 120, 4: 110, 5: 80 }, favorites: [fav("Snowline", 22)] }),
      A("Frost Letters", "Kaito Rue", P(["#3A506B", .6], ["#C9D6DF", .4]), { minutes: 160, days: [2, 4, 6, 7] }),
    ] },
  },
  {
    // weekends only: the weekly rhythm shows as columns of pigment
    key: "d05", seed: 4410, family: "field", size: "m",
    data: { year: 2026, month: 8, albums: [
      A("Sunday Machines", "Velvet Grid", P(["#FF006E", .45], ["#FFBE0B", .35], ["#3A86FF", .2]), { minutes: 540, days: [1, 2, 8, 9, 15, 16, 22, 23, 29, 30], favorites: [fav("Neon Pier", 18)] }),
      A("Heat Mirage", "Sol Ana", P(["#FB5607", .6], ["#FFE8D6", .4]), { minutes: 300, days: [2, 9, 16, 23, 30] }),
      A("Pool Lights", "Cove", P(["#8338EC", .5], ["#E0AAFF", .5]), { minutes: 180, days: [1, 8, 15, 22, 29] }),
    ] },
  },
  {
    // no dates at all: one column per album, nothing is placed in time
    key: "d06", seed: 1971, family: "field", size: "s", settings: { layout: "rise" },
    data: { year: 2026, month: 6, albums: [
      A("Field Notes", "Wren Hollow", P(["#606C38", .5], ["#FEFAE0", .3], ["#BC6C25", .2]), { minutes: 300 }),
      A("Brass Garden", "Ondine", P(["#DDA15E", .6], ["#283618", .4]), { minutes: 140 }),
      A("Rain Count", "Thistle", P(["#8ECAE6", .6], ["#023047", .4]), { minutes: 90 }),
      A("Ember Lane", "Corvo", P(["#D62828", .6], ["#003049", .4]), { minutes: 50 }),
    ] },
  },
  {
    // no counts at all: equal weights, said on the poster's notices
    key: "d07", seed: 260, family: "field", size: "m",
    data: { year: 2026, month: 9, albums: [
      A("Quiet Machines", "Halden", P(["#E0E1DD", .5], ["#778DA9", .3], ["#1B263B", .2]), { days: [3, 10, 17, 24] }),
      A("Lantern Sea", "Mar Aberto", P(["#F28482", .6], ["#84A59D", .4]), { days: [5, 12, 19, 26] }),
      A("Copper Choir", "Ilse Varo", P(["#B08968", .6], ["#7F5539", .4]), { days: [7, 14, 21, 28] }),
    ] },
  },
  {
    // a burst: one album seventeen hours in three days, everything else quiet
    key: "d08", seed: 7350, family: "field", size: "l", settings: { layout: "radial" },
    data: { year: 2026, month: 10, albums: [
      A("Red Signal", "Static Bloom", P(["#9D0208", .4], ["#F48C06", .35], ["#FFBA08", .25]), { minutes: 1020, days: [12, 13, 14], dayMinutes: { 12: 240, 13: 480, 14: 300 }, favorites: [fav("Flare", 60), fav("Siren Song", 31)] }),
      A("Grey Hours", "Paulo Dune", P(["#6C757D", .6], ["#DEE2E6", .4]), { minutes: 90, days: [2, 8, 20, 27] }),
      A("Slow Return", "Ama Lin", P(["#344E41", .6], ["#A3B18A", .4]), { minutes: 70, days: [5, 22, 30] }),
    ] },
  },
  {
    // near palettes: blues and teals that agree, mixing without a seam
    key: "d09", seed: 6060, family: "field", size: "s",
    data: { year: 2026, month: 7, albums: [
      A("Deep Shelf", "Marina Oaks", P(["#03045E", .4], ["#0077B6", .35], ["#90E0EF", .25]), { minutes: 400, days: range(1, 31, 3), favorites: [fav("Undertow", 12)] }),
      A("Blue Hour Sessions", "Kelp", P(["#00B4D8", .5], ["#CAF0F8", .5]), { minutes: 260, days: range(2, 31, 3) }),
      A("Harbour Fog", "Saltmarsh", P(["#48CAE4", .6], ["#023E8A", .4]), { minutes: 180, days: range(3, 31, 3) }),
    ] },
  },
  {
    // dark covers: the ground is chosen light so the pigments read
    key: "d10", seed: 2906, family: "field", size: "m",
    data: { year: 2026, month: 12, albums: [
      A("Basement Psalms", "Black Lantern", P(["#10002B", .4], ["#3C096C", .35], ["#7B2CBF", .25]), { minutes: 620, plays: 140, days: [1, 4, 8, 11, 15, 18, 22, 25, 29], favorites: [fav("Candle Wire", 25)] }),
      A("Soot Waltz", "Graphite", P(["#1B1B1E", .5], ["#373F51", .3], ["#58A4B0", .2]), { minutes: 310, plays: 70, days: [2, 9, 16, 23, 30] }),
      A("Iron Lullaby", "Mor", P(["#22223B", .5], ["#4A4E69", .3], ["#9A8C98", .2]), { minutes: 150, plays: 33, days: [6, 13, 20, 27] }),
    ] },
  },
  {
    // the month ends loud: listening grows week by week
    key: "d11", seed: 1404, family: "field", size: "s", settings: { layout: "diagonal" },
    data: { year: 2026, month: 4, albums: [
      A("Ascent", "Kite Engine", P(["#F15BB5", .4], ["#FEE440", .35], ["#00BBF9", .25]), { minutes: 700, days: range(18, 30), dayMinutes: Object.fromEntries(range(18, 30).map((d) => [d, (d - 15) * 8])), favorites: [fav("Climb", 20)] }),
      A("First Light", "Ona", P(["#00F5D4", .6], ["#9B5DE5", .4]), { minutes: 180, days: [1, 8, 15, 22, 29] }),
    ] },
  },
  {
    // the same month as #01 drawn as Waves, to compare the forms
    key: "d12", seed: 1107, family: "waves", size: "m",
    data: null, // filled below from #01
  },
  {
    // a ribbon larger than the sheet: one long, calm month on a red ground,
    // seen from close by, its outer loops running off three edges
    key: "d13", seed: 2611, family: "waves", size: "m", settings: { span: 1.45, anchor: [0.6, 0.43], density: 0.75, vibration: 0.3, turbulence: 0.25 },
    data: { year: 2026, month: 1, albums: [
      A("Red Field Sessions", "Mareh", P(["#C4432F", .46], ["#F2D6BD", .24], ["#2F6F73", .18], ["#18202B", .12]), { minutes: 940, plays: 190, days: range(1, 31).filter((d) => d % 6 !== 0), favorites: [fav("Long Shore", 26)] }),
      A("Paper Moon Radio", "Ilse Tanaka", P(["#8CC7BE", .42], ["#F4EADA", .33], ["#E58B6D", .25]), { minutes: 260, plays: 58, days: [6, 12, 18, 24, 30], favorites: [fav("Static Garden", 9)] }),
    ] },
  },
  {
    // dark covers on a light ground, laid along a diagonal: the month
    // climbs from the lower left to the upper right
    key: "d14", seed: 5172, family: "field", size: "m", settings: { layout: "diagonal", reach: 0.55 },
    data: { year: 2025, month: 9, albums: [
      A("Ink Atlas", "Hollow Coast", P(["#1D3557", .45], ["#E63946", .3], ["#457B9D", .25]), { minutes: 480, plays: 110, days: [3, 4, 5, 11, 12, 18, 19, 20, 26], favorites: [fav("Margins", 16)] }),
      A("Rust & Rain", "Oda Vale", P(["#7F2E1F", .5], ["#D08C60", .3], ["#2B2B2B", .2]), { minutes: 210, plays: 44, days: [7, 8, 14, 21, 28] }),
      A("Blue Hour Index", "Sora Mint", P(["#264653", .55], ["#2A9D8F", .45]), { minutes: 120, plays: 30, days: [1, 15, 16, 29, 30] }),
    ] },
  },
  {
    // six albums as concentric rings: time turns around the centre
    key: "d15", seed: 9031, family: "field", size: "m", settings: { layout: "radial", reach: 0.3, turbulence: 0.12, flow: 0.9 },
    data: { year: 2025, month: 12, albums: [
      A("Orbit Songs", "Lumen Bay", P(["#F6BD60", .5], ["#F7EDE2", .3], ["#84A59D", .2]), { minutes: 640, plays: 150, days: range(1, 31, 2), favorites: [fav("Perihelion", 20)] }),
      A("Soft Machines", "Vera Kline", P(["#F28482", .6], ["#F5CAC3", .4]), { minutes: 380, plays: 90, days: range(2, 30, 3) }),
      A("Cold Lake", "Aune", P(["#84A59D", .55], ["#DDE5B6", .45]), { minutes: 260, plays: 60, days: [5, 6, 12, 13, 19, 20] }),
      A("Velvet Static", "Nightjar", P(["#9D8DF1", .6], ["#E2DAFF", .4]), { minutes: 150, plays: 33, days: [9, 10, 23, 24] }),
      A("Salt Letters", "Bruma", P(["#B8DEDC", .7], ["#5E8C8A", .3]), { minutes: 90, plays: 20, days: [16, 27] }),
      A("Last Ember", "Fogo Lento", P(["#E76F51", .7], ["#F4A261", .3]), { minutes: 70, plays: 14, days: [30, 31], favorites: [fav("Coal", 6)] }),
    ] },
  },
]
DEMO_GALLERY[11].data = DEMO_GALLERY[0].data
// Waves and Marbling read the music's character; the demo gives one
for (const [i, a] of DEMO_GALLERY[0].data.albums.entries()) a.character = [
  { genre: "dream pop", energy: 0.36, valence: 0.44, length: 262, gesture: "breath", sources: ["demo"] },
  { genre: "alternative rock", energy: 0.78, valence: 0.34, length: 214, gesture: "comb", sources: ["demo"] },
  { genre: "house", energy: 0.72, valence: 0.74, length: 371, gesture: "rings", sources: ["demo"] },
][i]
// the music of #13: calm, warm, long songs (one slow fold, few lobes)
for (const [i, a] of DEMO_GALLERY[12].data.albums.entries()) a.character = [
  { genre: "ambient", energy: 0.42, valence: 0.62, length: 352, gesture: "breath", sources: ["demo"] },
  { genre: "art pop", energy: 0.55, valence: 0.7, length: 236, gesture: "rings", sources: ["demo"] },
][i]

export const demoRecipe = (d) => ({ seed: d.seed, data: structuredClone(d.data), settings: { family: d.family, ...d.settings } })
