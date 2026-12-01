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
//   - / _ ^ √ followed by a space builds at once with an empty box, and the
//     caret goes AFTER it (1/ → 1 over ⬚; ← steps into the box)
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
  /** other end of a selection, when the key selected something instead of changing the text */
  a?: number
}

const CLOSERS = ')]}⟩⌉⌋'
const TRIGGERS = new Set(['+', '-', '−', '=', '<', '>', '|', ...CLOSERS])
const OPEN = '([{⟨⌈⌊' + SO
const CLOSE = CLOSERS + SC
const STRUCT = new Set(['_', '^', '/', '¦', '▒', '√', '∛', '∜', '¯', ...CLOSERS])
// a space right after these builds at once, with an empty box, the caret after
// it (1/ → 1 over ⬚, x_ → x with ⬚ below, √ → √⬚), like Word
const EAGER = new Set(['/', '_', '^', '√', '∛', '∜'])
// Operators Word sets with space around them itself, so a typed space next to
// one is dropped ("Office math … checks to see if the layout engine would
// automatically insert space where the user has typed space. If so, the user
// space is deleted." – M. Sargent). Not "," (10, 100 is two numbers) or "/".
const SPACED = new Set([
  '+', '-', '−', '=', '<', '>', '≤', '≥', '≠', '≈', '≡', '±', '∓', '∼', '∝',
  '→', '←', '⇒', '⇐', '⇔', '↔', '∈', '∉', '⊂', '⊆', '∪', '∩', '×', '⋅', '·', '∗', '*', '÷',
])
// Word's operator autocorrect; a / before an operator negates it (/= is ≠)
const AUTOCORRECT: Record<string, string> = {
  '<=': '≤', '>=': '≥', '+-': '±', '-+': '∓', '->': '→',
  '/=': '≠', '/<': '≮', '/>': '≯', '/≤': '≰', '/≥': '≱', '/∈': '∉', '/≈': '≉', '/≡': '≢', '/∼': '≁',
}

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
      case 'ph': if (!x.typed) n++; break // √() asks for the empty box: not half-typed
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
      // the letter under the accent is a box, like in Word (delete it and ⬚ is
      // left under the bar); BB: the accent is built (over its letter)
      return (n.base.t === 'group' && n.base.open === SO ? box(n.base.body) : box([n.base])) + n.acc + BB
    case 'sqrt':
      return n.op + box(n.body)
    case 'nary':
      return n.op + (n.sub ? '_' + box(n.sub) : '') + (n.sup ? '^' + box(n.sup) : '') + (n.body ? serialize(n.body) : '')
  }
}

