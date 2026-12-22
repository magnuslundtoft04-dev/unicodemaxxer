import { FORMULAS, LEVELS, SUBJECTS, typingScore, type Formula, type Level, type Subject } from '../data/formulas'
import { sourceOf, type Format } from './format'

// Small seeded RNG so everyone in a race gets the same formulas in the same order.
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randomSeed() {
  return Math.floor(Math.random() * 2 ** 31)
}

/** A saved subject or level from an older version (or a messed-up browser) falls back to the default. */
export function validSubject(s: unknown): Subject {
  return SUBJECTS.includes(s as Subject) ? (s as Subject) : 'stats'
}
export function validLevel(l: unknown): Level {
  return LEVELS.includes(l as Level) ? (l as Level) : 1
}

/**
 * A subject named in the address, for links like unicodemaxxer.com/#practice/makro
 * (Danish or English, either form). Null if the address names none.
 */
export function subjectFromHash(hash: string): Subject | null {
  let word = ''
  try {
    word = decodeURIComponent(hash.replace(/^#/, '').split('/')[1] ?? '').toLowerCase()
  } catch { /* a cut-off link */ }
  const names: Record<string, Subject> = {
    stat: 'stats', stats: 'stats', statistik: 'stats', statistics: 'stats',
    mikro: 'micro', micro: 'micro', mikroøkonomi: 'micro', microeconomics: 'micro',
    makro: 'macro', macro: 'macro', makroøkonomi: 'macro', macroeconomics: 'macro',
  }
  return Object.prototype.hasOwnProperty.call(names, word) ? names[word] : null
}

/** A long shuffled run of formulas for one subject + level. */
export function formulaSequence(subject: Subject, level: Level, seed: number, length = 150): Formula[] {
  const pool = FORMULAS.filter((f) => f.subject === subject && f.level === level)
  if (!pool.length) return [] // never loop forever on an empty pool
  const rand = rng(seed)
  const out: Formula[] = []
  while (out.length < length) {
    const deck = [...pool]
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    if (out.length && deck[0] === out[out.length - 1]) deck.push(deck.shift()!)
    out.push(...deck)
  }
  return out
}

// Time options everywhere. Zen (0) is practice only.
export const TIMES = [60, 120]

/** Old saved settings may still say 30s; that option is gone. 0 = no clock. */
export function validTime(d: unknown, zen = true): number {
  return typeof d === 'number' && (TIMES.includes(d) || (zen && d === 0)) ? d : 60
}

// ---- the race ladder ---------------------------------------------------------
// Danish grades from the bottom rung to the top. You start on −3; the first to
// reach 12 wins.
export const GRADES = ['−3', '00', '02', '4', '7', '10', '12']
export const TOP = GRADES.length - 1

/** How much typing a formula is worth on the ladder (LaTeX is more to type than Word). */
export function formulaWeight(f: Formula, format: Format = 'word') {
  return sourceOf(f, format).replace(/\s/g, '').length
}

// How many average formulas it takes to get from −3 to 12. Exam formulas are
// longer, so fewer of them; two minutes is a little easier per minute. HARDER
// asks 20 % more typing than the first version (between it and a 43 % try).
const FORMULAS_TO_TOP: Record<Level, number> = { 1: 4, 2: 3, 3: 2.5 }
const HARDER = 1.2

/**
 * Total weight needed to climb from −3 to 12 in a race with these settings. It
 * is the same amount of typing in both formats, so a LaTeX race takes as long
 * as a Word one – with fewer formulas in it, as each is longer to type.
 */
export function ladderTotal(subject: Subject, level: Level, duration: number) {
  const pool = FORMULAS.filter((f) => f.subject === subject && f.level === level)
  const avg = pool.reduce((a, f) => a + formulaWeight(f), 0) / Math.max(1, pool.length)
  const minutes = duration / 60
  return FORMULAS_TO_TOP[level] * HARDER * avg * (minutes <= 1 ? 1 : minutes * 0.875)
}

// From 10 upwards the climb slows down, and 12 itself is only reached by
// finishing a formula: half a formula can take you close, never over the top.
const SLOW_FROM = TOP - 1 // the 10 rung

// Typing a formula moves you a little with every symbol that is right, but only
// up to this share of its weight; finishing it gives the rest in one go – the
// leap you can see on the ruler.
const PARTIAL_SHARE = 0.55
const RUNG_GAP = 0.05 // how close to the next rung typing alone can take you

/** The weight a half-typed formula is worth: `fraction` is partialMatch (0 … 0.9, 1 = done). */
export function partialWeight(fraction: number, f: Formula, format: Format = 'word') {
  return PARTIAL_SHARE * formulaWeight(f, format) * Math.min(1, fraction / 0.9)
}

/** Ladder position 0 (−3) … TOP (12) for solved weight alone. */
function solvedPosition(solved: number, total: number) {
  if (solved >= total) return TOP
  const raw = Math.max(0, (solved / total) * TOP)
  if (raw <= SLOW_FROM) return raw
  // ease in towards 12 without reaching it
  return SLOW_FROM + 0.92 * (1 - Math.exp(-(raw - SLOW_FROM) * 1.6))
}

/**
 * Ladder position 0 (−3) … TOP (12) for solved weight + the part of the current
 * formula that's right. The part you are typing moves you along, but never over
 * the next rung: that step is only taken by finishing the formula, so a new
 * grade always comes together with the leap and its pop-up – never half-way
 * through typing.
 */
export function climbPosition(solved: number, partial: number, total: number) {
  const base = solvedPosition(solved, total)
  if (partial <= 0 || base >= TOP) return base
  const raw = Math.max(0, ((solved + partial) / total) * TOP)
  const eased = raw <= SLOW_FROM ? raw : SLOW_FROM + 0.92 * (1 - Math.exp(-(raw - SLOW_FROM) * 1.6))
  const gate = Math.min(TOP, Math.floor(base + 1e-6) + 1) - RUNG_GAP // just short of the next rung
  return Math.max(base, Math.min(eased, gate))
}

/** Index into GRADES for a place: the last rung you have reached (standing between 02 and 4 is still 02). */
export function gradeIndex(position: number) {
  if (position >= TOP) return TOP
  return Math.max(0, Math.min(TOP - 1, Math.floor(position + 1e-6)))
}

/** The grade you are on: the last rung you have reached, so it always matches where the figure stands. */
export function gradeAt(position: number) {
  return GRADES[gradeIndex(position)]
}

/**
 * Seconds before the race hint may show: 20 s for short formulas, +0.8 s per
 * character over 15 – enough to type the whole thing slowly. On top of that
 * the hint only comes when you are stuck (see HINT_STUCK): being slow is not
 * being stuck.
 */
export function hintDelay(f: Formula, format: Format = 'word') {
  return 20 + Math.max(0, formulaWeight(f, format) - 15) * 0.8
}

/** Seconds without getting any further in the formula before the hint may show. */
export const HINT_STUCK = 8

export const LEVEL_MULTIPLIER: Record<Level, number> = { 1: 1, 2: 1.5, 3: 2 }

export function formulaPoints(f: Formula, format: Format = 'word') {
  return Math.round((10 + formulaWeight(f, format)) * LEVEL_MULTIPLIER[f.level])
}

// localStorage that never throws (private mode, quota, …)
export const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem('umx:' + key)
      return raw === null ? fallback : (JSON.parse(raw) as T)
    } catch {
      return fallback
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem('umx:' + key, JSON.stringify(value))
    } catch {
      /* ignore */
    }
  },
}

