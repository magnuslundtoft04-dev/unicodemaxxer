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
// Put right after a closing bracket once Word has built the brackets up, so a
// later space is not eaten again (Word eats only the first space after ")").
export const BB = '\uE002'

export type Node =
  | ({ t: 'mi' | 'mn' | 'mo' | 'fn' | 'text' | 'unk'; v: string; tight?: boolean } & Src) // tight: no space around it, never stretched (LaTeX's "(" "|" "/")
  | { t: 'group'; open: string; close: string; body: Node[]; oa?: number; ca?: number; tall?: boolean } // tall: \left( … \right) in LaTeX
  | { t: 'frac'; num: Node[]; den: Node[]; atop?: boolean }
  | { t: 'script'; base: Node; sub?: Node[]; sup?: Node[]; over?: boolean } // over: right above / below the base (LaTeX's \lim_, \overset)
  | ({ t: 'acc'; base: Node; acc: string } & Src)
  | ({ t: 'sqrt'; op: string; body: Node[]; deg?: Node[] } & Src) // deg: LaTeX's \sqrt[n]{x}
  | ({ t: 'nary'; op: string; sub?: Node[]; sup?: Node[]; body?: Node[] } & Src)
  | ({ t: 'ph'; typed?: boolean } & Src) // empty box; typed: you typed it as "()" (√(), 1/())
  | ({ t: 'sp'; w?: number } & Src) // a space Word keeps (nothing to build): shown as a thin space (w: another width in em, LaTeX's \quad …)
  | ({ t: 'lit'; v: string } & Src) // typed but not built up yet, e.g. the "/" in "1/n" before a space

type Tok = (
  | { k: 'id' | 'num' | 'fn' | 'op' | 'ord' | 'text' | 'unk' | 'open' | 'close' | 'nary' | 'sqrt' | 'acc' | 'prime' | 'lit' | 'over'; v: string }
  | { k: 'sub' | 'sup' | 'atop' | 'of' | 'sp' }
  | { k: 'frac'; built: boolean }
  | { k: 'uscript'; slot: 'sub' | 'sup'; v: string } // x² or x₁ typed directly
) & Src

export const FUNCTIONS = new Set([
  'ln', 'log', 'exp', 'sin', 'cos', 'tan', 'max', 'min', 'lim', 'det',
  'sup', 'inf', 'arg', 'mod', 'gcd', 'argmax', 'argmin',
])

export const OPERATORS = new Set([
  '+', '-', '−', '=', '<', '>', '≤', '≥', '≠', '≈', '≡', '±', '∓', '⋅', '·', '×', '÷',
  ',', ';', ':', '→', '←', '⇒', '⇐', '⇔', '↔', '∈', '∉', '⊂', '⊆', '⊃', '⊇', '∪', '∩',
  '∖', '∼', '∝', '≪', '≫', '*', '∗', '∣', '|', '∀', '∃', '¬', '∧', '∨', '⋯', '…',
  '⟺', '⟷', '⟸', '⟹', '⟵', '⟶', '↑', '↓', '⇑', '⇓', '↕', '⇕', '↩', '↪', '↼', '↽', '⇀', '⇁',
  '⇋', '⇌', '↗', '↖', '↘', '↙', '≅', '≍', '≐', '≃', '≺', '⪯', '≻', '⪰', '⊢', '⊣', '⊨', '∋',
  '∥', '‖', '│', '⊥', '∘', '∙', '⋆', '⋄', '⊕', '⊖', '⊗', '⊘', '⊙', '⊎', '⊓', '⊔', '⊑', '⊒',
  '≀', '∵', '∴', '∶', '⋈',
])

const OPEN = new Set(['(', '[', '{', '⟨', '⌈', '⌊', SO])
const CLOSE = new Set([')', ']', '}', '⟩', '⌉', '⌋', SC])
export const NARY = new Set(['∑', '∏', '∐', '∫', '∬', '∭', '∮', '⋃', '⋂', '⨀', '⨁', '⨂', '⨆', '⨄', '⋁', '⋀', '∯', '∰', '∲', '∳'])
const ROOTS = new Set(['√', '∛', '∜'])
const PRIMES: Record<string, string> = { "'": '′', '′': '′', '″': '″' }

export function isCombining(ch: string) {
  const c = ch.codePointAt(0)!
  return (c >= 0x0300 && c <= 0x036f) || (c >= 0x20d0 && c <= 0x20ff)
}

// Superscript and subscript characters, as on some keyboards (x², x₁).
const SUPS: Record<string, string> = {
  '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
  '⁺': '+', '⁻': '-', '⁼': '=', '⁽': '(', '⁾': ')', 'ⁿ': 'n', 'ⁱ': 'i',
}
const SUBS: Record<string, string> = {
  '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
  '₊': '+', '₋': '-', '₌': '=', '₍': '(', '₎': ')', 'ₐ': 'a', 'ₑ': 'e', 'ₒ': 'o', 'ₓ': 'x', 'ₕ': 'h',
  'ₖ': 'k', 'ₗ': 'l', 'ₘ': 'm', 'ₙ': 'n', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't',
}

