// Typing into a Word equation, keystroke by keystroke.
//
// Word does not build a formula up as you go. It waits for a key that ends
// an expression (formula autobuildup):
//   - space, + − = < > and closing brackets ) ] } ⟩ |
//   - "/" (builds what is before it, so x_i/ shows x_i built)
// Until then 1/n is shown as the characters 1/n.
//
// Once something is built, its parts are boxes (numerator, denominator,
// subscript, root …). You can arrow or click into a box, and what you type
// there stays in it – just like Word. We keep the boxes in the text itself
// with two invisible marker characters (SO … SC, see parse.ts).
//
// Details that match Word:
//   - the space that triggers a build-up is eaten (`MU_x /MU_y` is still
//     MU_x over MU_y)
//   - a closing bracket builds only what is inside it: √(a^2-b^2) shows
//     a², b² but the √ waits for the next space or operator
//   - / _ ^ followed by a space builds at once with an empty box, and the
//     caret goes into the box (1/ → 1 over ⬚)
//   - \alpha turns into α when you type a key that is not a letter. If that
//     key is a space Word eats it and does NOT build up – that takes a
//     second space (`x^\alpha  y`)
//
// Reference: Murray Sargent's autobuildup code (MurrayIII/UnicodeMathML,
// checkAutoBuildUp/checkBrackets), which mirrors Word.

import { CONTROL_WORDS } from './controlWords'
import { BB, isBuilt, isCombining, NARY, parseText, SC, SO, type Node } from './parse'

/** The text with its box markers, and the caret position in it. */
export interface Edit {
  s: string
  p: number
}

const CLOSERS = ')]}⟩⌉⌋'
const TRIGGERS = new Set(['+', '-', '−', '=', '<', '>', '|', ...CLOSERS])
const OPEN = '([{⟨⌈⌊' + SO
const CLOSE = CLOSERS + SC
const STRUCT = new Set(['_', '^', '/', '¦', '▒', '√', '∛', '∜', ...CLOSERS])
const EAGER = new Set(['/', '_', '^'])
const AUTOCORRECT: Record<string, string> = { '<=': '≤', '>=': '≥', '+-': '±', '-+': '∓', '->': '→' }

/** Start of the part Word would build: right after the innermost open bracket or box. */
function regionStart(s: string, p: number): number {
  let depth = 0
  for (let k = p - 1; k >= 0; k--) {
    if (CLOSE.includes(s[k])) depth++
    else if (OPEN.includes(s[k])) {
      if (depth === 0) return k + 1
      depth--
    }
  }
  return 0
}

function needsBuild(r: string): boolean {
  for (let k = 0; k < r.length; k++) {
    if (isCombining(r[k]) && r[k + 1] !== BB) return true // an accent not yet over its letter
    if (!STRUCT.has(r[k]) || isBuilt(r, k)) continue
    if (CLOSERS.includes(r[k]) && r[k + 1] === BB) continue // brackets already built
    return true
  }
  return false
}

function countBoxes(nodes: Node[] | undefined): number {
  let n = 0
  for (const x of nodes ?? []) {
    switch (x.t) {
      case 'ph': n++; break
      case 'group': n += countBoxes(x.body); break
      case 'frac': n += countBoxes(x.num) + countBoxes(x.den); break
      case 'script': n += countBoxes([x.base]) + countBoxes(x.sub) + countBoxes(x.sup); break
      case 'acc': n += countBoxes([x.base]); break
      case 'sqrt': n += countBoxes(x.body); break
      case 'nary': n += countBoxes(x.sub) + countBoxes(x.sup) + countBoxes(x.body); break
    }
  }
  return n
}

// ---- nodes back to text with boxes

const box = (ns: Node[] | undefined) => SO + serialize(ns ?? []) + SC

function serialize(ns: Node[]): string {
  let out = ''
  ns.forEach((n, i) => {
    out += serializeOne(n)
    const next = ns[i + 1]
    // keep "ln x" and "2 3" apart
    if (next && (n.t === 'fn' || n.t === 'unk') && /^[A-Za-z]/.test(serializeOne(next))) out += ' '
    if (next && n.t === 'mn' && next.t === 'mn') out += ' '
  })
  return out
}

