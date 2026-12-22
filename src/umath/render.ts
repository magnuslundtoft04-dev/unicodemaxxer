// Node tree → MathML string. Browsers render MathML natively.

import { SO, type Node, type Src } from './parse'

const ACCENT_GLYPH: Record<string, string> = {
  '̅': '‾', '̄': '‾', '̂': 'ˆ', '̃': '˜', '̇': '˙',
  '̈': '¨', '⃗': '→', '́': '´', '̀': '`', '̌': 'ˇ', '̆': '˘',
}

const STRUT = '<mpadded width="0"><mphantom><mo stretchy="false">(</mo></mphantom></mpadded>'
const UNDEROVER = new Set(['∑', '∏', '∐', '⋃', '⋂'])
const UPRIGHT_GREEK = /[Α-Ω]/

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// Brackets only grow around tall stuff (fractions, big operators), like in Word.
// Chrome otherwise picks a wider glyph and the formula looks spaced out.
function fence(c: string, tall: boolean, at?: number) {
  return `<mo lspace="0" rspace="0"${tall ? '' : ' stretchy="false"'}${src({ a: at, b: at === undefined ? undefined : at + 1 })}>${esc(c)}</mo>`
}

// Where in the typed text this symbol came from – the answer field uses it to
// draw the caret and to turn a mouse click into a caret position.
function src(n: Src): string {
  return n.a === undefined || n.b === undefined ? '' : ` data-a="${n.a}" data-b="${n.b}"`
}

export function isTall(nodes: Node[]): boolean {
  return nodes.some((n) =>
    n.t === 'frac' || n.t === 'nary' ||
    (n.t === 'group' && isTall(n.body)) ||
    (n.t === 'script' && isTall([n.base])) ||
    (n.t === 'sqrt' && isTall(n.body)),
  )
}

function row(nodes: Node[]): string {
  if (nodes.length === 1) return seq(nodes)
  return `<mrow>${seq(nodes)}</mrow>`
}

// A + − ± at the start, or right after another operator (= −1/ε, (−b …), is a
// sign, not a binary operator: Word sets it tight to what follows.
const SIGNS = new Set(['+', '-', '−', '±', '∓'])
const RELATIONS = new Set(['=', '<', '>', '≤', '≥', '≠', '≈', '≡'])
function seq(nodes: Node[], afterOpen = true): string {
  return nodes.map((n, i) => {
    const prev = i === 0 ? null : nodes[i - 1]
    const sign = n.t === 'mo' && SIGNS.has(n.v) && (prev ? prev.t === 'mo' && !')]}⟩⌉⌋|'.includes(prev.v) : afterOpen)
    const out = sign ? node(n).replace('<mo', '<mo form="prefix"') : node(n)
    // Word builds ∑_i and then shows its operand as an empty box when a relation
    // follows (∑_i=1^n → ∑ ⬚ = 1^n); only that case, which Word showed
    const next = nodes[i + 1]
    const emptyOperand = n.t === 'nary' && !n.body && next?.t === 'mo' && RELATIONS.has(next.v)
    return emptyOperand ? out + '<mi class="ph">⬚</mi>' : out
  }).join('')
}

