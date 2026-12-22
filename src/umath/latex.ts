// LaTeX math: text → the same tree the Word side uses, so the site can show
// and compare both. The reference is LaTeX itself (with amsmath): what
// pdflatex accepts counts here, what it refuses doesn't. `latex.test.ts`
// checks every answer against KaTeX, and the accept/refuse list in there was
// made by running each line through pdflatex.
//
// Unlike Word nothing "builds up" while you type: LaTeX is source text. So
// there are no boxes and no positions here – just parse, show, compare.
//
//   \bar{x}=\frac{1}{n}\sum_{i=1}^n x_i
//
// What makes it LaTeX and not Word:
//   - a script or an argument is ONE token, or a {group}: x_ij is x_i j,
//     x^10 is x^1 0, \frac12 is a half
//   - spaces mean nothing; % starts a comment; $ # & % { } _ need a backslash
//   - commands go BEFORE their argument: \bar{x}, \hat{\beta}_1
//   - x^2^3 and x^2' are errors ("Double superscript")
//   - ( ) stay small around a fraction, \left( \right) grow

import { FUNCTIONS, OPERATORS, SO, SC, type Node } from './parse'
import { isTall } from './render'

/** What is wrong with the source – like LaTeX's own error messages. */
export type TexProblem =
  | { kind: 'unknown'; what: string } // ! Undefined control sequence
  | { kind: 'doubleSup' | 'doubleSub' } // ! Double superscript
  | { kind: 'extraBrace' } // ! Extra }, or forgotten $
  | { kind: 'missingArg'; what: string } // ! Missing { inserted
  | { kind: 'left' } // \left without \right, or the other way round
  | { kind: 'misplaced'; what: string } // ! Misplaced alignment tab character &, ! Ambiguous; you need another { and }

export interface Tex {
  nodes: Node[]
  problems: TexProblem[]
  /** the source stops in the middle of something: a { not closed yet, \frac without its arguments */
  open: boolean
  /** a % started a comment: what follows is not part of the formula */
  comment: boolean
}

// ---- commands ---------------------------------------------------------------

const table = (s: string) => Object.fromEntries(s.trim().split(/\s+/).map((x) => x.split('=') as [string, string]))

/** Commands that are one symbol. Only what LaTeX with amsmath + amssymb really defines. */
export const TEX_SYMBOLS: Record<string, string> = {
  ...table(`
    alpha=α beta=β gamma=γ delta=δ epsilon=ϵ varepsilon=ε zeta=ζ eta=η theta=θ vartheta=ϑ iota=ι kappa=κ
    lambda=λ mu=μ nu=ν xi=ξ pi=π varpi=ϖ rho=ρ varrho=ϱ sigma=σ varsigma=ς tau=τ upsilon=υ phi=ϕ varphi=φ
    chi=χ psi=ψ omega=ω Gamma=Γ Delta=Δ Theta=Θ Lambda=Λ Xi=Ξ Pi=Π Sigma=Σ Upsilon=Υ Phi=Φ Psi=Ψ Omega=Ω
    pm=± mp=∓ times=× div=÷ cdot=⋅ ast=∗ star=⋆ circ=∘ bullet=∙ oplus=⊕ ominus=⊖ otimes=⊗ oslash=⊘ odot=⊙
    uplus=⊎ sqcap=⊓ sqcup=⊔ wr=≀ diamond=⋄ amalg=∐ setminus=∖ smallsetminus=∖
    le=≤ leq=≤ leqslant=≤ ge=≥ geq=≥ geqslant=≥ ne=≠ neq=≠ approx=≈ equiv=≡ sim=∼ simeq=≃ cong=≅ propto=∝
    varpropto=∝ asymp=≍ doteq=≐ ll=≪ gg=≫ prec=≺ succ=≻ preceq=⪯ succeq=⪰ nless=≮ ngtr=≯ nleq=≰ ngeq=≱
    in=∈ notin=∉ ni=∋ owns=∋ subset=⊂ subseteq=⊆ supset=⊃ supseteq=⊇ sqsubseteq=⊑ sqsupseteq=⊒
    cup=∪ cap=∩ emptyset=∅ varnothing=∅ complement=∁
    forall=∀ exists=∃ nexists=∄ neg=¬ lnot=¬ wedge=∧ land=∧ vee=∨ lor=∨ top=⊤ bot=⊥ perp=⊥ vdash=⊢ dashv=⊣ models=⊨
    to=→ rightarrow=→ gets=← leftarrow=← leftrightarrow=↔ Rightarrow=⇒ Leftarrow=⇐ Leftrightarrow=⇔
    implies=⟹ impliedby=⟸ iff=⟺ longrightarrow=⟶ longleftarrow=⟵ longleftrightarrow=⟷
    Longrightarrow=⟹ Longleftarrow=⟸ Longleftrightarrow=⟺ mapsto=↦ uparrow=↑ downarrow=↓ updownarrow=↕
    Uparrow=⇑ Downarrow=⇓ Updownarrow=⇕ nearrow=↗ searrow=↘ swarrow=↙ nwarrow=↖ hookrightarrow=↪ hookleftarrow=↩
    rightharpoonup=⇀ rightharpoondown=⇁ leftharpoonup=↼ leftharpoondown=↽ rightleftharpoons=⇌ leftrightharpoons=⇋
    mid=∣ parallel=∥ cdots=⋯ dotsb=⋯ dotsm=⋯ dotsi=⋯ ldots=… dotsc=… dotso=… vdots=⋮ ddots=⋱ colon=:
    therefore=∴ because=∵ bowtie=⋈ infty=∞ partial=∂ nabla=∇ ell=ℓ hbar=ℏ hslash=ℏ imath=ı jmath=ȷ wp=℘ Re=ℜ Im=ℑ aleph=ℵ beth=ℶ
    approxeq=≊ triangleq=≜ geqq=≧ leqq=≦ hdots=… pounds=£ S=§ P=¶
    angle=∠ prime=′ backslash=\\ clubsuit=♣ diamondsuit=♢ heartsuit=♡ spadesuit=♠ surd=√
  `),
}