function serializeOne(n: Node): string {
  switch (n.t) {
    case 'mi': case 'mn': case 'mo': case 'fn': case 'unk': case 'lit':
      return n.v
    case 'text':
      return `"${n.v}"`
    case 'ph':
      return ''
    case 'sp':
      return ' '
    case 'group':
      return n.open === SO ? box(n.body) : n.open + serialize(n.body) + n.close + (n.close ? BB : '')
    case 'frac':
      return box(n.num) + (n.atop ? '¦' : '/') + box(n.den)
    case 'script': {
      // f' stays f' (a prime is not a superscript box)
      const prime = n.sup?.length && n.sup.every((x) => x.t === 'mo' && '′″'.includes(x.v)) ? n.sup.map((x) => (x as { v: string }).v).join('') : ''
      const sup = prime || (n.sup ? '^' + box(n.sup) : '')
      return serializeOne(n.base) + (n.sub ? '_' + box(n.sub) : '') + sup
    }
    case 'acc':
      return serializeOne(n.base) + n.acc + BB // BB: the accent is built (over its letter)
    case 'sqrt':
      return n.op + box(n.body)
    case 'nary':
      return n.op + (n.sub ? '_' + box(n.sub) : '') + (n.sup ? '^' + box(n.sup) : '') + (n.body ? serialize(n.body) : '')
  }
}

/**
 * Build up what Word would build at the caret. `eager`: also when it leaves an
 * empty box (a/ + space), and then put the caret in that box.
 */
function buildUp({ s, p }: Edit, eager = false): Edit | null {
  const st = regionStart(s, p)
  const region = s.slice(st, p)
  if (!needsBuild(region)) return null
  const nodes = parseText(region)
  // a new empty box means it is half-typed ("√", "a/") – Word waits
  const emptyBefore = region.split(SO + SC).length - 1
  if (!eager && countBoxes(nodes) > emptyBefore) return null
  const built = serialize(nodes)
  let np = st + built.length
  if (eager) {
    const k = built.lastIndexOf(SO + SC)
    if (k >= 0) np = st + k + 1
  }
  return { s: s.slice(0, st) + built + s.slice(p), p: np }
}

// is s[k] (a quote) the closing one?
function inQuotesBefore(s: string, k: number) {
  return (s.slice(0, k).split('"').length - 1) % 2 === 1
}

const insert = ({ s, p }: Edit, t: string): Edit => ({ s: s.slice(0, p) + t + s.slice(p), p: p + t.length })

/** Type one character at the caret, the way Word reacts to it. */
export function typeChar(e: Edit, ch: string): Edit {
  let { s, p } = e
  if (ch === SO || ch === SC || ch === BB) return e
  const inText = (s.slice(0, p).split('"').length - 1) % 2 === 1
  if (inText) return insert(e, ch)

  // a control word ends at the first key that is not a letter
  if (!/[A-Za-z]/.test(ch)) {
    const m = /\\([A-Za-z]+)$/.exec(s.slice(0, p))
    const sym = m ? CONTROL_WORDS[m[1]] : undefined
    if (m && sym !== undefined) {
      s = s.slice(0, m.index) + sym + s.slice(p)
      p = m.index + sym.length
      if (ch === ' ') return { s, p } // Word eats this space
    }
  }

  // Word's ASCII autocorrect: <= → ≤, -> → →, ... → …
  const pair = AUTOCORRECT[(s[p - 1] ?? '') + ch]
  if (pair) return { s: s.slice(0, p - 1) + pair + s.slice(p), p }
  if (ch === '.' && s.slice(p - 2, p) === '..') return { s: s.slice(0, p - 2) + '…' + s.slice(p), p: p - 1 }

  if (ch === ' ') {
    if (s[p - 1] === '"' && inQuotesBefore(s, p - 1)) return insert({ s, p }, ' ') // after "text"
    // after ln, sin, max … the space just separates the name from its argument
    if (/(^|[^A-Za-z])(ln|log|exp|sin|cos|tan|max|min|lim|det|arg|mod|gcd|argmax|argmin)$/.test(s.slice(0, p))) return insert({ s, p }, ' ')
    const built = buildUp({ s, p })
    if (built) return built // the space is eaten
    if (EAGER.has(s[p - 1]) && !isBuilt(s, p - 1)) {
      const eager = buildUp({ s, p }, true)
      if (eager) return eager
    }
    return insert({ s, p }, ' ')
  }

  let cur: Edit = { s, p }
  if (TRIGGERS.has(ch) || (ch === '/' && !CLOSERS.includes(s[p - 1] ?? 'x'))) cur = buildUp(cur) ?? cur
  return insert(cur, ch)
}

