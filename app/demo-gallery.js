// THE COLLECTION: twelve posters, twelve listeners. Every album below is a
// real record: title, artist, release year and track count checked against
// the catalogue (Deezer) and published track listings. The listeners are
// imagined: each month of listening is written to portray a musical identity
// (who plays what, how often, on which days), so the engine has something
// true to the music to answer to. Nobody's real listening is described.
//
// Colours: each palette is what the app's own reading of the album's cover
// gives (lookup.js → extractPalette): colour proportions only. No cover,
// photograph or artwork is stored or reproduced. Character (genre, energy,
// valence, song length) is the same catalogue reading the editor makes.
// The posters are rendered live by the real engine (compose.js), never
// stored as pictures.

const P = (...pairs) => pairs.map(([hex, weight]) => ({ hex, weight }))
const range = (a, b, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step)
const fav = (title, plays) => ({ title, plays })
const C = (genre, energy, valence, length, gesture) => ({ genre, energy, valence, length, gesture, sources: ["catalogue"] })

// the records, as the catalogue gives them
const R = {
  newAbnormal: { title: "The New Abnormal", artist: "The Strokes", released: 2020, tracks: 9, palette: P(["#5494A3", .31], ["#C8BB8E", .25], ["#4C6064", .21], ["#B48149", .13], ["#1F272A", .1]), character: C("indie rock", .74, .52, 301, "comb") },
  am: { title: "AM", artist: "Arctic Monkeys", released: 2013, tracks: 12, palette: P(["#0A1214", .84], ["#9FA1A2", .05], ["#D6D7D8", .04], ["#313638", .04], ["#65696A", .04]), character: C("indie rock", .61, .51, 209, "comb") },
  romance: { title: "Romance", artist: "Fontaines D.C.", released: 2024, tracks: 11, palette: P(["#257BBB", .29], ["#81AEB9", .27], ["#F06279", .2], ["#FB98C2", .15], ["#994A45", .09]), character: C("rock", .68, .47, 202, "comb") },
  darkSide: { title: "The Dark Side of the Moon", artist: "Pink Floyd", released: 1973, tracks: 10, palette: P(["#010101", .89], ["#000000", .05], ["#4E4F59", .03], ["#7BB275", .02], ["#EA5828", .01]), character: C("progressive", .52, .52, 257, "comb") },
  rumours: { title: "Rumours", artist: "Fleetwood Mac", released: 1977, tracks: 11, palette: P(["#FDFBE9", .69], ["#141519", .11], ["#C9CAC8", .09], ["#44464B", .06], ["#8D8F90", .05]), character: C("rock", .6, .53, 217, "comb") },
  cartola: { title: "Cartola", artist: "Cartola", released: 1976, tracks: 12, palette: P(["#0F1216", .43], ["#E7E2D9", .18], ["#6E6459", .14], ["#403938", .13], ["#978A7A", .11]), character: C("samba", .6, .88, 176, "rings") },
  dePeNoChao: { title: "De Pé no Chão", artist: "Beth Carvalho", released: 1978, tracks: 12, palette: P(["#67413F", .22], ["#BB8C53", .22], ["#261815", .22], ["#986043", .2], ["#C8BCA6", .14]), character: C("samba", .61, .88, 179, "rings") },
  clube: { title: "Clube da Esquina", artist: "Milton Nascimento & Lô Borges", released: 1972, tracks: 21, palette: P(["#C0A474", .35], ["#6C7651", .19], ["#575B40", .18], ["#8F9169", .15], ["#3F3C2B", .13]), character: C("mpb", .42, .61, 184, "breath") },
  acabouChorare: { title: "Acabou Chorare", artist: "Novos Baianos", released: 1972, tracks: 10, palette: P(["#3B3C3E", .33], ["#555850", .21], ["#A6AB9C", .17], ["#758072", .17], ["#E9EBE7", .11]), character: C("mpb", .51, .67, 237, "breath") },
  africaBrasil: { title: "África Brasil", artist: "Jorge Ben", released: 1976, tracks: 11, palette: P(["#0B1D17", .55], ["#D1C56A", .18], ["#2F342B", .13], ["#839A54", .08], ["#5A643B", .07]), character: C("mpb", .61, .64, 221, "breath") },
  racional: { title: "Racional Vol. 1", artist: "Tim Maia", released: 1975, tracks: 9, palette: P(["#F3F3F3", .3], ["#3A495C", .25], ["#DCD3B2", .17], ["#706F6C", .16], ["#B6A594", .12]), character: C("mpb", .53, .67, 220, "breath") },
  caju: { title: "CAJU", artist: "Liniker", released: 2024, tracks: 14, palette: P(["#96A7AE", .28], ["#AB423B", .27], ["#1D120D", .23], ["#60433E", .14], ["#CCC6B8", .08]), character: C("mpb", .43, .6, 296, "breath") },
  milCoisas: { title: "Mil Coisas Invisíveis", artist: "Tim Bernardes", released: 2022, tracks: 15, palette: P(["#0C753B", .34], ["#FCFDFA", .29], ["#B0B8A7", .21], ["#9A9C88", .11], ["#7B7D67", .05]), character: C("folk", .4, .58, 233, "breath") },
  actualLife3: { title: "Actual Life 3", artist: "Fred again..", released: 2022, tracks: 13, palette: P(["#1B38BA", .37], ["#081788", .23], ["#0D2DA6", .21], ["#2150C8", .16], ["#237BDB", .03]), character: C("electronic", .69, .63, 188, "rings") },
  inWaves: { title: "In Waves", artist: "Jamie xx", released: 2024, tracks: 12, palette: P(["#898989", .33], ["#6A6A6A", .28], ["#4B4B4B", .17], ["#A8A8A8", .16], ["#F9F9F9", .06]), character: C("house", .71, .63, 224, "rings") },
  ram: { title: "Random Access Memories", artist: "Daft Punk", released: 2013, tracks: 13, palette: P(["#0A0D0E", .79], ["#A2ADC0", .06], ["#7C777C", .05], ["#433C3C", .05], ["#DEDBC0", .05]), character: C("electronic", .63, .71, 343, "rings") },
  brat: { title: "BRAT", artist: "Charli XCX", released: 2024, tracks: 15, palette: P(["#8BCF00", .94], ["#416103", .02], ["#1A2702", .02], ["#050703", .01], ["#75AE02", .01]), character: C("electro", .74, .68, 166, "rings") },
  hmhas: { title: "HIT ME HARD AND SOFT", artist: "Billie Eilish", released: 2024, tracks: 10, palette: P(["#0B1119", .37], ["#0B1C2F", .28], ["#11304A", .16], ["#595D58", .12], ["#81857A", .07]), character: C("pop", .6, .63, 263, "rings") },
  sos: { title: "SOS", artist: "SZA", released: 2022, tracks: 23, palette: P(["#041028", .25], ["#3B6282", .25], ["#1E4465", .24], ["#0B2845", .24], ["#7F96AA", .03]), character: C("r&b", .52, .61, 177, "breath") },
  blonde: { title: "Blonde", artist: "Frank Ocean", released: 2016, tracks: 17, palette: P(["#E3E5E5", .64], ["#5F5854", .18], ["#41281F", .07], ["#201310", .07], ["#A7765F", .04]), character: C("neo soul", .47, .61, 212, "breath") },
  damn: { title: "DAMN.", artist: "Kendrick Lamar", released: 2017, tracks: 14, palette: P(["#71404C", .36], ["#DEDEEB", .27], ["#35282F", .19], ["#BCBAC5", .12], ["#D82A29", .07]), character: C("hip hop", .68, .55, 235, "comb") },
  cmiygl: { title: "CALL ME IF YOU GET LOST", artist: "Tyler, The Creator", released: 2021, tracks: 16, palette: P(["#FEFEFD", .71], ["#DFD9BF", .19], ["#B8B49C", .07], ["#918377", .02], ["#734B43", .01]), character: C("hip hop", .69, .56, 198, "comb") },
  folklore: { title: "folklore", artist: "Taylor Swift", released: 2020, tracks: 16, palette: P(["#A0A0A0", .27], ["#848484", .24], ["#C4C4C4", .22], ["#EAEAEA", .17], ["#5A5A5A", .1]), character: C("pop", .59, .63, 238, "rings") },
  punisher: { title: "Punisher", artist: "Phoebe Bridgers", released: 2020, tracks: 11, palette: P(["#0A1F32", .49], ["#181720", .28], ["#690E1F", .11], ["#45131F", .07], ["#8A1520", .04]), character: C("indie rock", .47, .47, 222, "breath") },
  onceTwice: { title: "Once Twice Melody", artist: "Beach House", released: 2022, tracks: 18, palette: P(["#F5F5F5", .48], ["#F0EFED", .4], ["#E5D7A5", .06], ["#C7AC6C", .04], ["#A5833C", .03]), character: C("alternative rock", .7, .42, 282, "comb") },
  motomami: { title: "MOTOMAMI", artist: "ROSALÍA", released: 2022, tracks: 16, palette: P(["#FEFDFD", .59], ["#DEB19D", .14], ["#DB4242", .11], ["#413B37", .1], ["#937061", .06]), character: C("pop", .66, .64, 159, "rings") },
  verano: { title: "Un Verano Sin Ti", artist: "Bad Bunny", released: 2022, tracks: 23, palette: P(["#E9705F", .33], ["#D0BED2", .24], ["#BA3724", .18], ["#F6AF24", .17], ["#6EAE5C", .09]), character: C("reggaeton", .69, .69, 213, "rings") },
}

