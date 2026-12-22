// Between the two ways of writing a formula, and out to Word.
//   toWord()       tree → Word's linear format (UnicodeMath), as you'd type it
//   toPlainMathML  tree → clean MathML: paste it into Word as text only and it
//                  turns into a real equation
// (LaTeX in and out is latex.ts.)

import { canonical, structure } from './compare'
import { CONTROL_WORDS } from './controlWords'
import { parseLatex, toLatex, type TexProblem } from './latex'
import { SO, type Node } from './parse'
import { finalNodes, typeAll } from './word'

// ---- tree → what you type in Word ------------------------------------------------

const WORD_NAMES: Record<string, string> = (() => {
  const usual = 'alpha le ge ne to leftarrow cdots dots emptyset neg wedge vee ni bot sum prod int cup cap mid langle rangle bar vec'.split(' ')
  const out: Record<string, string> = {}
  for (const [name, v] of Object.entries(CONTROL_WORDS)) if (!(v in out)) out[v] = name
  for (const name of usual) out[CONTROL_WORDS[name]] = name
  return { ...out, '⋅': 'cdot', '⟹': 'Rightarrow', '⟸': 'Leftarrow', '⟺': 'Leftrightarrow' }
})()

const wordSymbol = (v: string) => (v === '−' ? '-' : v === '∗' || v === '⋅' || v === '·' ? '*' : v === '∣' ? '|' : v.charCodeAt(0) > 127 && v in WORD_NAMES ? '\\' + WORD_NAMES[v] : v)

/** One symbol (with its scripts or accent), so it needs no brackets in a fraction. */
const atom = (n: Node): boolean => n.t === 'mi' || n.t === 'mn' || (n.t === 'script' && !n.over && atom(n.base)) || (n.t === 'acc' && atom(n.base))
const single = (ns: Node[]) => ns.length === 1 && atom(ns[0])

/** What the piece ends in decides how much space Word needs after it. */
function gap(prev: Node, before: string, next: Node, after: string): string {
  if (prev.t === 'mo' && prev.v === ',' && next.t === 'mn') return ' ' // f(x, 1): ",1" would be a number
  if (next.t === 'mo' && !'([{⟨⌈⌊|∣'.includes(next.v)) return ''
  const control = /\\[A-Za-z]+$/.test(before)
  const accent = prev.t === 'acc' || (prev.t === 'frac' && prev.den.length === 1 && prev.den[0].t === 'acc')
  const needsBuild = prev.t === 'script' || prev.t === 'nary' || prev.t === 'frac' || prev.t === 'sqrt'
  // the space that ends \alpha is eaten; one more builds what is before it
  if (accent) return '  '
  if (next.t === 'frac' && prev.t !== 'mo') return control ? '  ' : /[)\]}]$/.test(before) || needsBuild ? '  ' : ' '
  if (needsBuild) return control ? '  ' : ' '
  if (prev.t === 'fn') return /^[(|]/.test(after) ? '' : ' '
  if (control) return /^[A-Za-z ]/.test(after) ? ' ' : ''
  return ''
}

const builds = (typed: string, ns: Node[]) => structure(finalNodes(typeAll(typed))) === structure(ns)

function writeWord(ns: Node[]): string {
  const list = ns.filter((n) => n.t !== 'sp')
  let out = ''
  list.forEach((n, i) => {
    const s = wordOne(n)
    if (!i) { out = s; return }
    // how many spaces Word needs here depends on all that is still waiting to be
    // built, so ask our Word: the usual gap first, then a space more or less
    const usual = gap(list[i - 1], out, n, s)
    const upTo = list.slice(0, i + 1)
    const tries = [usual, usual + ' ', usual + '  ', '', ' ']
    out += (tries.find((g) => builds(out + g + s, upTo)) ?? usual) + s
  })
  return out
}

function group(ns: Node[]): string {
  return `(${writeWord(ns)})`
}

