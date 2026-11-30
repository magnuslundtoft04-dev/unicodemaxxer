// A small parser for Word's linear equation format (UnicodeMath).
// It covers what you actually type in Word for stats/micro/macro:
//   x_i  x^2  x_i^2  a/b  (a+b)/(c)  \sqrt(x)  \sum_(i=1)^n x_i  x\bar
//   f'(x)  "text"  (n\atop k)
// It is tolerant of half-typed input so it can render a live preview.
// Control words (\alpha …) are resolved before this, in word.ts.

/** Where in the typed text a symbol came from: characters a … b-1. Used for the caret. */
export type Src = { a?: number; b?: number }

// Once Word builds something up, its parts become boxes you can click into
// and type in (numerator, denominator, subscript …). In our text those boxes
// are marked with two invisible characters. A / _ ^ √ followed by a box is
// built up; without one it is still just the character you typed.
export const SO = '\uE000' // box start
export const SC = '\uE001' // box end

export type Node =
  | ({ t: 'mi' | 'mn' | 'mo' | 'fn' | 'text' | 'unk'; v: string } & Src)
  | { t: 'group'; open: string; close: string; body: Node[]; oa?: number; ca?: number }
  | { t: 'frac'; num: Node[]; den: Node[]; atop?: boolean }
  | { t: 'script'; base: Node; sub?: Node[]; sup?: Node[] }
  | ({ t: 'acc'; base: Node; acc: string } & Src)
  | ({ t: 'sqrt'; op: string; body: Node[] } & Src)
  | ({ t: 'nary'; op: string; sub?: Node[]; sup?: Node[]; body?: Node[] } & Src)
  | ({ t: 'ph' } & Src) // empty box
  | ({ t: 'lit'; v: string } & Src) // typed but not built up yet, e.g. the "/" in "1/n" before a space

type Tok = (
  | { k: 'id' | 'num' | 'fn' | 'op' | 'ord' | 'text' | 'unk' | 'open' | 'close' | 'nary' | 'sqrt' | 'acc' | 'prime' | 'lit'; v: string }
  | { k: 'sub' | 'sup' | 'atop' | 'of' | 'sp' }
  | { k: 'frac'; built: boolean }
) & Src

const FUNCTIONS = new Set([
  'ln', 'log', 'exp', 'sin', 'cos', 'tan', 'max', 'min', 'lim', 'det',
  'sup', 'inf', 'arg', 'mod', 'gcd', 'argmax', 'argmin',
])

const OPERATORS = new Set([
  '+', '-', '−', '=', '<', '>', '≤', '≥', '≠', '≈', '≡', '±', '∓', '⋅', '·', '×', '÷',
  ',', ';', ':', '→', '←', '⇒', '⇐', '⇔', '↔', '∈', '∉', '⊂', '⊆', '⊃', '⊇', '∪', '∩',
  '∖', '∼', '∝', '≪', '≫', '*', '∗', '∣', '|', '∀', '∃', '¬', '∧', '∨', '⋯', '…',
])

const OPEN = new Set(['(', '[', '{', '⟨', SO])
const CLOSE = new Set([')', ']', '}', '⟩', SC])
const NARY = new Set(['∑', '∏', '∐', '∫', '∬', '∭', '∮', '⋃', '⋂'])
const ROOTS = new Set(['√', '∛', '∜'])
const PRIMES: Record<string, string> = { "'": '′', '′': '′', '″': '″' }

function isCombining(ch: string) {
  const c = ch.codePointAt(0)!
  return (c >= 0x0300 && c <= 0x036f) || (c >= 0x20d0 && c <= 0x20ff)
}

// Characters that only mean something once Word builds the formula up.
const BUILD_CHARS = new Set(['_', '^', '/', '¦', '▒', ...ROOTS, ...NARY])

/** Is the structure character at s[i] built up (followed by its box)? */
export function isBuilt(s: string, i: number): boolean {
  const ch = s[i]
  if (ch === '/' || ch === '¦') return s[i - 1] === SC && s[i + 1] === SO
  if (ch === '_' || ch === '^' || ROOTS.has(ch)) return s[i + 1] === SO
  if (NARY.has(ch)) return (s[i + 1] === '_' || s[i + 1] === '^') && s[i + 2] === SO
  return false
}