/** Brackets by name: fences, so no space around them. */
const TEX_FENCES: Record<string, string> = table(`
  lbrace={ rbrace=} lbrack=[ rbrack=] langle=⟨ rangle=⟩ lceil=⌈ rceil=⌉ lfloor=⌊ rfloor=⌋
  vert=| lvert=| rvert=| Vert=‖ lVert=‖ rVert=‖
`)
const ESCAPED: Record<string, string> = { '{': '{', '}': '}', '|': '‖' }

const TEX_BIG: Record<string, string> = table(`
  sum=∑ prod=∏ coprod=∐ int=∫ iint=∬ iiint=∭ oint=∮ bigcup=⋃ bigcap=⋂ bigvee=⋁ bigwedge=⋀
  bigoplus=⨁ bigotimes=⨂ bigodot=⨀ biguplus=⨄ bigsqcup=⨆ smallint=∫
`)

const LIMITS = new Set('det gcd inf lim liminf limsup max min Pr sup argmax argmin'.split(' '))
const TEX_FUNCTIONS = new Set(
  'arccos arcsin arctan arg cos cosh cot coth csc deg det dim exp gcd hom inf ker lg lim liminf limsup ln log max min Pr sec sin sinh sup tan tanh'.split(' '),
)

export const TEX_ACCENTS: Record<string, string> = {
  bar: '̅', overline: '̅', hat: '̂', widehat: '̂', tilde: '̃', widetilde: '̃', dot: '̇', ddot: '̈',
  vec: '⃗', overrightarrow: '⃗', acute: '́', grave: '̀', check: '̌', widecheck: '̌', breve: '̆',
}
const PLAIN_ACCENT = /^(bar|hat|tilde|dot|ddot|vec|acute|grave|check|breve|widehat|widetilde)$/

const SPACES: Record<string, number> = {
  ',': 0.1667, thinspace: 0.1667, ':': 0.2222, '>': 0.2222, medspace: 0.2222, ';': 0.2778, thickspace: 0.2778,
  '!': -0.1667, negthinspace: -0.1667, ' ': 0.25, space: 0.25, nobreakspace: 0.25, enspace: 0.5, quad: 1, qquad: 2,
}

const FRACS = new Set(['frac', 'dfrac', 'tfrac', 'cfrac'])
const BINOMS = new Set(['binom', 'dbinom', 'tbinom'])
/** \text{…}: words, spaces included. */
const TEXTS = new Set(['text', 'textrm', 'textnormal', 'textit', 'textup', 'textsf', 'mbox', 'hbox'])
/** \mathrm{…}: math set in another letter shape; still the same letters. */
const FONTS = new Set(['mathrm', 'mathit', 'mathnormal', 'mathsf', 'mathtt', 'operatorname'])
/** Bold, blackboard …: another symbol, not just another look. */
const ALPHABETS: Record<string, [number, number]> = {
  mathbf: [0x1d400, 0x1d41a], boldsymbol: [0x1d468, 0x1d482], bm: [0x1d468, 0x1d482], mathbb: [0x1d538, 0x1d552], mathcal: [0x1d49c, 0x1d4b6], mathscr: [0x1d49c, 0x1d4b6], mathfrak: [0x1d504, 0x1d51e],
}
const HOLES: Record<string, string> = {
  '𝔺': 'ℂ', '𝔿': 'ℍ', '𝕅': 'ℕ', '𝕇': 'ℙ', '𝕈': 'ℚ', '𝕉': 'ℝ', '𝕑': 'ℤ', '𝒝': 'ℬ', '𝒠': 'ℰ', '𝒡': 'ℱ', '𝒣': 'ℋ', '𝒤': 'ℐ', '𝒧': 'ℒ', '𝒨': 'ℳ', '𝒭': 'ℛ',
  '𝔆': 'ℭ', '𝔋': 'ℌ', '𝔌': 'ℑ', '𝔕': 'ℜ', '𝔝': 'ℨ',
}
const IGNORED = new Set(['\\', 'displaystyle', 'textstyle', 'scriptstyle', 'scriptscriptstyle', 'relax', 'allowbreak', 'nonumber', 'notag', '/'])
const BIG_DELIMS = /^(big|Big|bigg|Bigg)[lrm]?$/
const NEGATED: Record<string, string> = { '=': '≠', '<': '≮', '>': '≯', '≤': '≰', '≥': '≱', '∈': '∉', '≈': '≉', '≡': '≢', '∼': '≁', '⊂': '⊄', '⊆': '⊈', '∃': '∄' }

/** Does LaTeX (as far as this site goes) know the command? */
export function knownCommand(name: string): boolean {
  const has = (o: object) => Object.prototype.hasOwnProperty.call(o, name)
  return (
    has(TEX_SYMBOLS) || has(TEX_FENCES) || has(TEX_BIG) || TEX_FUNCTIONS.has(name) || has(TEX_ACCENTS) || has(SPACES) || FRACS.has(name) || BINOMS.has(name) ||
    TEXTS.has(name) || FONTS.has(name) || has(ALPHABETS) || IGNORED.has(name) || BIG_DELIMS.test(name) ||
    ['sqrt', 'left', 'right', 'middle', 'dots', 'not', 'limits', 'nolimits', 'over', 'atop', 'choose', 'underline', 'textbf', 'overset', 'underset', 'stackrel', '$', '%', '#', '&', '_', '{', '}', '|'].includes(name)
  )
}