/**
 * Build up what Word would build at the caret. `eager`: also when it leaves an
 * empty box (a/ + space). The caret goes after what was built, not into the
 * box – like Word (tested: 1/ + space, then q gives 1/⬚ followed by q).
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
  return { s: s.slice(0, st) + built + s.slice(p), p: st + built.length }
}

// is s[k] (a quote) the closing one?
function inQuotesBefore(s: string, k: number) {
  return (s.slice(0, k).split('"').length - 1) % 2 === 1
}

const insert = ({ s, p }: Edit, t: string): Edit => ({ s: s.slice(0, p) + t + s.slice(p), p: p + t.length })

const FN_BEFORE = /(^|[^A-Za-z])(ln|log|exp|sin|cos|tan|max|min|lim|det|arg|mod|gcd|argmax|argmin)$/

/** Is s[p-1] a single typed space Word would drop before an operator? (Not the space after ln.) */
function droppableSpace(s: string, p: number) {
  return s[p - 1] === ' ' && p >= 2 && !SPACED.has(s[p - 2]) && !OPEN.includes(s[p - 2]) && s[p - 2] !== ' ' && !FN_BEFORE.test(s.slice(0, p - 1))
}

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
      let at = m.index
      // x \le y: the space before ≤ goes, as before a typed <
      if (SPACED.has(sym) && droppableSpace(s, at)) at--
      s = s.slice(0, at) + sym + s.slice(p)
      p = at + sym.length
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
    if (FN_BEFORE.test(s.slice(0, p))) return insert({ s, p }, ' ')
    const built = buildUp({ s, p })
    if (built) return built // the space is eaten
    // an accent with no letter before it (\bar + two spaces) builds too, with
    // an empty box under it, like Word
    if ((EAGER.has(s[p - 1]) || isCombining(s[p - 1] ?? '')) && !isBuilt(s, p - 1)) {
      const eager = buildUp({ s, p }, true)
      if (eager) return eager
    }
    // Word drops a space where it puts space anyway: after = + − < …
    if (SPACED.has(s[p - 1] ?? '')) return { s, p }
    return insert({ s, p }, ' ')
  }

  // ... and before them ("a + b" ends up as a+b; a space after a sign stays)
  if (SPACED.has(ch) && droppableSpace(s, p)) {
    s = s.slice(0, p - 1) + s.slice(p)
    p--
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
  if (a === SC && isCombining(b)) return false // between an accent's letter box and the accent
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

/** The innermost box the caret is in, as [start, end] of its content – Word shades it lightly. */
export function focusBox(s: string, p: number): [number, number] | null {
  let best: [number, number] | null = null
  for (let o = 0; o < p && o < s.length; o++) {
    if (s[o] !== SO) continue
    const c = matchingClose(s, o)
    if (p <= c && (!best || o + 1 > best[0])) best = [o + 1, c]
  }
  return best
}

function matchingOpen(s: string, k: number): number {
  let depth = 0
  for (let i = k; i >= 0; i--) {
    if (s[i] === SC) depth++
    else if (s[i] === SO && --depth === 0) return i
  }
  return 0
}

/**
 * Up/down, like Word: between numerator and denominator (keeping the
 * place), between the limits of ∑, and in a script object from the base up
 * into the superscript or down into the subscript; ↑ from the subscript and ↓
 * from the superscript go back to the end of the base (tested in Word, also
 * in x_i^2). The innermost object that has somewhere to go wins. Null if none.
 */
export function moveVertical(s: string, p: number, dir: 1 | -1): number | null {
  const spans = objectSpans(s)
    .filter((o) => o.boxes.some(([x, y]) => x <= p && p <= y))
    .sort((u, v) => u.b - u.a - (v.b - v.a))
  for (const o of spans) {
    const kind = (bx: [number, number]) => (bx[0] === o.a ? 'base' : s[bx[0] - 2])
    const here = o.boxes.find(([x, y]) => x <= p && p <= y && !(x === o.a && p === o.a))
    if (!here) continue
    const offset = p - here[0]
    const go = (bx: [number, number] | undefined, keep = true) => (bx ? Math.min(bx[0] + (keep ? offset : 0), bx[1]) : null)
    const k = kind(here)
    const frac = o.boxes.length === 2 && o.boxes[0][0] === o.a + 1 && '/¦'.includes(s[o.boxes[1][0] - 2])
    if (frac) {
      // [numerator, denominator]
      const to = here === o.boxes[0] ? (dir === 1 ? o.boxes[1] : undefined) : dir === -1 ? o.boxes[0] : undefined
      const q = go(to)
      if (q !== null) return q
      continue
    }
    const script = o.boxes[0]?.[0] === o.a || NARY.has(s[o.a])
    if (!script) continue
    const sub = o.boxes.find((bx) => kind(bx) === '_')
    const sup = o.boxes.find((bx) => kind(bx) === '^')
    const base = o.boxes.find((bx) => kind(bx) === 'base')
    let to: [number, number] | undefined
    if (k === 'base') to = dir === -1 ? sup : sub
    // Word: ↑ from the subscript and ↓ from the superscript go back to the
    // end of the base, even when there is a script on the other side
    // (∑ has no base: there ↑/↓ go between the lower and upper limit)
    else if (k === '_' && dir === -1) to = base ?? sup
    else if (k === '^' && dir === 1) to = base ?? sub
    if (to === base && base) return base[1] // back to the end of the base
    const q = go(to, k !== 'base')
    if (q !== null) return q
  }
  return null
}

// ---- math objects: select, then delete (like Word)
//
// Word keeps a built object (fraction, script, root, accent, n-ary, built
// brackets) as one unit with its arguments. Backspace right after an object
// or Delete right before it does not take it apart: the first press selects
// the whole object, the second deletes it. The same happens at the edge of an
// argument (Backspace at the start of a box, Delete at its end), since the key
// would hit the object's own delimiter. A selection that crosses an object's
// delimiter grows to the whole object. An argument you empty is left as ⬚,
// and ⬚ itself cannot be deleted – only the object with it.
// (Word/Murray Sargent: "The math object is also selected if you type Delete
// at the start of the object or Backspace at the end the object. A second
// Delete or Backspace then deletes the object.")

/** A built object in the text: characters a … b-1, and its argument boxes (inside, start … end). */
export interface Span {
  a: number
  b: number
  boxes: [number, number][]
}

const BRACKET_OPEN = '([{⟨⌈⌊'

function bracketOpen(s: string, k: number): number {
  let depth = 0
  for (let i = k; i >= 0; i--) {
    if (CLOSERS.includes(s[i])) depth++
    else if (BRACKET_OPEN.includes(s[i]) && --depth === 0) return i
  }
  return 0
}

/** Every built object in the text, inner ones before the ones around them. */
export function objectSpans(s: string): Span[] {
  const spans: Span[] = []
  const endingAt = (j: number) => {
    let best = -1
    for (const o of spans) if (o.b === j && (best < 0 || o.a < best)) best = o.a
    return best
  }
  // where the base of a script that ends at j starts
  const baseStart = (j: number) => {
    const o = endingAt(j)
    if (o >= 0) return o
    let k = j - 1
    if (k < 0) return j
    if (/[0-9]/.test(s[k])) {
      while (k > 0 && (/[0-9]/.test(s[k - 1]) || (/[.,]/.test(s[k - 1]) && /[0-9]/.test(s[k - 2] ?? '')))) k--
    }
    while (k > 0 && "'′″".includes(s[k])) k-- // f'
    return k
  }
  const scriptBox = (k: number) => {
    // is the box ending at k (an SC) a built sub/superscript?
    if (s[k] !== SC) return false
    const o = matchingOpen(s, k)
    return s[o - 1] === '_' || s[o - 1] === '^'
  }
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if ((c === '/' || c === '¦') && isBuilt(s, i)) {
      const a = matchingOpen(s, i - 1)
      const e = matchingClose(s, i + 1)
      spans.push({ a, b: e + 1, boxes: [[a + 1, i - 1], [i + 2, e]] })
    } else if ((c === '√' || c === '∛' || c === '∜') && s[i + 1] === SO) {
      const e = matchingClose(s, i + 1)
      spans.push({ a: i, b: e + 1, boxes: [[i + 2, e]] })
    } else if ((c === '_' || c === '^') && s[i + 1] === SO && !scriptBox(i - 1)) {
      const nary = NARY.has(s[i - 1])
      const a = nary ? i - 1 : baseStart(i)
      const boxes: [number, number][] = nary ? [] : [[a, i]] // the base counts as an argument
      let e = i
      while ((s[e] === '_' || s[e] === '^') && s[e + 1] === SO) {
        const end = matchingClose(s, e + 1)
        boxes.push([e + 2, end])
        e = end + 1
      }
      spans.push({ a, b: e, boxes })
    } else if (isCombining(c) && s[i + 1] === BB) {
      if (s[i - 1] === SC) {
        const a = matchingOpen(s, i - 1)
        spans.push({ a, b: i + 2, boxes: [[a + 1, i - 1]] })
      } else spans.push({ a: Math.max(0, i - 1), b: i + 2, boxes: [] })
    } else if (CLOSERS.includes(c) && s[i + 1] === BB) {
      const a = bracketOpen(s, i)
      spans.push({ a, b: i + 2, boxes: [[a + 1, i]] })
    }
  }
  return spans
}