// Characters that only mean something once Word builds the formula up.
const BUILD_CHARS = new Set(['_', '^', '/', '¦', '▒', '¯', ...ROOTS, ...NARY])

/** Is the structure character at s[i] built up (followed by its box)? */
export function isBuilt(s: string, i: number): boolean {
  const ch = s[i]
  if (ch === '/' || ch === '¦') return s[i - 1] === SC && s[i + 1] === SO
  if (ch === '_' || ch === '^' || ch === '¯' || ROOTS.has(ch)) return s[i + 1] === SO
  if (NARY.has(ch)) return (s[i + 1] === '_' || s[i + 1] === '^') && s[i + 2] === SO
  // an accent (x\bar) is built once Word has put it over its letter: marked by BB
  if (isCombining(ch)) return s[i + 1] === BB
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
    if (ch === '¯') { one({ k: 'over', v: ch }); continue } // \overline: a bar over what follows
    // x\bar + one space: the bar is there but not yet over the x (like Word) –
    // the second space (or an operator, a bracket, Enter) puts it over
    if (literal && isCombining(ch) && !isBuilt(s, i)) { one({ k: 'lit', v: ch }); continue }
    if (isCombining(ch)) { one({ k: 'acc', v: ch }); continue }
    if (SUPS[ch] || SUBS[ch]) {
      const table = SUPS[ch] ? SUPS : SUBS
      let j = i
      let v = ''
      while (j < s.length && table[s[j]]) v += table[s[j++]]
      add({ k: 'uscript', slot: table === SUPS ? 'sup' : 'sub', v }, i, j)
      i = j
      continue
    }
    if (PRIMES[ch]) { one({ k: 'prime', v: PRIMES[ch] }); continue }
    if (ch === BB) { i++; continue }
    if (ch === '"') {
      let j = i + 1
      let text = ''
      while (j < s.length && s[j] !== '"') text += s[j++]
      // "t-test" is normal text; while the closing quote is missing, Word
      // shows what you typed, quote included
      if (literal && j >= s.length) add({ k: 'lit', v: '"' + text }, i, j)
      else add({ k: 'text', v: text }, i, Math.min(j + 1, s.length))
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
    // a number; "," or "." between or before digits is part of it, like in Word:
    // 10,100 is one number (10, 100 is two), and K/N,1 has N,1 under the bar
    if (/[0-9]/.test(ch) || ((ch === ',' || ch === '.') && /[0-9]/.test(s[i + 1] ?? ''))) {
      let j = i
      let num = ''
      while (j < s.length && (/[0-9]/.test(s[j]) || ((s[j] === '.' || s[j] === ',') && /[0-9]/.test(s[j + 1] ?? '')))) num += s[j++]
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
type Item = Node | ({ t: '_sep' } & Src) | { t: '_frac'; built: boolean } | { t: '_atop' }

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
      if (tok.k === 'sp') { this.next(); items.push({ t: '_sep', a: tok.a, b: tok.b }); continue }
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
        if (base.t === 'script' && !(base.sup?.every(isPrime) && !base.sub)) {
          // β_0\hat: the accent goes on the base (β̂₀), the same as \beta\hat_0 –
          // not on the subscript. (f′ is a base with a prime: the accent stays over all of it.)
          base = { ...base, base: { t: 'acc', base: accentBase(base.base), acc: tok.v, a: tok.a, b: tok.b } }
        } else base = { t: 'acc', base: accentBase(base), acc: tok.v, a: tok.a, b: tok.b }
        continue
      }
      if (tok.k === 'prime') {
        this.next()
        base = addPrime(base, { t: 'mo', v: tok.v, a: tok.a, b: tok.b })
        continue
      }
      if (tok.k === 'uscript') {
        this.next()
        base = attachScript(base, tok.slot, parseText(tok.v))
        continue
      }
      if (tok.k === 'sub' || tok.k === 'sup') {
        this.next()
        base = attachScript(base, tok.k, this.parseScriptArg(tok.k))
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
            node[t.k] = this.parseScriptArg(t.k)
          } else break
        }
        if (this.peek()?.k === 'of') {
          this.next()
          const t = this.peek()
          node.body = t && startsElement(t) ? [this.parseElement()] : [{ t: 'ph' }]
        }
        return node
      }
      case 'over': {
        // ¯x, ¯(x+y): the same as x̄, (x+y)̄ – a bar over it
        this.next()
        const t = this.peek()
        let base: Node = { t: 'ph' }
        if (t && t.k === 'open') {
          const body = dropParens(this.parseGroup())
          base = body.length === 1 ? body[0] : { t: 'group', open: SO, close: SC, body }
        } else if (t && startsElement(t)) base = this.parseElement()
        return { t: 'acc', base, acc: '̅', a: tok.a, b: tok.b }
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
        // _ or ^ without a base: the empty base box sits where the _ / ^ is typed
        // (so the caret and the shading can find it); acc/prime without a base: nowhere
        return tok.k === 'sub' || tok.k === 'sup' ? { t: 'ph', a: tok.a, b: tok.a } : { t: 'ph' }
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
  // The same script again nests (Y_t_t is Y with subscript t_t, like Word);
  // the other kind goes next to it (x_i^2).
  parseScriptArg(kind: 'sub' | 'sup'): Node[] {
    const arg = this.parseScriptArg1()
    while (this.peek()?.k === kind) {
      this.next()
      const inner = this.parseScriptArg1()
      const last = arg.pop()!
      arg.push({ t: 'script', base: last, [kind]: inner })
    }
    return arg
  }

  parseScriptArg1(): Node[] {
    const t = this.peek()
    if (!t) return [{ t: 'ph' }]
    if (t.k === 'open') return dropParens(this.parseGroup())
    if (t.k === 'prime') {
      // f^' is f′
      this.next()
      return [{ t: 'mo', v: t.v, a: t.a, b: t.b }]
    }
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
        // (an accent after a script letter is not taken here: it goes on the base, see parseElement)
        // Word: a prime right after a script letter belongs to it (Y_t' is Y with subscript t′)
        while (this.peek()?.k === 'prime') {
          const pr = this.next() as { v: string } & Src
          atom = addPrime(atom, { t: 'mo', v: pr.v, a: pr.a, b: pr.b })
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

// A built accent keeps its letter in a box (see word.ts): the box is not a
// node of its own, an empty one is ⬚.
function accentBase(n: Node): Node {
  if (n.t !== 'group' || n.open !== SO) return n
  if (n.body.length === 1) return n.body[0]
  return n.body.length ? n : { t: 'ph', ...(n.oa === undefined ? {} : { a: n.oa + 1, b: n.oa + 1 }) }
}

function startsElement(t: Tok) {
  return ['id', 'num', 'fn', 'text', 'unk', 'ord', 'open', 'nary', 'sqrt'].includes(t.k)
}

// x_i then ^2 → one script with both. A second subscript on something that
// already has one (Y_t built, then _t) goes on the whole thing.
function attachScript(base: Node, slot: 'sub' | 'sup', arg: Node[]): Node {
  if (base.t === 'script' && !base[slot]) return { ...base, [slot]: arg }
  return { t: 'script', base, [slot]: arg }
}

// f'' is one superscript ″, not a prime on a prime
function addPrime(base: Node, prime: Node): Node {
  if (base.t === 'script' && base.sup?.every(isPrime)) return { ...base, sup: [...base.sup, prime] }
  return attachScript(base, 'sup', [prime])
}

function isPrime(n: Node) {
  return n.t === 'mo' && (n.v === '′' || n.v === '″')
}

function dropParens(n: Node): Node[] {
  if (n.t === 'group' && n.open === SO) {
    // an empty box shows as ⬚, and the caret can sit in it
    const at = n.oa === undefined ? {} : { a: n.oa + 1, b: n.oa + 1 }
    return n.body.length ? n.body : [{ t: 'ph', ...at }]
  }
  if (n.t === 'group' && n.open === '(') return n.body.length ? n.body : [{ t: 'ph', typed: true }]
  return [n]
}

function isOperand(it: Item | undefined): it is Node {
  return !!it && !it.t.startsWith('_') && it.t !== 'mo' && it.t !== 'nary' && it.t !== 'lit'
}

// Turn "a b / c d" style runs into fractions. The numerator is the run of
// operands right before "/", the denominator the run right after. Operators
// (+, =, …) and spaces end a run – exactly Word's grammar
// (fraction = operand _? "/" operand): one space right before the "/" is
// allowed, so `a /b` is a/b, but `iℏ ∂ψ/∂t` has only ∂ψ on top.
// A finished fraction is never swallowed into the next numerator ("1/n x/2").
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
      if (out[out.length - 1]?.t === '_sep') out.pop()
      const num: Node[] = []
      while (isOperand(out[out.length - 1])) {
        if (num.length && out[out.length - 1].t === 'frac') break
        num.unshift(out.pop() as Node)
      }
      i++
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
  // spaces that are left stay visible, like in Word
  // (but the space after ln, max … is Word's "function apply", not a gap)
  return out.flatMap((x, k): Node[] => {
    if (x.t === '_sep') return out[k - 1]?.t === 'fn' ? [] : [{ t: 'sp', a: x.a, b: x.b }]
    return x.t.startsWith('_') ? [] : [x as Node]
  })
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