// ---- parser -------------------------------------------------------------------

type Tok = { k: 'cs' | 'ch'; v: string; end: number } // end: position right after it

const EMPTY: Node = { t: 'sp', w: 0 } // {} – there, but nothing to see
const HOLE: Node = { t: 'ph' } // still to be typed

const mo = (v: string): Node => ({ t: 'mo', v })
const tight = (v: string): Node => ({ t: 'mo', v, tight: true })

class TexParser {
  s: string
  i = 0
  problems: TexProblem[] = []
  open = false
  comment = false
  infix = false // the {group} just read was split by \over, \atop or \choose
  constructor(source: string) { this.s = source }

  problem(p: TexProblem) { this.problems.push(p) }

  /** The next token, spaces and comments skipped; not consumed. */
  peek(): Tok | null {
    for (;;) {
      while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++
      if (this.s[this.i] !== '%') break
      this.comment = true
      const nl = this.s.indexOf('\n', this.i)
      this.i = nl < 0 ? this.s.length : nl + 1
    }
    const c = this.s[this.i]
    if (c === undefined) return null
    if (c !== '\\') {
      const ch = String.fromCodePoint(this.s.codePointAt(this.i)!)
      return { k: 'ch', v: ch, end: this.i + ch.length }
    }
    const m = /^[A-Za-z]+/.exec(this.s.slice(this.i + 1))
    if (m) return { k: 'cs', v: m[0], end: this.i + 1 + m[0].length }
    return { k: 'cs', v: this.s[this.i + 1] ?? '', end: Math.min(this.s.length, this.i + 2) }
  }

  eat(t: Tok) { this.i = t.end }
  isCh(t: Tok | null, v: string) { return !!t && t.k === 'ch' && t.v === v }
  isCs(t: Tok | null, v: string) { return !!t && t.k === 'cs' && t.v === v }

  /** Everything up to a } , \right or the end (whichever comes first; not consumed). ']' too inside \sqrt[…]. */
  list(inOption = false, top = false): Node[] {
    let out: Node[] = []
    let infix: { op: string; left: Node[] } | null = null
    for (;;) {
      const t = this.peek()
      if (!t) break
      if (this.isCh(t, '}')) {
        if (!top) break
        this.eat(t)
        this.problem({ kind: 'extraBrace' })
        continue
      }
      if (this.isCs(t, 'right')) {
        if (!top) break
        this.eat(t)
        this.delimiter()
        this.problem({ kind: 'left' })
        continue
      }
      if (inOption && this.isCh(t, ']')) break
      if (t.k === 'cs' && (t.v === 'over' || t.v === 'atop' || t.v === 'choose')) {
        // {n \choose k}: splits the whole group
        this.eat(t)
        if (infix) this.problem({ kind: 'misplaced', what: '\\' + t.v })
        else {
          infix = { op: t.v, left: out }
          out = []
        }
        continue
      }
      this.item(out)
    }
    this.infix = !!infix
    if (!infix) return out
    if (!out.length && !this.peek()) { this.open = true; out = [HOLE] }
    const frac: Node = { t: 'frac', num: infix.left, den: out, ...(infix.op === 'over' ? {} : { atop: true }) }
    return infix.op === 'choose' ? [{ t: 'group', open: '(', close: ')', body: [frac] }] : [frac]
  }

  /** One item of a formula, with its scripts, onto `out`. */
  item(out: Node[]) {
    const t = this.peek()!
    if (t.k === 'ch') {
      if (t.v === '^' || t.v === '_' || t.v === "'") return void out.push(this.scripts(EMPTY)) // LaTeX allows a script on nothing
      if (t.v === '~') { this.eat(t); return void out.push({ t: 'sp', w: 0.25 }) }
      if (t.v === '&' || t.v === '#' || t.v === '$') { this.eat(t); return this.problem({ kind: 'misplaced', what: t.v }) }
      if (t.v === '{') {
        const body = this.group()
        // {,} or {=}: an ordinary symbol, without the space around it
        const only = body.length === 1 ? body[0] : null
        const node: Node = !body.length ? EMPTY : only?.t === 'mo' ? { ...only, tight: true } : { t: 'group', open: SO, close: SC, body }
        return void out.push(this.scripts(node))
      }
      this.eat(t)
      return void out.push(this.scripts(this.char(t.v)))
    }
    const name = t.v
    if (Object.prototype.hasOwnProperty.call(SPACES, name)) { this.eat(t); return void out.push({ t: 'sp', w: SPACES[name] }) }
    if (IGNORED.has(name)) return this.eat(t)
    if (name === 'limits' || name === 'nolimits') { this.eat(t); return this.problem({ kind: 'misplaced', what: '\\' + name }) }
    if (name === 'dots') {
      // amsmath: \dots sits in the middle before + − = …, on the line otherwise
      this.eat(t)
      const next = this.peek()
      const sym = next?.k === 'ch' ? next.v : next ? (TEX_SYMBOLS[next.v] ?? '') : ''
      return void out.push(this.scripts(mo(OPERATORS.has(sym) && !',;…⋯|∣'.includes(sym) ? '⋯' : '…')))
    }
    const node = this.command(t)
    if (node) out.push(this.scripts(node))
  }