/** The outermost object that ends right at p, or null. */
function objectEndingAt(spans: Span[], p: number): Span | null {
  let best: Span | null = null
  for (const o of spans) if (o.b === p && (!best || o.a < best.a)) best = o
  return best
}

/** The outermost object that starts right at p, or null. */
function objectStartingAt(spans: Span[], p: number): Span | null {
  let best: Span | null = null
  for (const o of spans) if (o.a === p && (!best || o.b > best.b)) best = o
  return best
}

/**
 * The object one of whose argument boxes starts (side 0) or ends (side 1) at p
 * – not counting the start or end of the object itself – or null.
 */
function objectOfBoxEdge(spans: Span[], p: number, side: 0 | 1): Span | null {
  let best: Span | null = null
  for (const o of spans) {
    if ((side === 0 ? o.a : o.b) === p) continue
    if (o.boxes.some((bx) => bx[side] === p) && (!best || o.b - o.a < best.b - best.a)) best = o
  }
  return best
}

const selectSpan = (s: string, o: Span): Edit => ({ s, p: o.b, a: o.a })

/**
 * Backspace with nothing selected. Right after a built object, or at the start
 * of one of its boxes, it selects the whole object (the next Backspace deletes
 * it, like any selection). Null = an ordinary delete of the character before.
 */