// Positions are plain string indices – everything we handle is one UTF-16 unit.
function tokenize(s: string, literal = false): Tok[] {
  const toks: Tok[] = []
  const add = (t: Tok, from: number, to: number) => {
    t.a = from
    t.b = to
    toks.push(t)
  }
  let i = 0
  while (i < s.length) {
    const ch = s[i]
    const one = (t: Tok) => { add(t, i, i + 1); i++ }
    if (literal && BUILD_CHARS.has(ch) && !isBuilt(s, i)) { one({ k: 'lit', v: ch }); continue }
    if (ch === ' ' || ch === ' ') { one({ k: 'sp' }); continue }
    if (ch === '_') { one({ k: 'sub' }); continue }
    if (ch === '^') { one({ k: 'sup' }); continue }
    if (ch === '/') { one({ k: 'frac', built: isBuilt(s, i) }); continue }
    if (ch === '¦') { one({ k: 'atop' }); continue }
    if (ch === '▒') { one({ k: 'of' }); continue }
    if (OPEN.has(ch)) { one({ k: 'open', v: ch }); continue }
    if (CLOSE.has(ch)) { one({ k: 'close', v: ch }); continue }
    if (NARY.has(ch)) { one({ k: 'nary', v: ch }); continue }
    if (ROOTS.has(ch)) { one({ k: 'sqrt', v: ch }); continue }
    if (isCombining(ch)) { one({ k: 'acc', v: ch }); continue }
    if (PRIMES[ch]) { one({ k: 'prime', v: PRIMES[ch] }); continue }
    if (ch === '"') {
      let j = i + 1
      let text = ''
      while (j < s.length && s[j] !== '"') text += s[j++]
      add({ k: 'text', v: text }, i, Math.min(j + 1, s.length))
      i = j + 1
      continue
    }
    if (ch === '\\') {
      // unknown / half-typed control word, e.g. "\alph"
      let j = i + 1
      let word = '\\'
      while (j < s.length && /[A-Za-z]/.test(s[j])) word += s[j++]
      // while typing, Word shows it as plain text; in a finished equation it's an error
      add(literal ? { k: 'lit', v: word } : { k: 'unk', v: word }, i, j)
      i = j
      continue
    }
    if (/[0-9]/.test(ch)) {
      let j = i
      let num = ''
      while (j < s.length && (/[0-9]/.test(s[j]) || (s[j] === '.' && /[0-9]/.test(s[j + 1] ?? '')))) num += s[j++]
      add({ k: 'num', v: num }, i, j)
      i = j
      continue
    }
    if (/[A-Za-z]/.test(ch)) {
      let j = i
      let run = ''
      while (j < s.length && /[A-Za-z]/.test(s[j])) run += s[j++]
      if (FUNCTIONS.has(run)) {
        add({ k: 'fn', v: run }, i, j)
      } else {
        for (let k = 0; k < run.length; k++) add({ k: 'id', v: run[k] }, i + k, i + k + 1)
      }
      i = j
      continue
    }
    if (OPERATORS.has(ch)) { one({ k: 'op', v: ch }); continue }
    if (/\p{L}/u.test(ch) || '∂∞∇ℓ∅'.includes(ch)) { one({ k: 'id', v: ch }); continue }
    one({ k: 'ord', v: ch })
  }
  return toks
}

// markers that only live during parsing
type Item = Node | { t: '_sep' } | { t: '_frac'; built: boolean } | { t: '_atop' }

class Parser {
  toks: Tok[]
  i = 0
  constructor(toks: Tok[]) { this.toks = toks }

  peek(): Tok | undefined { return this.toks[this.i] }
  next(): Tok | undefined { return this.toks[this.i++] }

  // inBox: parsing the inside of a box, where only the box end stops us
  parseSeq(stopAtClose: boolean, inBox = false): Node[] {
    const items: Item[] = []
    while (this.i < this.toks.length) {
      const tok = this.peek()!
      if (tok.k === 'close') {
        if (tok.v === SC) {
          if (stopAtClose) break
          this.next() // stray box end
          continue
        }
        if (stopAtClose && !inBox) break
        this.next()
        items.push({ t: 'mo', v: tok.v, a: tok.a, b: tok.b })
        continue
      }
      if (tok.k === 'sp') { this.next(); items.push({ t: '_sep' }); continue }
      if (tok.k === 'frac') { this.next(); items.push({ t: '_frac', built: tok.built }); continue }
      if (tok.k === 'atop') { this.next(); items.push({ t: '_atop' }); continue }
      if (tok.k === 'op') { this.next(); items.push({ t: 'mo', v: tok.v, a: tok.a, b: tok.b }); continue }
      if (tok.k === 'lit') { this.next(); items.push({ t: 'lit', v: tok.v, a: tok.a, b: tok.b }); continue }
      if (tok.k === 'of') { this.next(); continue } // stray ▒ – ignore
      items.push(this.parseElement())
    }
    return buildFractions(items)
  }