  char(c: string): Node {
    if (/[0-9]/.test(c)) return { t: 'mn', v: c }
    if ('()[]|/'.includes(c)) return tight(c)
    if (OPERATORS.has(c)) return mo(c)
    return { t: 'mi', v: c }
  }

  /** A \command and what belongs to it. Null: nothing to show for it. */
  command(t: Tok): Node | null {
    const name = t.v
    this.eat(t)
    const has = (o: object) => Object.prototype.hasOwnProperty.call(o, name)
    if (!name) { this.open = true; return { t: 'lit', v: '\\' } }
    if ('$%#&_'.includes(name)) return { t: 'mi', v: name }
    if (has(ESCAPED)) return tight(ESCAPED[name])
    if (has(TEX_FENCES)) return tight(TEX_FENCES[name])
    if (has(TEX_SYMBOLS)) {
      const v = TEX_SYMBOLS[name]
      if (v === '∣') return mo(v)
      return OPERATORS.has(v) || /[≮≯≰≱↦∄≊≜≧≦]/.test(v) ? mo(v) : v === '′' ? { t: 'mo', v, tight: true } : { t: 'mi', v }
    }
    if (has(TEX_BIG)) return { t: 'nary', op: TEX_BIG[name] }
    if (TEX_FUNCTIONS.has(name)) return { t: 'fn', v: name }
    if (FRACS.has(name) || BINOMS.has(name)) {
      this.infix = false
      const num = this.argument(name)
      const split = this.infix
      this.infix = false
      const den = this.argument(name)
      if (split || this.infix) this.problem({ kind: 'misplaced', what: '\\over' }) // ! Ambiguous
      if (FRACS.has(name)) return { t: 'frac', num, den }
      return { t: 'group', open: '(', close: ')', tall: true, body: [{ t: 'frac', num, den, atop: true }] }
    }
    if (name === 'sqrt') {
      let deg: Node[] | undefined
      const o = this.peek()
      if (this.isCh(o, '[')) {
        this.eat(o!)
        deg = this.list(true)
        const c = this.peek()
        if (this.isCh(c, ']')) this.eat(c!)
        else if (!c) this.open = true
        else this.problem({ kind: 'missingArg', what: '\\sqrt' })
      }
      const body = this.argument(name)
      return deg?.length ? { t: 'sqrt', op: 'ⁿ√', body, deg } : { t: 'sqrt', op: '√', body }
    }
    if (has(TEX_ACCENTS)) return { t: 'acc', base: one(this.argument(name)), acc: TEX_ACCENTS[name] }
    if (name === 'underline') return { t: 'acc', base: one(this.argument(name)), acc: '̲' }
    if (name === 'overset' || name === 'stackrel' || name === 'underset') {
      const small = this.argument(name)
      const base = one(this.argument(name))
      return { t: 'script', base, [name === 'underset' ? 'sub' : 'sup']: small, over: true }
    }
    if (TEXTS.has(name)) return this.text(name)
    if (name === 'textbf') {
      const n = this.text(name)
      return n.t === 'text' || n.t === 'fn' ? { t: 'text', v: Array.from(n.v).map((c) => inAlphabet(c, 'mathbf')).join('') } : n
    }
    if (FONTS.has(name) || has(ALPHABETS)) {
      if (name === 'operatorname' && this.s[this.i] === '*') this.i++
      const body = this.argument(name)
      if (has(ALPHABETS)) return one(body.map((n) => (n.t === 'mi' ? { ...n, v: inAlphabet(n.v, name) } : n)))
      // letters only: a word set upright (\mathrm{Var}); anything else: its parts
      const word = body.every((n) => n.t === 'mi' || n.t === 'mn') ? body.map((n) => (n as { v: string }).v).join('') : ''
      if (name === 'mathit' || name === 'mathnormal' || !word) return one(body)
      return FUNCTIONS.has(word) ? { t: 'fn', v: word } : { t: 'text', v: word }
    }
    if (name === 'left') return this.leftRight()
    if (name === 'middle' || BIG_DELIMS.test(name)) {
      const d = this.delimiter()
      if (name === 'middle' && !this.depth) this.problem({ kind: 'left' }) // ! Extra \middle
      return d ? tight(d) : null
    }
    if (name === 'not') {
      const n = this.peek()
      if (!n) { this.open = true; return { t: 'lit', v: '\\not' } }
      const what = this.token(n)
      const v = what && 'v' in what ? what.v : ''
      return NEGATED[v] ? mo(NEGATED[v]) : v ? mo(v + '̸') : null
    }
    // still being typed (\alp at the very end): just the characters so far
    if (this.i >= this.s.length && /^[A-Za-z]+$/.test(name)) {
      this.open = true
      return { t: 'lit', v: '\\' + name }
    }
    this.problem({ kind: 'unknown', what: '\\' + name })
    return { t: 'unk', v: '\\' + name }
  }

  /** A single symbol taken as an argument without braces: \bar x, x_\alpha. Null: that token can't be one. */
  token(t: Tok): Node | null {
    if (t.k === 'ch') {
      if ('^_\'}&#$'.includes(t.v)) return null
      this.eat(t)
      return t.v === '~' ? { t: 'sp', w: 0.25 } : this.char(t.v)
    }
    const v = t.v
    const symbol =
      Object.prototype.hasOwnProperty.call(TEX_SYMBOLS, v) || Object.prototype.hasOwnProperty.call(TEX_FENCES, v) || Object.prototype.hasOwnProperty.call(ESCAPED, v) ||
      '$%#&_'.includes(v) || !knownCommand(v)
    if (symbol) return this.command(t)
    return v === 'dots' ? (this.eat(t), mo('…')) : null
  }