function wordScript(sign: '_' | '^', ns: Node[] | undefined): string {
  if (!ns) return ''
  // x_i, x^2, x_ij as they are; everything else in brackets, which Word drops
  const s = writeWord(ns)
  return sign + (/^([A-Za-z0-9]+|\*)$/.test(s) && !['fn', 'text'].includes(ns[0].t) ? s : `(${s})`)
}

function wordOne(n: Node): string {
  switch (n.t) {
    case 'mi': case 'mo':
      return wordSymbol(n.v)
    case 'mn':
      return n.v
    case 'fn':
      return n.v
    case 'text':
      return `"${n.v}"`
    case 'unk': case 'lit':
      return n.v
    case 'ph': case 'sp':
      return ''
    case 'group': {
      if (n.open === SO) return n.body.length === 1 ? wordOne(n.body[0]) : writeWord(n.body)
      const only = n.body.length === 1 && n.body[0].t === 'frac' && n.body[0].atop ? n.body[0] : null
      if (only) return `(${writeWord(only.num)}\\atop ${writeWord(only.den)})`
      return wordSymbol(n.open) + writeWord(n.body) + wordSymbol(n.close)
    }
    case 'frac': {
      const part = (ns: Node[]) => (single(ns) ? wordOne(ns[0]) : group(ns))
      return n.atop ? `(${writeWord(n.num)}\\atop ${writeWord(n.den)})` : `${part(n.num)}/${part(n.den)}`
    }
    case 'script': {
      const base = n.base.t === 'group' && n.base.open === SO && n.base.body.length > 1 ? group(n.base.body) : wordOne(n.base)
      const primes = n.sup?.length && n.sup.every((x) => x.t === 'mo' && x.v === '′') ? "'".repeat(n.sup.length) : ''
      return base + primes + wordScript('_', n.sub) + (primes ? '' : wordScript('^', n.sup))
    }
    case 'acc': {
      const inner = n.base.t === 'group' && n.base.open === SO ? n.base.body : [n.base]
      if (n.acc === '̅' && inner.length > 1) return `\\overline${group(inner)}`
      return (inner.length > 1 ? group(inner) : wordOne(inner[0])) + '\\' + (WORD_NAMES[n.acc] ?? 'bar')
    }
    case 'sqrt':
      return n.op === '√' ? `\\sqrt${group(n.body)}` : n.deg ? `\\sqrt(${writeWord(n.deg)}&${writeWord(n.body)})` : (n.op === '∛' ? '\\cbrt' : '\\qdrt') + group(n.body)
    case 'nary': {
      const head = '\\' + (WORD_NAMES[n.op] ?? 'int') + wordScript('_', n.sub) + wordScript('^', n.sup)
      return n.body?.length ? head + ' ' + writeWord(n.body) : head
    }
  }
}

/** The formula in Word's linear format, the way you'd type it. */
export function toWord(nodes: Node[]): string {
  return writeWord(nodes)
}

// ---- tree → MathML other programs read ---------------------------------------------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const mrow = (ns: Node[]) => (ns.length === 1 ? plainOne(ns[0]) : `<mrow>${ns.map(plainOne).join('')}</mrow>`)