  parseElement(): Node {
    let base = this.parsePrimary()
    for (;;) {
      const tok = this.peek()
      if (!tok) break
      if (tok.k === 'acc') {
        this.next()
        base = { t: 'acc', base, acc: tok.v, a: tok.a, b: tok.b }
        continue
      }
      if (tok.k === 'prime') {
        this.next()
        base = attachScript(base, 'sup', [{ t: 'mo', v: tok.v, a: tok.a, b: tok.b }])
        continue
      }
      if (tok.k === 'sub' || tok.k === 'sup') {
        const slot = tok.k
        if (base.t === 'script' && base[slot]) break
        this.next()
        base = attachScript(base, slot, this.parseScriptArg())
        continue
      }
      break
    }
    return base
  }

  parsePrimary(): Node {
    const tok = this.peek()
    if (!tok) return { t: 'ph' }
    switch (tok.k) {
      case 'id': this.next(); return { t: 'mi', v: tok.v, a: tok.a, b: tok.b }
      case 'num': this.next(); return { t: 'mn', v: tok.v, a: tok.a, b: tok.b }
      case 'fn': this.next(); return { t: 'fn', v: tok.v, a: tok.a, b: tok.b }
      case 'text': this.next(); return { t: 'text', v: tok.v, a: tok.a, b: tok.b }
      case 'unk': this.next(); return { t: 'unk', v: tok.v, a: tok.a, b: tok.b }
      case 'ord': this.next(); return { t: 'mi', v: tok.v, a: tok.a, b: tok.b }
      case 'open': return this.parseGroup()
      case 'nary': {
        this.next()
        const node: Extract<Node, { t: 'nary' }> = { t: 'nary', op: tok.v, a: tok.a, b: tok.b }
        for (;;) {
          const t = this.peek()
          if (t && (t.k === 'sub' || t.k === 'sup') && !node[t.k]) {
            this.next()
            node[t.k] = this.parseScriptArg()
          } else break
        }
        if (this.peek()?.k === 'of') {
          this.next()
          const t = this.peek()
          node.body = t && startsElement(t) ? [this.parseElement()] : [{ t: 'ph' }]
        }
        return node
      }
      case 'sqrt': {
        this.next()
        const t = this.peek()
        if (t && t.k === 'open') {
          const g = this.parseGroup()
          return { t: 'sqrt', op: tok.v, body: dropParens(g), a: tok.a, b: tok.b }
        }
        if (t && startsElement(t)) return { t: 'sqrt', op: tok.v, body: [this.parseElement()], a: tok.a, b: tok.b }
        return { t: 'sqrt', op: tok.v, body: [{ t: 'ph' }], a: tok.a, b: tok.b }
      }
      default:
        // sub/sup/acc/prime without a base
        return { t: 'ph' }
    }
  }

  parseGroup(): Node {
    const open = this.next() as { k: 'open'; v: string } & Src
    const box = open.v === SO
    const body = this.parseSeq(true, box)
    let close = ''
    let ca: number | undefined
    const t = this.peek()
    // a bracket never closes a box and a box end never closes a bracket
    if (t && t.k === 'close' && (t.v === SC) === box) { this.next(); close = t.v; ca = t.a }
    return { t: 'group', open: open.v, close, body, oa: open.a, ca }
  }

  // What follows _ or ^. Word takes a bracket group (brackets dropped),
  // or a run of letters/digits, or a sign followed by such a run.
  parseScriptArg(): Node[] {
    const t = this.peek()
    if (!t) return [{ t: 'ph' }]
    if (t.k === 'open') return dropParens(this.parseGroup())
    const out: Node[] = []
    if (t.k === 'op') {
      this.next()
      out.push({ t: 'mo', v: t.v, a: t.a, b: t.b })
    }
    for (;;) {
      const n = this.peek()
      if (!n) break
      if (n.k === 'id' || n.k === 'num' || n.k === 'ord' || n.k === 'fn') {
        this.next()
        const at = { a: n.a, b: n.b }
        let atom: Node = n.k === 'num' ? { t: 'mn', v: n.v, ...at } : n.k === 'fn' ? { t: 'fn', v: n.v, ...at } : { t: 'mi', v: n.v, ...at }
        while (this.peek()?.k === 'acc') {
          const acc = this.next() as { v: string } & Src
          atom = { t: 'acc', base: atom, acc: acc.v, a: acc.a, b: acc.b }
        }
        out.push(atom)
        continue
      }
      if (n.k === 'sqrt') { out.push(this.parsePrimary()); continue }
      break
    }
    return out.length ? out : [{ t: 'ph' }]
  }
}