  /** {…}: the caller has seen the { . */
  group(): Node[] {
    this.eat(this.peek()!)
    const body = this.list()
    const t = this.peek()
    if (this.isCh(t, '}')) this.eat(t!)
    else if (!t) {
      this.open = true
      if (!body.length) return [HOLE]
    } else {
      // \right inside the braces
      this.eat(t)
      this.delimiter()
      this.problem({ kind: 'left' })
    }
    return body
  }

  /** An argument of \frac, \bar, …: a {group} or the next single symbol. */
  argument(of: string): Node[] {
    const t = this.peek()
    if (!t) { this.open = true; return [HOLE] }
    if (this.isCh(t, '{')) return this.group()
    if (this.isCh(t, "'") && of !== 'sqrt') { this.eat(t); return [{ t: 'script', base: EMPTY, sup: [mo('′')] }] }
    // \bar\bar{x} and \sqrt\frac12 are fine (they expand to something in braces), \bar\sqrt2 is not
    if (t.k === 'cs' && ((of === 'sqrt' && (FRACS.has(t.v) || TEXTS.has(t.v) || (FONTS.has(t.v) && t.v !== 'operatorname'))) || (PLAIN_ACCENT.test(of) && PLAIN_ACCENT.test(t.v)))) return [this.command(t)!]
    const n = this.token(t)
    if (n) return [n]
    this.problem({ kind: 'missingArg', what: '\\' + of })
    // (go on after a command that can't stand here, as LaTeX does)
    if (t.k === 'cs' && t.v !== 'right') { const c = this.command(t); return c ? [c] : [] }
    return []
  }

  /** What follows _ or ^. */
  scriptArgument(sign: string): Node[] {
    const t = this.peek()
    if (!t) { this.open = true; return [HOLE] }
    if (this.isCh(t, '{')) return this.group()
    // these expand to something in braces, so LaTeX takes them as they are: x^\frac12, x_\text{max}
    if (t.k === 'cs' && (FRACS.has(t.v) || TEXTS.has(t.v) || ((FONTS.has(t.v) && t.v !== 'operatorname') || Object.prototype.hasOwnProperty.call(ALPHABETS, t.v)))) {
      const n = this.command(t)
      return n ? [n] : []
    }
    // (\cdots and ~ can't stand alone up there: LaTeX wants x^{\cdots})
    const n = this.isCh(t, '~') || (t.k === 'cs' && /^c?dots$/.test(t.v)) ? null : this.token(t)
    if (n) return [n]
    this.problem({ kind: 'missingArg', what: sign })
    if (this.isCh(t, '~')) { this.eat(t); return [] }
    if (t.k === 'cs' && t.v !== 'right') { const c = this.command(t); return c ? [c] : [] }
    return []
  }

  scripts(base: Node): Node {
    let sub: Node[] | undefined
    let sup: Node[] | undefined
    const isOp = base.t === 'nary' || base.t === 'fn'
    for (;;) {
      const t = this.peek()
      if (isOp && t?.k === 'cs' && (t.v === 'limits' || t.v === 'nolimits')) { this.eat(t); continue }
      if (this.isCh(t, "'")) {
        const primes: Node[] = []
        for (let p = t; this.isCh(p, "'"); p = this.peek()) { this.eat(p!); primes.push(mo('′')) }
        const next = this.peek()
        if (this.isCh(next, '^')) { this.eat(next!); primes.push(...this.scriptArgument('^')) } // f'^2 is one superscript
        if (sup) this.problem({ kind: 'doubleSup' })
        else sup = primes
        continue
      }
      if (this.isCh(t, '^') || this.isCh(t, '_')) {
        this.eat(t!)
        const arg = this.scriptArgument(t!.v)
        if (t!.v === '^') {
          if (sup) this.problem({ kind: 'doubleSup' })
          else sup = arg
        } else if (sub) this.problem({ kind: 'doubleSub' })
        else sub = arg
        continue
      }
      break
    }
    if (!sub && !sup) return base
    const s = { ...(sub ? { sub } : {}), ...(sup ? { sup } : {}) }
    if (base.t === 'nary') return { ...base, ...s }
    // \lim_{x\to0}, \min_x: under the word, not beside it
    return { t: 'script', base, ...s, ...(base.t === 'fn' && LIMITS.has(base.v) ? { over: true } : {}) }
  }

  /** The bracket after \left, \right, \big. */
  delimiter(): string | null {
    const t = this.peek()
    if (!t) { this.open = true; return null }
    if (t.k === 'ch') {
      if (!'()[]|/.<>'.includes(t.v)) { this.problem({ kind: 'missingArg', what: '\\left' }); return null }
      this.eat(t)
      return t.v === '.' ? '' : t.v === '<' ? '⟨' : t.v === '>' ? '⟩' : t.v
    }
    const arrows = ['uparrow', 'downarrow', 'updownarrow', 'Uparrow', 'Downarrow', 'Updownarrow', 'backslash']
    const own = (o: Record<string, string>) => (Object.prototype.hasOwnProperty.call(o, t.v) ? o[t.v] : undefined)
    const d = own(ESCAPED) ?? own(TEX_FENCES) ?? (arrows.includes(t.v) ? TEX_SYMBOLS[t.v] : undefined)
    if (d === undefined) {
      if (t.end >= this.s.length) { this.eat(t); this.open = true } // \left\lan…
      else this.problem({ kind: 'missingArg', what: '\\left' })
      return null
    }
    this.eat(t)
    return d
  }

