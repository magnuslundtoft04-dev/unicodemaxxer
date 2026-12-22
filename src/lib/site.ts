// The site's addresses, in both languages. Danish at the root, English under
// /en/. Six of them open the app itself (the rest are static pages made by
// src/seo/pages.ts); which page, language and format they open is decided here.

import { FORMULAS, type Formula, type Subject } from '../data/formulas'
import type { Format } from './format'
import { STRINGS, type Lang } from './i18n'

export const SITE = 'https://unicodemaxxer.com/'

export type AppPage = 'home' | 'howto' | 'latex' | 'convert'

export const APP_PATHS: Record<Lang, Record<AppPage, string>> = {
  da: { home: '', howto: 'saadan-skriver-du/', latex: 'latex/', convert: 'latex-til-word/' },
  en: { home: 'en/', howto: 'en/how-to-type/', latex: 'en/latex/', convert: 'en/latex-to-word/' },
}

export const SUBJECT_PATHS: Record<Lang, Record<Subject, string>> = {
  da: { stats: 'statistik/', micro: 'mikrooekonomi/', macro: 'makrooekonomi/' },
  en: { stats: 'en/statistics/', micro: 'en/microeconomics/', macro: 'en/macroeconomics/' },
}

export const SYMBOL_PATHS: Record<Lang, string> = { da: 'tegn/', en: 'en/symbols/' }
const FORMULA_PATHS: Record<Lang, string> = { da: 'formler/', en: 'en/formulas/' }

/** Where in the site an address is. `root` is the way to the site's front page ("/", or "/unicodemaxxer/" on github.io). */
export function whereAmI(pathname: string): { lang: Lang; page: AppPage; root: string } {
  for (const lang of ['en', 'da'] as Lang[]) {
    // the longest first: "en/latex/" also ends in "latex/"
    for (const page of ['howto', 'latex', 'convert', 'home'] as AppPage[]) {
      const p = '/' + APP_PATHS[lang][page].replace(/\/$/, '')
      const at = pathname.replace(/\/(index\.html)?$/, '')
      if (p !== '/' && at.endsWith(p)) return { lang, page, root: at.slice(0, -p.length) + '/' }
    }
  }
  return { lang: 'da', page: 'home', root: pathname.replace(/[^/]*$/, '') }
}

/** "Stikprøvens varians" → "stikproevens-varians" */
export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const nameIn = (f: Formula, lang: Lang) => (lang === 'da' ? f.da : f.name)

/** A formula's name on its own page: with the subject when more formulas share the name (middelværdi in stats and micro …). */
export function pageName(f: Formula, lang: Lang): string {
  const name = nameIn(f, lang)
  return FORMULAS.some((g) => g !== f && nameIn(g, lang) === name) ? `${name} (${STRINGS[lang].subjectLong[f.subject]})` : name
}

/** The address of every formula page, unique. */
export function formulaPaths(lang: Lang): Map<Formula, string> {
  return (made[lang] ??= makePaths(lang))
}
const made: Partial<Record<Lang, Map<Formula, string>>> = {}

function makePaths(lang: Lang): Map<Formula, string> {
  const used = new Set<string>()
  const out = new Map<Formula, string>()
  for (const f of FORMULAS) {
    const base = slug(pageName(f, lang)) || (lang === 'da' ? 'formel' : 'formula')
    let s = base
    for (let k = 2; used.has(s); k++) s = `${base}-${k}`
    used.add(s)
    out.set(f, `${FORMULA_PATHS[lang]}${s}/`)
  }
  return out
}

/** The last part of a formula's address, which also names it in #practice/<name>. */
export const lastPart = (path: string) => path.replace(/\/$/, '').split('/').pop()!

/**
 * A practice link's settings: #practice/makro, #practice/stikproevens-varians,
 * #practice/statistik/latex … A formula's name puts that formula first.
 */
export function practiceLink(hash: string): { formula: Formula | null; format: Format | null } {
  if (!/^#practice\/./.test(hash)) return { formula: null, format: null }
  const parts = decode(hash).toLowerCase().split('/').slice(1)
  const format = parts.includes('latex') ? 'latex' : parts.includes('unicode') || parts.includes('word') ? 'word' : null
  let formula: Formula | null = null
  if (parts[0]) {
    for (const lang of ['da', 'en'] as Lang[]) {
      for (const [f, path] of formulaPaths(lang)) if (lastPart(path) === parts[0]) formula ??= f
    }
  }
  return { formula, format }
}

/** A half percent-code in a link (cut off by a chat app) must not crash the page. */
function decode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}