function node(n: Node): string {
  switch (n.t) {
    case 'mi':
      return UPRIGHT_GREEK.test(n.v) ? `<mi mathvariant="normal"${src(n)}>${esc(n.v)}</mi>` : `<mi${src(n)}>${esc(n.v)}</mi>`
    case 'mn':
      return `<mn${src(n)}>${esc(n.v)}</mn>`
    case 'fn':
      return `<mi${src(n)}>${esc(n.v)}</mi><mo>&#x2061;</mo>`
    case 'mo': {
      const v = n.v === '-' ? '−' : n.v === '*' ? '∗' : n.v
      if (n.tight) return `<mo lspace="0" rspace="0" stretchy="false"${src(n)}>${esc(v)}</mo>`
      const attr = v === '|' || v === '∣' ? ' stretchy="false"' : ''
      return `<mo${attr}${src(n)}>${esc(v)}</mo>`
    }
    case 'text':
      return `<mtext${src(n)}>${esc(n.v)}</mtext>`
    case 'unk':
      return `<mtext class="unk"${src(n)}>${esc(n.v)}</mtext>`
    case 'ph':
      return `<mi class="ph"${src(n)}>⬚</mi>`
    case 'sp':
      return `<mspace width="${n.w ?? 0.1667}em" height="0.7em" depth="0.2em"${src(n)}/>`
    case 'lit':
      // not built up yet: show the character exactly as typed
      if (Array.from(n.v).length > 1) return `<mtext${src(n)}>${esc(n.v)}</mtext>`
      return `<mo lspace="0" rspace="0" stretchy="false" largeop="false" movablelimits="false"${src(n)}>${esc(n.v)}</mo>`
    case 'group':
      {
      if (n.open === SO) return n.body.length ? seq(n.body) : node({ t: 'ph', a: (n.oa ?? -1) + 1, b: (n.oa ?? -1) + 1 })
      const tall = n.tall ?? isTall(n.body)
      return `<mrow>${fence(n.open, tall, n.oa)}${seq(n.body)}${n.close ? fence(n.close, tall, n.ca) : ''}</mrow>`
    }
    case 'frac':
      return `<mfrac${n.atop ? ' linethickness="0"' : ''}>${row(n.num)}${row(n.den)}</mfrac>`
    case 'script': {
      const b = node(n.base)
      if (n.over) {
        const base = `<mrow>${b}</mrow>`
        return n.sub && n.sup ? `<munderover>${base}${row(n.sub)}${row(n.sup)}</munderover>` : n.sub ? `<munder>${base}${row(n.sub)}</munder>` : `<mover>${base}${row(n.sup!)}</mover>`
      }
      if (n.sub && n.sup) return `<msubsup><mrow>${b}</mrow>${row(n.sub)}${row(n.sup)}</msubsup>`
      if (n.sub) return `<msub><mrow>${b}</mrow>${row(n.sub)}</msub>`
      return `<msup><mrow>${b}</mrow>${row(n.sup!)}</msup>`
    }
    case 'acc':
      if (n.acc === '̲') return `<munder><mrow>${node(n.base)}</mrow><mo>_</mo></munder>`
      // Not accent="true": Chrome then puts a bar or hat right on top of tall
      // letters (R̄ looked like a struck-out R). As a normal over-script it gets
      // a gap from the font, like in Word; the "acc" class keeps it full size.
      return `<mover><mrow>${node(n.base)}</mrow><mo class="acc"${src(n)}>${ACCENT_GLYPH[n.acc] ?? n.acc}</mo></mover>`
    case 'sqrt':
      // Not <msqrt>: the browser builds the radical sign from the math font's
      // glyph pieces, and with Cambria Math the top of the sign didn't meet the
      // bar (a step at the top). Here the sign is a stretched drawing and the
      // bar a border, both in styles.css (.rt), the same in every font.
      // The invisible zero-width "(" is a strut: like Word's √, the sign is never
      // lower than a bracket, so √n and √x are as tall as √h and reach below the line.
      if (n.op === '√') return `<mrow class="rt"><mrow class="rt-in">${STRUT}${seq(n.body)}</mrow></mrow>`
      return `<mroot>${row(n.body)}${n.deg ? row(n.deg) : `<mn>${n.op === '∛' ? 3 : 4}</mn>`}</mroot>`
    case 'nary': {
      const op = `<mo${src(n)}>${n.op}</mo>`
      let head: string
      const under = UNDEROVER.has(n.op)
      if (n.sub && n.sup) head = under ? `<munderover>${op}${row(n.sub)}${row(n.sup)}</munderover>` : `<msubsup>${op}${row(n.sub)}${row(n.sup)}</msubsup>`
      else if (n.sub) head = under ? `<munder>${op}${row(n.sub)}</munder>` : `<msub>${op}${row(n.sub)}</msub>`
      else if (n.sup) head = under ? `<mover>${op}${row(n.sup)}</mover>` : `<msup>${op}${row(n.sup)}</msup>`
      else head = op
      return head + (n.body ? seq(n.body, false) : '')
    }
  }
}

export function toMathML(nodes: Node[]): string {
  return `<math display="block">${nodes.length ? row(nodes) : ''}</math>`
}