/** Type a whole string from scratch. */
export function typeAll(typed: string): string {
  let e: Edit = { s: '', p: 0 }
  for (const ch of typed) e = typeChar(e, ch)
  return e.s
}

/** Remove box markers that lost their partner (after deleting a selection). */
export function tidy(s: string): string {
  const drop = new Set<number>()
  const stack: number[] = []
  for (let k = 0; k < s.length; k++) {
    if (s[k] === SO) stack.push(k)
    else if (s[k] === SC) {
      if (stack.length) stack.pop()
      else drop.add(k)
    }
  }
  for (const k of stack) drop.add(k)
  for (let k = 0; k < s.length; k++) if (s[k] === BB && !CLOSERS.includes(s[k - 1]) && !isCombining(s[k - 1] ?? '')) drop.add(k)
  if (!drop.size) return s
  return Array.from(s).filter((_, k) => !drop.has(k)).join('')
}

/**
 * The text box changed (typing, paste, delete). Work out what was inserted and
 * type it in Word's way; deletions are taken as they are.
 */
export function applyInput(old: Edit, value: string, caret: number): Edit {
  const grow = value.length - old.s.length
  let start = -1
  // usual case: characters inserted right before the caret, nothing removed
  if (grow > 0) {
    const st = caret - grow
    if (st >= 0 && value.slice(0, st) === old.s.slice(0, st) && value.slice(caret) === old.s.slice(st)) start = st
  }
  if (start < 0) {
    let i = 0
    while (i < old.s.length && i < value.length && old.s[i] === value[i]) i++
    let j = 0
    while (j < old.s.length - i && j < value.length - i && old.s[old.s.length - 1 - j] === value[value.length - 1 - j]) j++
    const inserted = value.slice(i, value.length - j)
    if (!inserted) {
      const s = tidy(value)
      return { s, p: Math.min(caret, s.length) }
    }
    let e: Edit = { s: tidy(old.s.slice(0, i) + old.s.slice(old.s.length - j)), p: i }
    for (const ch of inserted) e = typeChar(e, ch)
    return e
  }
  let e: Edit = { s: old.s, p: start }
  for (const ch of value.slice(start, caret)) e = typeChar(e, ch)
  return e
}

// ---- moving around

const OPS_WITH_BOX = new Set(['/', '¦', '_', '^', '√', '∛', '∜'])

/** Caret positions Word has no equivalent for (between a / and its box …) are skipped. */
function isStop(s: string, p: number): boolean {
  if (p <= 0 || p >= s.length) return true
  const a = s[p - 1]
  const b = s[p]
  if (b === SO && OPS_WITH_BOX.has(a)) return false // between "/" and the denominator box
  if (b === BB) return false // between ")" and its built mark
  if (OPS_WITH_BOX.has(b) && s[p + 1] === SO && (a === SC || NARY.has(a))) return false // between two boxes
  return true
}

export function moveCaret(s: string, p: number, dir: 1 | -1): number {
  let q = Math.max(0, Math.min(s.length, p + dir))
  while (!isStop(s, q)) q += dir
  return q
}

/** Snap a caret position (e.g. from the browser) to one Word could have. */
export function snapCaret(s: string, p: number): number {
  return isStop(s, p) ? p : moveCaret(s, p, 1)
}

function matchingClose(s: string, k: number): number {
  let depth = 0
  for (let i = k; i < s.length; i++) {
    if (s[i] === SO) depth++
    else if (s[i] === SC && --depth === 0) return i
  }
  return s.length
}

function matchingOpen(s: string, k: number): number {
  let depth = 0
  for (let i = k; i >= 0; i--) {
    if (s[i] === SC) depth++
    else if (s[i] === SO && --depth === 0) return i
  }
  return 0
}

/** The box the caret is in: index of its SO, or -1. */
function enclosingBox(s: string, p: number): number {
  let depth = 0
  for (let k = p - 1; k >= 0; k--) {
    if (s[k] === SC) depth++
    else if (s[k] === SO) {
      if (depth === 0) return k
      depth--
    }
  }
  return -1
}