function startsElement(t: Tok) {
  return ['id', 'num', 'fn', 'text', 'unk', 'ord', 'open', 'nary', 'sqrt'].includes(t.k)
}

function attachScript(base: Node, slot: 'sub' | 'sup', arg: Node[]): Node {
  if (base.t === 'script' && !base[slot]) return { ...base, [slot]: arg }
  return { t: 'script', base, [slot]: arg }
}

function dropParens(n: Node): Node[] {
  if (n.t === 'group' && n.open === SO) {
    // an empty box shows as ⬚, and the caret can sit in it
    const at = n.oa === undefined ? {} : { a: n.oa + 1, b: n.oa + 1 }
    return n.body.length ? n.body : [{ t: 'ph', ...at }]
  }
  if (n.t === 'group' && n.open === '(') return n.body.length ? n.body : [{ t: 'ph' }]
  return [n]
}

function isOperand(it: Item | undefined): it is Node {
  return !!it && !it.t.startsWith('_') && it.t !== 'mo' && it.t !== 'nary' && it.t !== 'lit'
}

// Turn "a b / c d" style runs into fractions. The numerator is the run of
// operands right before "/", the denominator the run right after. Operators
// (+, =, …) end a run – exactly like Word builds it up. A space ends the
// denominator (1/n x) but not the numerator (a b/c is ab over c). A finished
// fraction is never swallowed into the next numerator ("1/n x/2").
// A built-up fraction already has its numerator and denominator boxes.
function buildFractions(items: Item[]): Node[] {
  const out: Item[] = []
  let i = 0
  while (i < items.length) {
    const it = items[i]
    if (it.t === '_frac' && it.built) {
      const num = isOperand(out[out.length - 1]) ? [out.pop() as Node] : []
      i++
      const den = isOperand(items[i]) ? [items[i++] as Node] : []
      out.push({ t: 'frac', num: unwrap(num), den: unwrap(den) })
      continue
    }
    if (it.t === '_frac' || it.t === '_atop') {
      while (out[out.length - 1]?.t === '_sep') out.pop()
      const num: Node[] = []
      for (;;) {
        let k = out.length - 1
        while (out[k]?.t === '_sep') k--
        const top = out[k]
        if (!isOperand(top) || (num.length && top.t === 'frac')) break
        out.length = k
        num.unshift(top)
      }
      i++
      while (items[i]?.t === '_sep') i++
      const den: Node[] = []
      while (i < items.length && isOperand(items[i])) den.push(items[i++] as Node)
      out.push({
        t: 'frac',
        num: unwrap(num),
        den: unwrap(den),
        ...(it.t === '_atop' ? { atop: true } : {}),
      })
      continue
    }
    out.push(it)
    i++
  }
  return out.filter((x): x is Node => !x.t.startsWith('_'))
}

function unwrap(run: Node[]): Node[] {
  if (run.length === 0) return [{ t: 'ph' }]
  if (run.length === 1) return dropParens(run[0])
  return run
}

/**
 * Parse text. With `literal`, structure that is not built up yet is shown as
 * typed (1/n stays "1/n"), like Word before the build-up.
 */
export function parseText(src: string, literal = false): Node[] {
  return new Parser(tokenize(src, literal)).parseSeq(false)
}

export function hasPlaceholder(nodes: Node[] | undefined): boolean {
  return !!nodes && nodes.some((n) => {
    switch (n.t) {
      case 'ph': return true
      case 'group': return hasPlaceholder(n.body)
      case 'frac': return hasPlaceholder(n.num) || hasPlaceholder(n.den)
      case 'script': return hasPlaceholder([n.base]) || hasPlaceholder(n.sub) || hasPlaceholder(n.sup)
      case 'acc': return hasPlaceholder([n.base])
      case 'sqrt': return hasPlaceholder(n.body)
      case 'nary': return hasPlaceholder(n.sub) || hasPlaceholder(n.sup) || hasPlaceholder(n.body)
      default: return false
    }
  })
}