export function backspace({ s, p }: Edit): Edit | null {
  if (p <= 0) return null
  const spans = objectSpans(s)
  const o = objectEndingAt(spans, p) ?? objectOfBoxEdge(spans, p, 0)
  if (o) return selectSpan(s, o)
  // a box marker that belongs to nothing: just step over it
  if (s[p - 1] === SO || s[p - 1] === SC || s[p - 1] === BB) return { s, p: p - 1 }
  return null
}

/** Delete with nothing selected: the same, forwards. Null = ordinary delete. */
export function deleteForward({ s, p }: Edit): Edit | null {
  if (p >= s.length) return null
  const spans = objectSpans(s)
  const o = objectStartingAt(spans, p) ?? objectOfBoxEdge(spans, p, 1)
  if (o) return selectSpan(s, o)
  if (s[p] === SO || s[p] === SC || s[p] === BB) return { s, p: moveCaret(s, p, 1) }
  return null
}

/**
 * A selection from `anchor` to `caret`, the way Word keeps it: once it takes in
 * a delimiter of an object (crosses from one box into another, or out of it),
 * the whole object is selected. `dir` is the way the caret just moved (1 =
 * right): a caret that lands inside an object goes on to its far edge, so
 * Shift+← at the end of a fraction selects all of it, and Shift+→ back takes
 * all of it off again. Returns the new [anchor, caret].
 */
export function extendSelection(s: string, anchor: number, caret: number, dir: 1 | -1 = caret >= anchor ? 1 : -1): [number, number] {
  if (anchor === caret) return [anchor, caret]
  const spans = objectSpans(s)
  const inBox = (o: Span, x: number, y: number) => o.boxes.some(([b0, b1]) => Math.min(x, y) >= b0 && Math.max(x, y) <= b1)
  for (let changed = true; changed; ) {
    changed = false
    for (const o of spans) {
      if (inBox(o, anchor, caret)) continue // both ends in one argument: an ordinary selection
      if (o.a < caret && caret < o.b) {
        caret = dir > 0 ? o.b : o.a
        changed = true
      }
      if (o.a < anchor && anchor < o.b && !inBox(o, anchor, caret)) {
        anchor = caret > anchor ? o.a : o.b
        changed = true
      }
    }
  }
  return [anchor, caret]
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