/** Up/down between numerator and denominator, or subscript and superscript. Null if neither. */
export function moveVertical(s: string, p: number, dir: 1 | -1): number | null {
  for (let k = enclosingBox(s, p); k >= 0; k = enclosingBox(s, k)) {
    const end = matchingClose(s, k)
    const offset = p - (k + 1)
    // subscript ↔ superscript of the same thing (x_i^2)
    if (dir === -1 && s[k - 1] === '_' && s[end + 1] === '^' && s[end + 2] === SO) {
      return Math.min(end + 3 + Math.max(0, offset), matchingClose(s, end + 2))
    }
    if (dir === 1 && s[k - 1] === '^' && s[k - 2] === SC) {
      const sub = matchingOpen(s, k - 2)
      if (s[sub - 1] === '_') return Math.min(sub + 1 + Math.max(0, offset), k - 2)
    }
    if (dir === 1 && (s[end + 1] === '/' || s[end + 1] === '¦') && s[end + 2] === SO) {
      const den = end + 2
      return Math.min(den + 1 + Math.max(0, offset), matchingClose(s, den))
    }
    if (dir === -1 && (s[k - 1] === '/' || s[k - 1] === '¦') && s[k - 2] === SC) {
      const num = matchingOpen(s, k - 2)
      return Math.min(num + 1 + Math.max(0, offset), k - 2)
    }
    p = k
  }
  return null
}

// What a box holds, written back as plain text.
function linear(inner: string): string {
  if (!inner) return ''
  return /^[\p{L}\p{N}̀-ͯ⃐-⃿]+$/u.test(inner) ? inner : `(${inner})`
}

/** Undo the build-up of the thing whose box starts at k (the SO). */
function unbuild(s: string, k: number): Edit {
  const end = matchingClose(s, k)
  // fraction: the box is a numerator, or a denominator after "/"
  let num = -1
  let den = -1
  if ((s[end + 1] === '/' || s[end + 1] === '¦') && s[end + 2] === SO) {
    num = k
    den = end + 2
  } else if ((s[k - 1] === '/' || s[k - 1] === '¦') && s[k - 2] === SC) {
    num = matchingOpen(s, k - 2)
    den = k
  }
  if (num >= 0) {
    const numEnd = matchingClose(s, num)
    const denEnd = matchingClose(s, den)
    const n = linear(s.slice(num + 1, numEnd))
    const text = n + s[numEnd + 1] + linear(s.slice(den + 1, denEnd))
    return { s: s.slice(0, num) + text + s.slice(denEnd + 1), p: num + n.length + 1 }
  }
  const text = linear(s.slice(k + 1, end))
  return { s: s.slice(0, k) + text + s.slice(end + 1), p: k }
}

/**
 * Backspace. Right after a built-up thing it steps into it; at the start of a
 * box it turns the thing back into the text you typed. Null = normal delete.
 */
export function backspace({ s, p }: Edit): Edit | null {
  if (p <= 0) return null
  const a = s[p - 1]
  if (a === BB) return { s: s.slice(0, p - 2) + s.slice(p), p: p - 2 } // ")" or an accent, with its mark
  if (a === SC) return { s, p: p - 1 }
  if (a === SO) return unbuild(s, p - 1)
  if (s[p] === SO && OPS_WITH_BOX.has(a)) return unbuild(s, p)
  return null
}

/** Delete (forwards): never deletes a box marker, steps over it instead. */
export function deleteForward({ s, p }: Edit): Edit | null {
  if (s[p + 1] === BB) return { s: s.slice(0, p) + s.slice(p + 2), p }
  if (s[p] === SO || s[p] === SC || (OPS_WITH_BOX.has(s[p]) && s[p + 1] === SO)) return { s, p: moveCaret(s, p, 1) }
  return null
}

// ---- results

/** What Word shows right now – unbuilt parts appear as typed. */
export function displayNodes(text: string): Node[] {
  return parseText(text, true)
}

/** The finished equation: as if you pressed space at the end. */
export function finalNodes(text: string): Node[] {
  const done = text.replace(/\\([A-Za-z]+)/g, (m, w: string) => CONTROL_WORDS[w] ?? m)
  return parseText(done)
}

/** Double-click on the symbol typed at a … b-1: its whole word or number, or just it. */
export function wordAt(s: string, a: number, b: number): [number, number] {
  const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}\u0300-\u036f\u20d0-\u20ff]/u.test(c)
  if (!Array.from(s.slice(a, b)).every(isWord)) return [a, b]
  while (isWord(s[a - 1])) a--
  while (isWord(s[b])) b++
  return [a, b]
}

/**
 * Enter: like leaving the equation in Word, everything is built up at once
 * (unfinished control words included).
 */
export function buildAll(text: string): string {
  return serialize(finalNodes(text))
}
