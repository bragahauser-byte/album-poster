// The page side of translation: picks the language (saved choice, then the
// browser's, then Portuguese), loads locales/<lang>.json, translates every
// element marked data-i18n (text) or data-i18n-attr ("attr:key; attr:key"),
// and draws the language switch. The choice is kept in localStorage.
import { DEFAULT_LANG, LANGS, makeTr, matchLang } from "./i18n-core.js"

const KEY = "album-poster/lang"
const NAMES = { "pt-BR": "Português", en: "English", fr: "Français", es: "Español" }
const SHORT = { "pt-BR": "PT", en: "EN", fr: "FR", es: "ES" }
export let tr = makeTr(DEFAULT_LANG, {})
export let dict = {}
const listeners = new Set()

export function savedLang() {
  // ?lang=fr in the address picks a language for this visit (links, tests)
  const q = new URLSearchParams(location.search).get("lang")
  if (q) { const m = LANGS.find((l) => l.toLowerCase() === q.toLowerCase()) ?? (q.toLowerCase().startsWith("pt") ? "pt-BR" : null); if (m) return m }
  try { const s = localStorage.getItem(KEY); if (LANGS.includes(s)) return s } catch {}
  return matchLang(navigator.languages?.length ? navigator.languages : [navigator.language])
}

export async function setLang(lang, { remember = false } = {}) {
  if (!LANGS.includes(lang)) lang = DEFAULT_LANG
  const res = await fetch(new URL(`../locales/${lang}.json`, import.meta.url))
  dict = await res.json()
  tr = makeTr(lang, dict)
  document.documentElement.lang = lang
  if (remember) try { localStorage.setItem(KEY, lang) } catch {}
  applyDom()
  for (const f of listeners) f(tr)
  return tr
}
export const onLang = (f) => listeners.add(f)
export const t = (k, v) => tr.t(k, v)

export function applyDom(root = document) {
  for (const el of root.querySelectorAll("[data-i18n]")) el.textContent = tr.t(el.dataset.i18n)
  for (const el of root.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of el.dataset.i18nAttr.split(";")) {
      const [attr, key] = pair.split(":").map((s) => s.trim())
      if (attr && key) el.setAttribute(attr, tr.t(key))
    }
  }
  if (document.title && dict["meta.title"] && root === document) document.title = tr.t(document.body.dataset.titleKey ?? "meta.title")
}

/** four buttons, the current one pressed; a real group with a label */
export function langSwitch(container) {
  const wrap = document.createElement("div")
  wrap.className = "lang-switch"
  wrap.setAttribute("role", "group")
  wrap.setAttribute("data-i18n-attr", "aria-label: lang.label")
  for (const l of LANGS) {
    const b = document.createElement("button")
    b.type = "button"
    b.textContent = SHORT[l]
    b.lang = l
    b.title = NAMES[l]
    b.setAttribute("aria-label", NAMES[l])
    b.addEventListener("click", () => setLang(l, { remember: true }))
    wrap.append(b)
  }
  const mark = () => { for (const b of wrap.children) b.setAttribute("aria-pressed", String(b.lang === tr.lang)) }
  onLang(mark)
  mark()
  container.append(wrap)
  return wrap
}