export interface RunResult {
  solved: number
  skipped: number
  points: number
  chars: number
  seconds: number
  /** Word notations (fractions, scripts, roots, sums, accents, \greek …) in the solved formulas; older saved bests have none */
  notations?: number
}

/** The notation count of a formula, as the bank counts its Word tricks. */
export const formulaNotations = (f: Formula) => typingScore(f.src)

/** Notations typed per minute, or null when the run was too short to say anything. */
export function notationsPerMinute(r: RunResult): number | null {
  if (!r.notations || r.seconds < 10) return null
  return r.notations / (r.seconds / 60)
}

export interface Best extends RunResult {
  date: string
}

/** The saved bests – an empty table if what's saved isn't one. */
export function storedBests(): Record<string, Best> {
  const b = store.get<unknown>('bests', {})
  return b && typeof b === 'object' && !Array.isArray(b) ? (b as Record<string, Best>) : {}
}

export function bestKey(subject: Subject, level: Level, duration: number, format: Format = 'word') {
  return `${subject}-${level}-${duration || 'zen'}` + (format === 'latex' ? '-latex' : '')
}

/** Saves the run if it beats the old best. Returns true if it did. */
export function saveBest(key: string, r: RunResult): boolean {
  const bests = storedBests()
  const old = bests[key]
  if (old && old.points >= r.points) return false
  bests[key] = { ...r, date: new Date().toISOString().slice(0, 10) }
  store.set('bests', bests)
  return true
}

export function formatTime(sec: number) {
  const s = Math.max(0, Math.ceil(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