  depth = 0 // how many \left are open
  leftRight(): Node {
    const open = this.delimiter() ?? ''
    this.depth++
    const body = this.list()
    this.depth--
    const t = this.peek()
    let close = ''
    if (this.isCs(t, 'right')) {
      this.eat(t!)
      close = this.delimiter() ?? ''
    } else if (!t) this.open = true
    else this.problem({ kind: 'left' }) // a } before the \right
    return { t: 'group', open, close, body, tall: true }
  }

  /** \text{…}: plain words. */
  text(name: string): Node {
    const t = this.peek()
    if (!t) { this.open = true; return HOLE }
    let v = ''
    const parts: Node[] = []
    if (this.isCh(t, '{')) {
      this.eat(t)
      let depth = 1
      while (this.i < this.s.length) {
        const c = this.s[this.i++]
        if (c === '{') depth++
        else if (c === '}') { if (--depth === 0) break }
        else if (c === '\\') {
          const e = this.s[this.i]
          if (e !== undefined && '$%#&_{} '.includes(e)) { v += e; this.i++ }
          else {
            const m = /^[A-Za-z]*/.exec(this.s.slice(this.i))![0]
            this.i += m.length
            if (this.i >= this.s.length) this.open = true
            else this.problem({ kind: 'unknown', what: '\\' + (m || e) })
          }
        } else if (c === '$') {
          // \text{if $x$}: a bit of math in the text
          const end = this.s.indexOf('$', this.i)
          if (end < 0) { this.open = true; continue }
          const inner = parseLatex(this.s.slice(this.i, end))
          this.problems.push(...inner.problems)
          if (inner.open) this.problem({ kind: 'extraBrace' })
          if (v) parts.push({ t: 'text', v })
          v = ''
          parts.push(...inner.nodes)
          this.i = end + 1
        } else if ('_^&#%'.includes(c)) this.problem({ kind: 'misplaced', what: c })
        else v += c === '~' ? ' ' : c
      }
      if (depth) this.open = true
    } else {
      const n = this.token(t)
      if (!n) this.problem({ kind: 'missingArg', what: '\\' + name })
      else if ('v' in n) v = n.v
    }
    if (parts.length) return { t: 'group', open: SO, close: SC, body: v ? [...parts, { t: 'text', v }] : parts }
    return FUNCTIONS.has(v) ? { t: 'fn', v } : { t: 'text', v }
  }
}

const one = (body: Node[]): Node => (body.length === 1 ? body[0] : body.length ? { t: 'group', open: SO, close: SC, body } : EMPTY)

function inAlphabet(v: string, name: string): string {
  const [upper, lower] = ALPHABETS[name]
  const c = v.charCodeAt(0)
  const out = /^[A-Z]$/.test(v) ? String.fromCodePoint(upper + c - 65) : /^[a-z]$/.test(v) ? String.fromCodePoint(lower + c - 97) : v
  return HOLES[out] ?? out
}

const FENCES: [string, string][] = [['$$', '$$'], ['$', '$'], ['\\[', '\\]'], ['\\(', '\\)']]

/** Read LaTeX math. Never throws: what is wrong is in `problems`, what is unfinished in `open`. */
export function parseLatex(source: string): Tex {
  // $ … $, $$ … $$, \[ … \] and \( … \) around it all are fine, as in a document
  let s = source
  let open = false
  const lead = s.trimStart()
  const f = FENCES.find(([o]) => lead.startsWith(o))
  if (f) {
    s = lead.slice(f[0].length)
    const end = s.trimEnd()
    // (\$ at the end is a dollar sign, not the end of the formula)
    if (end.endsWith(f[1]) && !(f[1][0] === '$' && end.slice(0, -f[1].length).endsWith('\\'))) s = end.slice(0, -f[1].length)
    else open = true
  }
  const p = new TexParser(s)
  const nodes = p.list(false, true)
  return { nodes: joinDigits(nodes), problems: p.problems, open: open || p.open, comment: p.comment }
}

/** 1, 0, 0 in a row is the number 100 (only for how it is drawn). */
function joinDigits(nodes: Node[]): Node[] {
  const out: Node[] = []
  for (const n of nodes.map(inside)) {
    const last = out[out.length - 1]
    if (n.t === 'mn' && last?.t === 'mn') out[out.length - 1] = { t: 'mn', v: last.v + n.v }
    else if (n.t === 'mi' && n.v === '.' && last?.t === 'mn') out[out.length - 1] = { t: 'mn', v: last.v + '.' }
    else out.push(n)
  }
  return out
}

function inside(n: Node): Node {
  switch (n.t) {
    case 'group': return { ...n, body: joinDigits(n.body) }
    case 'frac': return { ...n, num: joinDigits(n.num), den: joinDigits(n.den) }
    case 'script': return { ...n, base: inside(n.base), ...(n.sub ? { sub: joinDigits(n.sub) } : {}), ...(n.sup ? { sup: joinDigits(n.sup) } : {}) }
    case 'acc': return { ...n, base: inside(n.base) }
    case 'sqrt': return { ...n, body: joinDigits(n.body) }
    case 'nary': return { ...n, ...(n.sub ? { sub: joinDigits(n.sub) } : {}), ...(n.sup ? { sup: joinDigits(n.sup) } : {}) }
    default: return n
  }
}

// ---- comparing ----------------------------------------------------------------

// The same symbol, only longer or drawn a little differently.
const SAME: Record<string, string> = { '⟹': '⇒', '⟸': '⇐', '⟺': '⇔', '⟶': '→', '⟵': '←', '⟷': '↔' }

