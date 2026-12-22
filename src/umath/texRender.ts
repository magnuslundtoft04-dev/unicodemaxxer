// The tree → MathML, set the way TeX sets it. The spaces between symbols are
// TeX's own (The TeXbook, appendix G and p. 170): every symbol is an ordinary
// one, an operator, a binary operator, a relation, a bracket or punctuation,
// and what stands next to what decides the space. In scripts most of it goes:
// i=1 under a sum is tight. (The Word side has its own look, render.ts.)

import { SO, type Node } from './parse'

type Atom = 'ord' | 'op' | 'bin' | 'rel' | 'open' | 'close' | 'punct' | 'inner'
const ORDER: Atom[] = ['ord', 'op', 'bin', 'rel', 'open', 'close', 'punct', 'inner']

// rows: the left symbol, columns: the right one. 1 thin, 2 medium, 3 thick;
// lower case letters (a b c) are the same three, but not in scripts.
const SPACES = [
  '01bc000a', // ord
  '11.c000a', // op
  'bb..b..b', // bin
  'cc.0c00c', // rel
  '00.00000', // open
  '01bc000a', // close
  'aa.aaaaa', // punct
  'a1bca0aa', // inner
]
const WIDTH: Record<string, string> = { '1': '0.1667em', a: '0.1667em', b: '0.2222em', c: '0.2778em' }

const BINARY = new Set('+-−*±∓×÷⋅·∗⋆∘∙⊕⊖⊗⊘⊙⊎⊓⊔≀⋄∐∖∪∩∧∨')
const RELATION = new Set('=<>:≤≥≠≈≡∼≃≅∝≍≐≪≫≺≻⪯⪰≮≯≰≱≊≜≧≦∈∉∋⊂⊆⊃⊇⊑⊒⊢⊣⊨⊥→←↔⇒⇐⇔⟹⟸⟺⟶⟵⟷↦↑↓↕∣∥')
const GLYPH: Record<string, string> = { '-': '−', '*': '∗', '·': '⋅' }
const ACCENT: Record<string, string> = { '̅': '¯', '̄': '¯', '̂': 'ˆ', '̃': '˜', '̇': '˙', '̈': '¨', '⃗': '→', '́': '´', '̀': '`', '̌': 'ˇ', '̆': '˘' }
const UNDEROVER = new Set('∑∏∐⋃⋂')

// how far each slanted letter leans out of its box (the font's italic
// corrections, in thousandths of an em): TeX leaves that much after it
const LEAN: Record<string, number> = Object.fromEntries(
  'b14 c25 d24 f90 g25 j13 k15 o12 p15 q34 r13 v11 y28 z30 B25 C73 E54 F134 H78 I85 J106 K68 M102 N106 O5 P140 R24 S60 T148 U105 V214 W132 X51 Y209 Z68 β36 γ53 δ36 ζ64 η27 θ14 ν58 ξ36 ο12 π25 ρ13 ς74 σ24 τ102 υ12 ψ12 ω10 ϕ5 ϱ13 ϖ17 ∂63'
    .split(' ').map((x) => [Array.from(x)[0], Number(Array.from(x).slice(1).join('')) / 1000]),
)
const lean = (n: Node) => (n.t === 'mi' && LEAN[n.v] ? `<mspace width="${LEAN[n.v]}em"/>` : '')

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function atom(n: Node): Atom {
  switch (n.t) {
    case 'mo':
      if ('([{⟨⌈⌊'.includes(n.v)) return 'open'
      if (')]}⟩⌉⌋!?'.includes(n.v)) return 'close'
      if (n.tight) return 'ord' // {=}, |, /
      if (n.v === ',' || n.v === ';') return 'punct'
      if (n.v === '⋯' || n.v === '…') return 'inner'
      return BINARY.has(n.v) ? 'bin' : RELATION.has(n.v) ? 'rel' : 'ord'
    case 'fn': case 'nary': return 'op'
    case 'script': return atom(n.base)
    case 'group': return n.open === SO ? 'ord' : 'inner'
    default: return 'ord'
  }
}

/** A list of nodes, with TeX's spaces between them. */
function list(nodes: Node[], script: boolean): string {
  // a + or − with nothing to its left (or right) is a sign, not a binary operator
  const kinds = nodes.map((n) => (n.t === 'sp' ? null : atom(n)))
  let left: number = -1
  kinds.forEach((k, i) => {
    if (!k) return
    const l = left < 0 ? null : kinds[left]
    if (k === 'bin' && (!l || ['bin', 'op', 'rel', 'open', 'punct'].includes(l))) kinds[i] = 'ord'
    else if (l === 'bin' && ['rel', 'close', 'punct'].includes(k)) kinds[left] = 'ord'
    left = i
  })
  if (left >= 0 && kinds[left] === 'bin') kinds[left] = 'ord'

  let out = ''
  let before: Atom | null = null
  nodes.forEach((n, i) => {
    const k = kinds[i]
    if (k && before) {
      const s = SPACES[ORDER.indexOf(before)][ORDER.indexOf(k)]
      if (WIDTH[s] && !(script && s >= 'a')) out += `<mspace width="${WIDTH[s]}"/>`
    }
    if (k) before = k
    out += node(n, script) + lean(n)
  })
  return out
}

