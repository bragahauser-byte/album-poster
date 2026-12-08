// Spotify Pie (a third-party site that draws a person's top genres and
// artists as a pie) has no export and no API we may rely on. Its screenshot is
// read with the person's help, never assumed:
//
//   1. the screenshot is shown on this device (it is not uploaded or kept);
//   2. the person copies its text with the system's own text recognition
//      (Live Text on iPhone/iPad/Mac, Text Extractor in Windows PowerToys,
//      Google Lens on Android) and pastes it, or types it;
//   3. parsePieText turns the lines into genres (with a share when a
//      percentage is written) and artists, and the person reviews every row
//      before anything is used.
//
// Everything that comes from here is confidence "manual". Spotify Pie shows
// top genres and artists, not albums, not minutes and not days: those fields
// stay empty. Artists can be used to search their albums.
import { emptyImport } from "../normalized.js"

const PCT = /(\d{1,3}(?:[.,]\d+)?)\s*%/

/**
 * @param {string} text  lines copied from the screenshot
 * @param {{month?:number, year?:number}} period
 */
export function parsePieText(text, period = {}) {
  const imp = emptyImport("spotify-pie", "Spotify Pie (screenshot, reviewed)", { month: period.month ?? null, year: period.year ?? null })
  imp.confidence = "manual"
  let section = "genres"
  for (const raw of String(text).split(/\r?\n/)) {
    // list markers only ("1.", "2)", "•"): "2Pac" or "100 gecs" stay whole
    const line = raw.replace(/^\s*(?:[•·*–—-]|\d{1,2}[.)])\s*/, "").trim()
    if (!line) continue
    if (/^(top\s+)?artists?\b/i.test(line)) { section = "artists"; continue }
    if (/^(top\s+)?genres?\b/i.test(line)) { section = "genres"; continue }
    if (/spotify\s*pie|^made with|^www\.|\.com\b/i.test(line)) continue
    const m = line.match(PCT)
    const name = line.replace(PCT, "").replace(/\s{2,}/g, " ").trim()
    if (!name) continue
    if (section === "genres") imp.genres.push({ name: name.toLowerCase(), share: m ? Math.min(1, parseFloat(m[1].replace(",", ".")) / 100) : null, confidence: "manual" })
    else imp.artists.push({ name, minutes: null, plays: null, confidence: "manual" })
  }
  imp.notes.push("Read from a screenshot with your help: review every line. Spotify Pie has no albums, minutes or days.")
  return imp
}
