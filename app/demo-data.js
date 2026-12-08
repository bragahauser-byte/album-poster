// DEMONSTRATION DATA. The three albums, artists, tracks and numbers below are
// invented to show the editor working; they do not describe real records,
// and their genres and readings are invented too.
// Their palettes stand in for colours that would be extracted from covers the
// person provides (no cover is included in this repository).
export const DEMO_RECIPE = {
  seed: 1107,
  data: {
    year: 2026,
    month: 11,
    albums: [
      {
        id: "demo-1",
        demo: true,
        title: "Salt Hours",
        artist: "Harbour Lights (demo)",
        tracks: 11,
        character: { genre: "dream pop", energy: 0.36, valence: 0.44, length: 262, gesture: "breath", sources: ["demo"] },
        plays: 46,
        minutes: 212,
        days: [2, 3, 5, 9, 10, 14, 16, 21, 22, 23, 28],
        favorites: [{ title: "Low Tide Choir", plays: 14 }, { title: "Glass Buoy", plays: 7 }],
        palette: [
          { hex: "#1F4E79", weight: 0.42 },
          { hex: "#E9B44C", weight: 0.27 },
          { hex: "#9FC5C9", weight: 0.19 },
          { hex: "#0F1E2E", weight: 0.12 },
        ],
      },
      {
        id: "demo-2",
        demo: true,
        title: "Ochre Season",
        artist: "Lia Moreno (demo)",
        tracks: 9,
        character: { genre: "alternative rock", energy: 0.78, valence: 0.34, length: 214, gesture: "comb", sources: ["demo"] },
        plays: 21,
        minutes: 96,
        days: [6, 7, 12, 13, 19, 20],
        favorites: [{ title: "Clay Window", plays: 6 }],
        palette: [
          { hex: "#C8553D", weight: 0.4 },
          { hex: "#F2D0A4", weight: 0.3 },
          { hex: "#588B8B", weight: 0.18 },
          { hex: "#2B2D42", weight: 0.12 },
        ],
      },
      {
        id: "demo-3",
        demo: true,
        title: "Night Ferry Tapes",
        artist: "Tide Tables (demo)",
        tracks: 14,
        character: { genre: "house", energy: 0.72, valence: 0.74, length: 371, gesture: "rings", sources: ["demo"] },
        plays: 12,
        minutes: 58,
        days: [17, 25, 26, 29],
        favorites: [],
        palette: [
          { hex: "#D7A6C8", weight: 0.45 },
          { hex: "#5C4D7D", weight: 0.3 },
          { hex: "#F4EDE4", weight: 0.25 },
        ],
      },
    ],
  },
  settings: {},
}