const hasTopLevelOperator = (ns: Node[]) => {
  let depth = 0
  return ns.some((n) => {
    if (n.t !== 'mo') return false
    if ('([{⟨⌈⌊'.includes(n.v)) depth++
    else if (')]}⟩⌉⌋'.includes(n.v)) depth--
    else if (depth === 0) return '+-−±∓=<>≤≥,;'.includes(n.v)
    return false
  })
}

/**
 * One form for everything that gives the same formula, whether it came from
 * LaTeX or from the bank (Word): brackets flat, words as letters, invisible
 * braces gone, a script on the last character of its base (LaTeX's )^2 and
 * Word's (…)^2 look the same), and small fractions in scripts written with /
 * (z_{\alpha/2} and z_{\frac{\alpha}{2}} are both how it's done).
 */
export function plain(nodes: Node[], inScript = false): Node[] {
  const out: Node[] = []
  for (const n of nodes) out.push(...plainOne(n, inScript))
  return out
}

function plainOne(n: Node, inScript: boolean): Node[] {
  switch (n.t) {
    case 'sp':
      return []
    case 'mn':
      return Array.from(n.v).map((v) => (/[0-9]/.test(v) ? { t: 'mn', v } : { t: 'mo', v: ',' }))
    case 'text':
      return Array.from(n.v.replace(/\s/g, '')).map((v) => (/[0-9]/.test(v) ? { t: 'mn', v } : { t: 'mi', v }))
    case 'mo':
    case 'mi':
      if (n.v === '″') return [mo('′'), mo('′')]
      return [{ t: n.t, v: n.v === '.' ? ',' : (SAME[n.v] ?? n.v) }]
    case 'group': {
      const body = plain(n.body, inScript)
      if (n.open === SO) return body
      return [...(n.open ? [mo(n.open)] : []), ...body, ...(n.close ? [mo(n.close)] : [])]
    }
    case 'frac': {
      const num = plain(n.num, inScript)
      const den = plain(n.den, inScript)
      if (!inScript || n.atop) return [{ t: 'frac', num, den, ...(n.atop ? { atop: true } : {}) }]
      const wrap = (ns: Node[], need: boolean) => (need ? [mo('('), ...ns, mo(')')] : ns)
      return [...wrap(num, hasTopLevelOperator(num)), mo('/'), ...wrap(den, den.length > 1)]
    }
    case 'script': {
      const base = n.base.t === 'group' && n.base.open === SO && n.base.body.length === 1 && n.base.body[0].t !== 'script' ? n.base.body[0] : n.base
      const s = { ...(n.sub ? { sub: plain(n.sub, true) } : {}), ...(n.sup ? { sup: plain(n.sup, true) } : {}) }
      const b = plainOne(base, inScript)
      if (base.t === 'group' && base.open === SO) return [{ t: 'script', base: { ...base, body: b }, ...s }] // {x_i}^2: on all of it
      const last = b.pop() ?? HOLE
      return [...b, { t: 'script', base: last, ...s, ...(n.over && n.base.t !== 'fn' ? { over: true } : {}) }]
    }
    case 'acc': {
      const b = plainOne(n.base, inScript)
      return [{ t: 'acc', base: b.length === 1 ? b[0] : { t: 'group', open: SO, close: SC, body: b }, acc: n.acc }]
    }
    case 'sqrt':
      return [{ t: 'sqrt', op: n.op, body: [...(n.deg ? [...plain(n.deg, true), mo('&')] : []), ...plain(n.body, inScript)] }]
    case 'nary':
      return [
        { t: 'nary', op: n.op, ...(n.sub ? { sub: plain(n.sub, true) } : {}), ...(n.sup ? { sup: plain(n.sup, true) } : {}) },
        ...plain(n.body ?? [], inScript),
      ]
    default:
      return [n]
  }
}

// ---- writing --------------------------------------------------------------------

const NAMES: Record<string, string> = (() => {
  // the usual name first, where a symbol has more than one
  const usual = 'leq geq neq to leftarrow iff implies cdots ldots emptyset neg wedge vee ni bot hbar'.split(' ')
  const out: Record<string, string> = {}
  for (const [name, v] of Object.entries(TEX_SYMBOLS)) if (!(v in out) && v !== ':' && v !== '√') out[v] = name
  for (const name of usual) out[TEX_SYMBOLS[name]] = name
  return { ...out, '∗': 'ast', '·': 'cdot', '∣': 'mid', '⟨': 'langle', '⟩': 'rangle', '⌈': 'lceil', '⌉': 'rceil', '⌊': 'lfloor', '⌋': 'rfloor', '‖': '|', '{': '{', '}': '}' }
})()
const BIG_NAMES: Record<string, string> = Object.fromEntries(Object.entries(TEX_BIG).map(([k, v]) => [v, k]).reverse())
const ACCENT_NAMES: Record<string, [string, string]> = {
  '̅': ['bar', 'overline'], '̄': ['bar', 'overline'], '̂': ['hat', 'widehat'], '̃': ['tilde', 'widetilde'], '̇': ['dot', 'dot'], '̈': ['ddot', 'ddot'],
  '̲': ['underline', 'underline'], '⃗': ['vec', 'overrightarrow'], '́': ['acute', 'acute'], '̀': ['grave', 'grave'], '̌': ['check', 'check'], '̆': ['breve', 'breve'],
}

function symbolName(v: string): string {
  if ('$%#&_'.includes(v)) return '\\' + v
  if (v === '−') return '-'
  if (v === '|' || v === '∣') return '|'
  return Object.prototype.hasOwnProperty.call(NAMES, v) ? '\\' + NAMES[v] : v
}

