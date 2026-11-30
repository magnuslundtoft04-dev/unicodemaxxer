// The formula bank lives in plain text files, one per subject:
//
//   src/data/bank/stats.txt   src/data/bank/micro.txt   src/data/bank/macro.txt
//
// One formula per line – `name: formula` – written exactly as you'd type it in
// a Word equation. Lines starting with # are comments. To add a formula, add a
// line and run `npm test`.
//
// Levels are not written by hand: each subject's formulas are sorted by how
// much there is to type (fractions, scripts, roots, sums, accents, greek …)
// and split into three equal parts – basic / mid / maxx. A formula with a
// sum, integral, root or a fraction inside a fraction is never basic.

import statsTxt from './bank/stats.txt?raw'
import microTxt from './bank/micro.txt?raw'
import macroTxt from './bank/macro.txt?raw'
import daTxt from './bank/da.txt?raw'
import { CONTROL_WORDS } from '../umath/controlWords'
import type { Node } from '../umath/parse'
import { finalNodes, typeAll } from '../umath/word'

export type Subject = 'stats' | 'micro' | 'macro'
export type Level = 1 | 2 | 3

export interface Formula {
  src: string
  name: string
  da: string // Danish name, from bank/da.txt
  subject: Subject
  level: Level
}

export const SUBJECTS: Subject[] = ['stats', 'micro', 'macro']
export const LEVELS: Level[] = [1, 2, 3]
// labels for subjects and levels are in src/lib/i18n.ts (English and Danish)

/** Read a bank file. Exported for the tests. */
export function parseBank(text: string): { name: string; src: string; line: number; second: boolean }[] {
  const rows: { name: string; src: string; line: number; second: boolean }[] = []
  let second = false // after a `#! second semester` line
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (line.startsWith('#! second semester')) second = true
    if (!line || line.startsWith('#')) return
    const cut = line.indexOf(': ')
    if (cut < 1) throw new Error(`bank line ${i + 1}: expected "name: formula", got "${line}"`)
    rows.push({ name: line.slice(0, cut).trim(), src: line.slice(cut + 2).trim(), line: i + 1, second })
  })
  return rows
}

// ---- how much Unicode a formula trains ---------------------------------------

function walk(nodes: Node[] | undefined, visit: (n: Node) => void) {
  for (const n of nodes ?? []) {
    visit(n)
    switch (n.t) {
      case 'group': walk(n.body, visit); break
      case 'frac': walk(n.num, visit); walk(n.den, visit); break
      case 'script': walk([n.base], visit); walk(n.sub, visit); walk(n.sup, visit); break
      case 'acc': walk([n.base], visit); break
      case 'sqrt': walk(n.body, visit); break
      case 'nary': walk(n.sub, visit); walk(n.sup, visit); walk(n.body, visit); break
    }
  }
}

function structure(src: string) {
  const s = { frac: 0, script: 0, sqrt: 0, nary: 0, acc: 0 }
  walk(finalNodes(typeAll(src)), (n) => {
    if (n.t === 'frac') s.frac++
    else if (n.t === 'script') s.script++
    else if (n.t === 'sqrt') s.sqrt++
    else if (n.t === 'nary') s.nary++
    else if (n.t === 'acc') s.acc++
  })
  const controlWords = (src.match(/\\[A-Za-z]+/g) ?? []).filter((w) => w.slice(1) in CONTROL_WORDS).length
  return { ...s, controlWords }
}

/**
 * Number of "Word tricks" in a formula: each fraction, script, root, big
 * operator and control word counts 1, an accent counts 2 (it goes after the
 * letter – the classic Word gotcha). The bank only keeps formulas scoring
 * at least 2, so things like Y=C+I+G+NX stay out.
 */
export function typingScore(src: string): number {
  const s = structure(src)
  return s.frac + s.script + s.sqrt + s.nary + 2 * s.acc + s.controlWords
}

/** How hard a formula is to type – used to split it into levels. */
export function difficulty(src: string): number {
  const s = structure(src)
  return 2 * s.frac + s.script + 2 * s.sqrt + 2 * s.nary + 1.5 * s.acc + 0.5 * s.controlWords + src.replace(/\s/g, '').length / 12
}

/** English name → Danish name. Exported for the tests. */
export const DANISH: Record<string, string> = Object.fromEntries(parseBank(daTxt).map((r) => [r.name, r.src]))

/**
 * Too much for "basic", however short: a big operator (∑ ∏ ∫), a root, or a
 * fraction inside a fraction. These start at mid. (Statistics adds two more
 * rules in build(): second-semester formulas and anything with \lambda.)
 */
export function notBasic(src: string): boolean {
  const s = structure(src)
  if (s.nary || s.sqrt) return true
  let nested = false
  walk(finalNodes(typeAll(src)), (n) => {
    if (n.t !== 'frac') return
    walk([...n.num, ...n.den], (m) => {
      if (m.t === 'frac') nested = true
    })
  })
  return nested
}

function build(subject: Subject, text: string): Formula[] {
  const rows = parseBank(text)
  const ranked = rows
    .map((r, i) => ({ ...r, i, d: difficulty(r.src), hard: notBasic(r.src) || r.second || (subject === 'stats' && /\\lambda(?![a-z])/.test(r.src)) }))
    .sort((a, b) => a.d - b.d || a.i - b.i)
  // a third of the subject is basic: the easiest formulas that are allowed to
  // be; the rest, still in order of difficulty, split into mid and maxx
  const nBasic = Math.round(ranked.length / 3)
  const basic = ranked.filter((r) => !r.hard).slice(0, nBasic)
  const rest = ranked.filter((r) => !basic.includes(r))
  const level = (r: (typeof ranked)[number]): Level =>
    basic.includes(r) ? 1 : rest.indexOf(r) < rest.length / 2 ? 2 : 3
  return ranked.map((r) => ({
    src: r.src,
    name: r.name,
    da: DANISH[r.name] ?? r.name,
    subject,
    level: level(r),
  }))
}

export const FORMULAS: Formula[] = [
  ...build('stats', statsTxt),
  ...build('micro', microTxt),
  ...build('macro', macroTxt),
]