function plainOne(n: Node): string {
  switch (n.t) {
    case 'mi': return `<mi>${esc(n.v)}</mi>`
    case 'mn': return `<mn>${esc(n.v)}</mn>`
    case 'mo': return `<mo>${esc(n.v === '-' ? '−' : n.v === '*' ? '∗' : n.v)}</mo>`
    case 'fn': return `<mi mathvariant="normal">${esc(n.v)}</mi><mo>&#x2061;</mo>`
    case 'text': case 'unk': case 'lit': return `<mtext>${esc(n.v)}</mtext>`
    case 'ph': return '<mrow></mrow>'
    case 'sp': return ''
    case 'group':
      if (n.open === SO) return mrow(n.body)
      return `<mrow>${n.open ? `<mo>${esc(n.open)}</mo>` : ''}${mrow(n.body)}${n.close ? `<mo>${esc(n.close)}</mo>` : ''}</mrow>`
    case 'frac': return `<mfrac${n.atop ? ' linethickness="0"' : ''}>${mrow(n.num)}${mrow(n.den)}</mfrac>`
    case 'script': {
      const [a, b, c] = n.over ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup']
      if (n.base.t === 'fn') return plainOne({ ...n, base: { t: 'text', v: n.base.v } }) + '<mo>&#x2061;</mo>'
      if (n.sub && n.sup) return `<${c}>${mrow([n.base])}${mrow(n.sub)}${mrow(n.sup)}</${c}>`
      return n.sub ? `<${a}>${mrow([n.base])}${mrow(n.sub)}</${a}>` : `<${b}>${mrow([n.base])}${mrow(n.sup!)}</${b}>`
    }
    case 'acc':
      if (n.acc === '̲') return `<munder accentunder="true">${mrow([n.base])}<mo>_</mo></munder>`
      return `<mover accent="true">${mrow([n.base])}<mo>${({ '̅': '¯', '̂': '^', '̃': '~', '̇': '˙', '̈': '¨', '⃗': '→', '́': '´', '̀': '`', '̌': 'ˇ', '̆': '˘' } as Record<string, string>)[n.acc] ?? '¯'}</mo></mover>`
    case 'sqrt':
      return n.op === '√' ? `<msqrt>${mrow(n.body)}</msqrt>` : `<mroot>${mrow(n.body)}${n.deg ? mrow(n.deg) : `<mn>${n.op === '∛' ? 3 : 4}</mn>`}</mroot>`
    case 'nary': {
      const op = `<mo>${n.op}</mo>`
      const [a, b, c] = '∑∏∐⋃⋂'.includes(n.op) ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup']
      const head = n.sub && n.sup ? `<${c}>${op}${mrow(n.sub)}${mrow(n.sup)}</${c}>` : n.sub ? `<${a}>${op}${mrow(n.sub)}</${a}>` : n.sup ? `<${b}>${op}${mrow(n.sup)}</${b}>` : op
      return head + (n.body?.length ? mrow(n.body) : '')
    }
  }
}

/** MathML with nothing of our own in it, for pasting into Word (or anywhere). */
export function toPlainMathML(nodes: Node[]): string {
  return `<math xmlns="http://www.w3.org/1998/Math/MathML" display="block">${mrow(nodes)}</math>`
}

// ---- the converter ---------------------------------------------------------------------

export interface Converted {
  nodes: Node[]
  latex: string
  word: string
  mathml: string
  problems: TexProblem[]
  open: boolean
}

export function fromLatex(source: string): Converted {
  const tex = parseLatex(source)
  return { nodes: tex.nodes, latex: source, word: toWord(tex.nodes), mathml: toPlainMathML(tex.nodes), problems: tex.problems, open: tex.open }
}

export function fromWord(typed: string): Converted {
  const nodes = finalNodes(typeAll(typed))
  return { nodes, latex: toLatex(nodes), word: typed, mathml: toPlainMathML(nodes), problems: [], open: canonical(typed).includes('□') }
}

/** LaTeX as people copy it: without the $ … $, \[ … \] or \begin{equation} around it. */
export function stripDelimiters(source: string): string {
  let s = source.trim()
  for (let again = true; again; ) {
    again = false
    for (const [open, close] of DELIMITERS) {
      if (s.length >= open.length + close.length && s.startsWith(open) && s.endsWith(close)) {
        s = s.slice(open.length, s.length - close.length).trim()
        again = true
      }
    }
  }
  return s.replace(/\\(label|tag\*?)\{[^{}]*\}|\\(nonumber|notag)(?![A-Za-z])/g, '').replace(/\s+/g, ' ').trim()
}
const DELIMITERS = [
  ['$$', '$$'], ['$', '$'], ['\\[', '\\]'], ['\\(', '\\)'],
  ...['equation', 'equation*', 'displaymath', 'math'].map((e) => [`\\begin{${e}}`, `\\end{${e}}`]),
]