const row = (nodes: Node[], script: boolean) => (nodes.length === 1 && !['group', 'frac', 'fn'].includes(nodes[0].t) ? node(nodes[0], script) : `<mrow>${list(nodes, script)}</mrow>`)
const box = (n: Node, script: boolean) => row([n], script)
const mo = (v: string, more = ' stretchy="false"') => `<mo form="infix" lspace="0" rspace="0"${more}>${esc(v)}</mo>`

function node(n: Node, script: boolean): string {
  switch (n.t) {
    case 'mi': return `<mi${/[Α-Ω]/.test(n.v) ? ' mathvariant="normal"' : ''}>${esc(n.v)}</mi>`
    case 'mn': return `<mn>${esc(n.v)}</mn>`
    case 'mo': {
      if (n.v === '′') return '<mpadded voffset="-0.42em" height="0.45em"><mo class="prime" lspace="0" rspace="0">′</mo></mpadded>'
      const dot = n.v === '⋯' ? '⋅' : n.v === '…' ? '.' : ''
      if (dot) return `<mrow>${[0, 1, 2].map(() => mo(dot)).join('<mspace width="0.1667em"/>')}</mrow>`
      return mo(GLYPH[n.v] ?? n.v)
    }
    case 'fn': case 'text': return `<mtext>${esc(n.v)}</mtext>`
    case 'unk': return `<mtext class="unk">${esc(n.v)}</mtext>`
    case 'lit': return `<mtext class="unk">${esc(n.v)}</mtext>`
    case 'ph': return '<mi class="ph">⬚</mi>'
    case 'sp': return `<mspace width="${n.w ?? 0.1667}em"/>`
    case 'group': {
      if (n.open === SO) return `<mrow>${list(n.body, script)}</mrow>`
      const grow = n.tall === false ? ' stretchy="false"' : ' stretchy="true"'
      return `<mrow>${n.open ? mo(n.open, grow) : ''}${`<mrow>${list(n.body, script)}</mrow>`}${n.close ? mo(n.close, grow) : ''}</mrow>`
    }
    case 'frac':
      // TeX leaves a hair (1.2 pt) on each side of a fraction
      if (n.atop) return `<mfrac linethickness="0">${row(n.num, script)}${row(n.den, script)}</mfrac>`
      return `<mspace width="0.12em"/><mfrac>${row(n.num, script)}${row(n.den, script)}</mfrac><mspace width="0.12em"/>`
    case 'script': {
      let b = box(n.base, script)
      // around a lone symbol TeX puts scripts at a fixed height: a tail (μ, p)
      // doesn't push the subscript down, a bracket not the exponent up
      if (!n.over && (n.base.t === 'mi' || n.base.t === 'mo' || (n.base.t === 'acc' && n.base.base.t === 'mi')))
        b = `<mpadded${n.sub ? ' depth="0"' : ''}${n.sup && n.base.t !== 'mi' ? ' height="0.62em"' : ''}>${b}</mpadded>`
      const [a, c, d] = n.over ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup']
      if (n.sub && n.sup) return `<${d}>${b}${row(n.sub, true)}${row(n.sup, true)}</${d}>`
      return n.sub ? `<${a}>${b}${row(n.sub, true)}</${a}>` : `<${c}>${lean(n.base) ? `<mrow>${b}${lean(n.base)}</mrow>` : b}${row(n.sup!, true)}</${c}>`
    }
    case 'acc': {
      const wide = n.base.t === 'group'
      if (n.acc === '̲') return `<munder accentunder="true">${box(n.base, script)}<mo stretchy="true">_</mo></munder>`
      return `<mover accent="true">${box(n.base, script)}<mo stretchy="${wide}">${wide && ACCENT[n.acc] === '¯' ? '‾' : ACCENT[n.acc] ?? n.acc}</mo></mover>`
    }
    case 'sqrt':
      if (n.op === '√') return `<msqrt>${list(n.body, script)}</msqrt>`
      return `<mroot>${row(n.body, script)}${n.deg ? row(n.deg, true) : `<mn>${n.op === '∛' ? 3 : 4}</mn>`}</mroot>`
    case 'nary': {
      const op = `<mo lspace="0" rspace="0">${n.op}</mo>`
      const [a, c, d] = UNDEROVER.has(n.op) ? ['munder', 'mover', 'munderover'] : ['msub', 'msup', 'msubsup']
      const head =
        n.sub && n.sup ? `<${d}>${op}${row(n.sub, true)}${row(n.sup, true)}</${d}>`
        : n.sub ? `<${a}>${op}${row(n.sub, true)}</${a}>`
        : n.sup ? `<${c}>${op}${row(n.sup, true)}</${c}>` : op
      return head + (n.body ? list(n.body, script) : '')
    }
  }
}

export function toTexMathML(nodes: Node[]): string {
  return `<math display="block">${nodes.length ? `<mrow>${list(nodes, false)}</mrow>` : ''}</math>`
}