const OPERATOR_COMMAND = new RegExp(
  `^\\\\(${Object.entries(NAMES).filter(([v]) => OPERATORS.has(v) && !'|‖⋯…{}⟨⟩'.includes(v)).map(([, n]) => n).join('|')})$`,
)

/** Put pieces after each other with only the spaces LaTeX (or a reader) needs. */
function join(pieces: string[]): string {
  let out = ''
  for (const p of pieces) {
    if (!p) continue
    const needs = /\\[A-Za-z]+$/.test(out) && /^[A-Za-z]/.test(p)
    // x_i y, \sum_{i=1}^n x_i: not needed, but nobody writes x_iy
    const reads = /[_^](\\[A-Za-z]+|[^{\\\s])$/.test(out) && /^[A-Za-z0-9\\([]/.test(p)
    // room around \cdot, \geq, \sim … ( = + − < stand tight, as people type them)
    const airy = !!out && (OPERATOR_COMMAND.test(p) || OPERATOR_COMMAND.test(/\\[A-Za-z]+$/.exec(out)?.[0] ?? ''))
    out += (needs || reads || airy ? ' ' : '') + p
  }
  return out
}

const braces = (ns: Node[], inScript: boolean) => `{${write(ns, inScript)}}`

/** A script argument: x_i, x^2, z_\alpha without braces, x_{ij} with. */
function scriptArg(ns: Node[]): string {
  const s = write(ns, true)
  return /^([A-Za-z0-9*+-]|\\[A-Za-z]+)$/.test(s) && !/^\\(sum|prod|int)/.test(s) ? s : `{${s}}`
}

function write(ns: Node[], inScript: boolean): string {
  return join(ns.map((n, i) => writeOne(n, inScript, ns.length === 1 || i === 0 || i === ns.length - 1)))
}

function writeOne(n: Node, inScript: boolean, edge: boolean): string {
  switch (n.t) {
    case 'mi': case 'mn':
      return Array.from(n.v).map(symbolName).join('')
    case 'mo':
      // times is \cdot; a lone * is a star (x^*)
      if (n.v === '*' || n.v === '∗') return edge ? '*' : '\\cdot'
      return symbolName(n.v)
    case 'fn':
      return TEX_FUNCTIONS.has(n.v) ? '\\' + n.v : `\\operatorname{${n.v}}`
    case 'text':
      return `\\text{${n.v.replace(/[$%#&_{}]/g, '\\$&')}}`
    case 'unk': case 'lit':
      return n.v
    case 'ph':
      return '{}'
    case 'sp':
      return n.w === 1 ? '\\quad' : n.w === 2 ? '\\qquad' : ''
    case 'group': {
      if (n.open === SO) return braces(n.body, inScript)
      const only = n.body.length === 1 ? n.body[0] : null
      if (n.open === '(' && n.close === ')' && only?.t === 'frac' && only.atop) return `\\binom${braces(only.num, inScript)}${braces(only.den, inScript)}`
      const tall = !!n.close && isTall(inScript ? plain(n.body, true) : n.body)
      const open = symbolName(n.open)
      const close = symbolName(n.close)
      return join(tall ? ['\\left' + (open || '.'), write(n.body, inScript), '\\right' + close] : [open, write(n.body, inScript), close])
    }
    case 'frac':
      if (n.atop) return `{${join([write(n.num, inScript), '\\atop', write(n.den, inScript)])}}`
      // a small fraction in a script is written with a slash: z_{\alpha/2}
      if (inScript && n.num.length === 1 && n.den.length === 1 && [n.num[0], n.den[0]].every((x) => 'mi mn script acc'.includes(x.t))) {
        return `${write(n.num, true)}/${write(n.den, true)}`
      }
      return `\\frac${braces(n.num, inScript)}${braces(n.den, inScript)}`
    case 'script': {
      if (n.over && n.base.t !== 'fn') return `\\${n.sup ? 'overset' : 'underset'}${braces(n.sup ?? n.sub ?? [], true)}${braces([n.base], inScript)}`
      const b = n.base.t === 'script' || n.base.t === 'nary' || (n.base.t === 'mi' && n.base.v.length > 1) ? `{${writeOne(n.base, inScript, false)}}` : n.base.t === 'ph' || n.base.t === 'sp' ? '{}' : writeOne(n.base, inScript, false)
      const primes = n.sup?.length && n.sup.every((x) => x.t === 'mo' && '′″'.includes(x.v)) ? n.sup.map((x) => ((x as { v: string }).v === '″' ? "''" : "'")).join('') : ''
      return b + primes + (n.sub ? '_' + scriptArg(n.sub) : '') + (n.sup && !primes ? '^' + scriptArg(n.sup) : '')
    }
    case 'acc': {
      const base = n.base.t === 'group' && n.base.open === SO ? n.base.body : [n.base]
      const wide = base.length > 1 || (base[0]?.t === 'group')
      return `\\${(ACCENT_NAMES[n.acc] ?? ['bar', 'overline'])[wide ? 1 : 0]}${braces(base, inScript)}`
    }
    case 'sqrt':
      return `\\sqrt${n.deg ? `[${write(n.deg, true)}]` : n.op === '∛' ? '[3]' : n.op === '∜' ? '[4]' : ''}${braces(n.body, inScript)}`
    case 'nary': {
      const head = '\\' + (BIG_NAMES[n.op] ?? 'int') + (n.sub ? '_' + scriptArg(n.sub) : '') + (n.sup ? '^' + scriptArg(n.sup) : '')
      return n.body?.length ? join([head, write(n.body, inScript)]) : head
    }
  }
}

/** The formula as LaTeX, the way you'd normally write it. */
export function toLatex(nodes: Node[]): string {
  return write(nodes, false)
}
