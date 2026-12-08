// Translation without the DOM: used by the page and by the render worker.
// A dictionary maps keys to strings, or to plural forms
// ({ "one": "…", "other": "…" }) chosen with Intl.PluralRules. "{name}" in a
// string is replaced by vars.name; numbers are formatted for the language.

export const LANGS = ["pt-BR", "en", "fr", "es"]
export const DEFAULT_LANG = "pt-BR"

/** the language of the browser, if it is one of ours; otherwise Portuguese */
export function matchLang(candidates = []) {
  for (const c of candidates) {
    const l = String(c).toLowerCase()
    if (l.startsWith("pt")) return "pt-BR"
    if (l.startsWith("en")) return "en"
    if (l.startsWith("fr")) return "fr"
    if (l.startsWith("es")) return "es"
  }
  return DEFAULT_LANG
}

export function makeTr(lang, dict) {
  const plural = new Intl.PluralRules(lang)
  const num = new Intl.NumberFormat(lang)
  const t = (key, vars = {}) => {
    let s = dict[key]
    if (s == null) return key
    if (typeof s === "object") s = s[plural.select(+vars.n || 0)] ?? s.other
    return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? "" : typeof vars[k] === "number" ? num.format(vars[k]) : String(vars[k])))
  }
  const month = (m, style = "long") => {
    const s = new Intl.DateTimeFormat(lang, { month: style, timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, 15)))
    return s.charAt(0).toLocaleUpperCase(lang) + s.slice(1)
  }
  const duration = (minutes) => {
    const h = Math.floor(minutes / 60), m = Math.round(minutes % 60)
    return h ? t("unit.hm", { h, m: String(m).padStart(2, "0") }) : t("unit.m", { m })
  }
  const date = (d, opts = { day: "numeric", month: "short", year: "numeric" }) => new Intl.DateTimeFormat(lang, opts).format(d)
  return { lang, t, month, duration, date, num: (v) => num.format(v) }
}