let n = 0
/** one record in one imagined month: the record's facts, then the listening */
const A = (rec, listen = {}) => ({ id: `g${++n}`, ...structuredClone(rec), ...listen })

export const DEMO_GALLERY = [
  {
    // the indie rock listener: one record on repeat, AM for the weekends,
    // Romance arriving late. A diagonal of controlled tension.
    key: "d01", seed: 1107, family: "field", size: "l", file: "the-new-abnormal-the-strokes",
    settings: { layout: "diagonal", reach: 0.5, flow: 0.72, turbulence: 0.28 },
    data: { year: 2026, month: 3, albums: [
      A(R.newAbnormal, { minutes: 760, plays: 140, days: [1, 2, 3, 5, 6, 9, 10, 12, 13, 16, 17, 19, 20, 23, 24, 26, 27, 30, 31], favorites: [fav("The Adults Are Talking", 34), fav("Bad Decisions", 18)] }),
      A(R.am, { minutes: 250, plays: 60, days: [7, 8, 14, 15, 21, 22, 28, 29], favorites: [fav("Do I Wanna Know?", 12)] }),
      A(R.romance, { minutes: 170, plays: 40, days: [22, 24, 25, 27, 29, 30, 31], favorites: [fav("Starburster", 9)] }),
    ] },
  },
  {
    // the classic rock listener: whole albums, start to end, on long
    // evenings. Black and cream turning round one centre.
    key: "d02", seed: 1973, family: "field", size: "m", file: "the-dark-side-of-the-moon-pink-floyd",
    settings: { layout: "radial", reach: 0.25, turbulence: 0.16, flow: 0.9, density: 0.7 },
    data: { year: 2025, month: 11, albums: [
      A(R.darkSide, { minutes: 640, plays: 150, days: [1, 2, 7, 8, 9, 14, 15, 16, 21, 22, 23, 28, 29, 30], favorites: [fav("Time", 22), fav("Money", 14)] }),
      A(R.rumours, { minutes: 430, plays: 110, days: [3, 5, 10, 12, 17, 19, 24, 26], favorites: [fav("Dreams", 18), fav("Go Your Own Way", 11)] }),
    ] },
  },
  {
    // the samba listener in Carnival month: Cartola for the quiet days,
    // Beth Carvalho bursting over the four days of Carnival (14–17 Feb 2026)
    key: "d03", seed: 1976, family: "waves", size: "m", file: "cartola-cartola",
    settings: { span: 1.35, anchor: [0.46, 0.45], density: 0.8, vibration: 0.55, turbulence: 0.4 },
    data: { year: 2026, month: 2, albums: [
      A(R.cartola, { minutes: 620, plays: 170, days: [1, 3, 4, 6, 8, 10, 11, 19, 20, 22, 24, 25, 27, 28], favorites: [fav("O Mundo É um Moinho", 26), fav("As Rosas Não Falam", 21)] }),
      A(R.dePeNoChao, { minutes: 480, plays: 130, days: [13, 14, 15, 16, 17, 21], dayMinutes: { 13: 40, 14: 120, 15: 130, 16: 110, 17: 60, 21: 20 }, favorites: [fav("Vou Festejar", 30)] }),
    ] },
  },
  {
    // the MPB listener: a double album from Minas Gerais heard slowly, a
    // whole month, the music rising like the hills it came from
    key: "d04", seed: 1972, family: "field", size: "m", file: "clube-da-esquina-milton-nascimento-lo-borges",
    settings: { layout: "rise", reach: 0.45, flow: 0.55, turbulence: 0.3 },
    data: { year: 2025, month: 7, albums: [
      A(R.clube, { minutes: 980, plays: 260, days: range(1, 31).filter((d) => d % 4 !== 0), favorites: [fav("Cais", 24), fav("O Trem Azul", 15)] }),
      A(R.acabouChorare, { minutes: 290, plays: 72, days: [4, 8, 12, 16, 20, 24, 28], favorites: [fav("Preta Pretinha", 10)] }),
    ] },
  },
  {
    // the Brazilian groove listener: Jorge Ben's percussion in bursts on
    // Friday and Saturday nights, Tim Maia's Racional on Sunday mornings.
    // A ribbon larger than the sheet, green and gold, turning with the swing.
    key: "d05", seed: 1975, family: "waves", size: "s", file: "africa-brasil-jorge-ben",
    settings: { span: 1.75, anchor: [0.56, 0.5], density: 0.85, vibration: 0.95, turbulence: 0.5, flow: 0.9 },
    data: { year: 2026, month: 1, albums: [
      A(R.africaBrasil, { minutes: 560, plays: 150, days: [2, 3, 9, 10, 16, 17, 23, 24, 30, 31], favorites: [fav("Taj Mahal", 28), fav("Ponta de Lança Africano (Umbabarauma)", 16)] }),
      A(R.racional, { minutes: 300, plays: 45, days: [4, 11, 18, 25] }),
    ] },
  },
  {
    // the contemporary Brazilian listener: CAJU through a whole month,
    // Tim Bernardes on the quiet nights in between
    key: "d06", seed: 2024, family: "field", size: "m", file: "caju-liniker",
    settings: { layout: "drift", reach: 0.6, density: 0.8, flow: 0.65, turbulence: 0.45 },
    data: { year: 2025, month: 10, albums: [
      A(R.caju, { minutes: 820, plays: 190, days: range(1, 31).filter((d) => d % 3 !== 0), favorites: [fav("TUDO", 24), fav("VELUDO MARROM", 17)] }),
      A(R.milCoisas, { minutes: 260, plays: 62, days: range(3, 30, 3), favorites: [fav("BB (Garupa de Moto Amarela)", 9)] }),
    ] },
  },
  {
    // the electronic listener: three records layered like a DJ set, the
    // ribbon larger than the sheet, crowded with vibration
    key: "d07", seed: 2022, family: "waves", size: "l", file: "actual-life-3-fred-again",
    settings: { span: 1.6, anchor: [0.42, 0.47], density: 0.95, vibration: 0.9, turbulence: 0.55 },
    data: { year: 2026, month: 6, albums: [
      A(R.actualLife3, { minutes: 700, plays: 200, days: range(1, 30, 2), favorites: [fav("Danielle (smile on my face)", 24), fav("Kammy (like i do)", 14)] }),
      A(R.inWaves, { minutes: 420, plays: 110, days: [5, 6, 12, 13, 19, 20, 26, 27] }),
      A(R.ram, { minutes: 260, plays: 50, days: [6, 13, 20, 27], favorites: [fav("Get Lucky", 8)] }),
    ] },
  },
  {
    // the contemporary pop listener: BRAT every single day, loud; Billie
    // Eilish late at night. Raw, saturated, no restraint.
    key: "d08", seed: 2408, family: "field", size: "m", file: "brat-charli-xcx",
    settings: { layout: "drift", reach: 0.8, density: 0.95, flow: 0.85, turbulence: 0.7, chroma: 1.15 },
    data: { year: 2026, month: 7, albums: [
      A(R.brat, { minutes: 1100, plays: 330, days: range(1, 31), favorites: [fav("360", 40), fav("Von dutch", 32), fav("Apple", 20)] }),
      A(R.hmhas, { minutes: 240, plays: 48, days: [3, 9, 15, 21, 27], favorites: [fav("BIRDS OF A FEATHER", 12)] }),
    ] },
  },
  {
    // the alternative R&B listener: SOS and Blonde through a slow
    // December: a horizon rising from the foot of the sheet, deep water blues
    key: "d09", seed: 1616, family: "waves", size: "m", file: "sos-sza",
    settings: { span: 2.1, anchor: [0.5, 0.86], density: 0.75, vibration: 0.2, turbulence: 0.12 },
    data: { year: 2025, month: 12, albums: [
      A(R.sos, { minutes: 690, plays: 220, days: range(1, 31).filter((d) => d % 2), favorites: [fav("Kill Bill", 30), fav("Snooze", 22)] }),
      A(R.blonde, { minutes: 410, plays: 120, days: range(2, 31, 2), favorites: [fav("Nikes", 14), fav("Self Control", 12)] }),
    ] },
  },
  {
    // the hip-hop listener: DAMN. in an anniversary burst around 14 April,
    // Tyler for the drives in between; heavy strokes climbing a diagonal
    // and colliding
    key: "d10", seed: 1704, family: "field", size: "s", file: "damn-kendrick-lamar",
    settings: { layout: "diagonal", reach: 0.75, density: 0.95, flow: 0.9, turbulence: 0.55, vibration: 0.75, bleed: 0.12, grain: 0.3, chroma: 1.25 },
    data: { year: 2026, month: 4, albums: [
      A(R.damn, { minutes: 640, plays: 180, days: [12, 13, 14, 15, 16, 18], dayMinutes: { 12: 60, 13: 120, 14: 200, 15: 140, 16: 80, 18: 40 }, favorites: [fav("DNA.", 30), fav("HUMBLE.", 24)] }),
      A(R.cmiygl, { minutes: 330, plays: 95, days: [2, 4, 6, 8, 21, 23, 25, 27, 29], favorites: [fav("WUSYANAME", 14)] }),
    ] },
  },
  {
    // the indie folk and dream pop listener: three soft records over an
    // autumn month, fine grey contours folding slowly, like mist
    key: "d11", seed: 2020, family: "waves", size: "m", file: "folklore-taylor-swift",
    settings: { span: 1.5, anchor: [0.5, 0.45], density: 0.7, vibration: 0.3, turbulence: 0.25, flow: 0.5 },
    data: { year: 2025, month: 9, albums: [
      A(R.folklore, { minutes: 640, plays: 160, days: range(1, 30).filter((d) => d % 5 !== 0), favorites: [fav("cardigan", 22), fav("exile", 16)] }),
      A(R.punisher, { minutes: 300, plays: 80, days: [5, 10, 15, 20, 25, 30], favorites: [fav("Kyoto", 12)] }),
      A(R.onceTwice, { minutes: 280, plays: 40, days: [6, 7, 13, 14, 27, 28] }),
    ] },
  },
  {
    // the Latin and experimental pop listener: MOTOMAMI's hard cuts against
    // the long Caribbean summer of Un Verano Sin Ti, turning in rings
    key: "d12", seed: 2203, family: "field", size: "m", file: "motomami-rosalia",
    settings: { layout: "radial", reach: 0.55, density: 0.85, flow: 0.7, turbulence: 0.6, chroma: 1.1 },
    data: { year: 2026, month: 5, albums: [
      A(R.motomami, { minutes: 520, plays: 190, days: [1, 2, 4, 8, 9, 11, 15, 16, 18, 22, 23, 25, 29, 30], favorites: [fav("SAOKO", 26), fav("CANDY", 14)] }),
      A(R.verano, { minutes: 640, plays: 180, days: range(3, 31, 2), favorites: [fav("Tití Me Preguntó", 20), fav("Me Porto Bonito", 15)] }),
    ] },
  },
]

/** the lead record of a poster: the first one, the most listened */
export const leadOf = (d) => d.data.albums[0]

export const demoRecipe = (d) => ({ seed: d.seed, data: structuredClone(d.data), settings: { family: d.family, ...d.settings } })
