// Two inputs count as the same if they build up to the same equation,
// no matter how they were typed (x_i^2 vs x^2_i, extra spaces, ▒ or not …).
//
// "typed" = a string as you would type it (x\bar=1/n …).
// "text"  = the answer field's content: typed through word.ts, with boxes.

import { SO, type Node } from './parse'
import { toMathML } from './render'
import { displayNodes, finalNodes, typeAll } from './word'

const CHAR_NORMALIZE: Record<string, string> = {
  // (ϵ \epsilon and ε \varepsilon are NOT the same: you type the one you see)
  '-': '−', '*': '∗', 'ϕ': 'φ', '∣': '|', "'": '′',
  // multiplication is officially * here; \cdot (⋅), · and \times (×) count as the same
  '⋅': '∗', '·': '∗', '×': '∗',
  // characters that look exactly like the Greek letter
  '∆': 'Δ', 'µ': 'μ', 'Ω': 'Ω',
}

function ch(s: string) {
  return Array.from(s).map((c) => CHAR_NORMALIZE[c] ?? c).join('')
}

function seq(nodes: Node[] | undefined): string {
  return nodes ? nodes.map(key).join('') : ''
}

function key(n: Node): string {
  switch (n.t) {
    case 'mn':
      // 0,25 is 0.25 (a Danish Word writes the decimal comma); and 1,1 stays
      // the same as 1, 1 – a space is only looks
      return ch(n.v.replace(/\.(?=[0-9])/g, ','))
    case 'mi':
    case 'mo':
      return ch(n.v)
    case 'fn':
      return `\\${n.v} `
    case 'text':
      return `"${n.v}"`
    case 'unk':
      return `?${n.v}?`
    case 'ph':
      return '□'
    case 'sp':
      return ''
    case 'lit':
      return `L${n.v}`
    case 'group':
      return n.open === SO ? seq(n.body) : `${n.open}${seq(n.body)}${n.close}`
    case 'frac':
      return `${n.atop ? 'A' : 'F'}{${seq(n.num)}}{${seq(n.den)}}`
    case 'script':
      return `S{${key(n.base)}}{${seq(n.sub)}}{${seq(n.sup)}}`
    case 'acc':
      return `C{${key(n.base)}}{${n.acc === '̄' ? '̅' : n.acc}}`
    case 'sqrt':
      return `R${n.op}{${seq(n.body)}}`
    case 'nary':
      // the body of a big operator is just whatever follows it
      return `N${n.op}{${seq(n.sub)}}{${seq(n.sup)}}${seq(n.body)}`
  }
}

/** Structure of the finished equation for something typed. */
export function canonical(typed: string): string {
  return seq(finalNodes(typeAll(typed)))
}

/** Structure of the finished equation in the answer field. */
export function canonicalText(text: string): string {
  return seq(finalNodes(text))
}

/** Does the answer field hold the target formula (typed the Word way)? */
export function matches(text: string, targetTyped: string): boolean {
  if (!text.trim()) return false
  return canonicalText(text) === canonical(targetTyped)
}

/**
 * Is the answer done? Only when the field looks exactly like the target – all
 * of it built up, as Word shows it. "1/n" still as text, an unfinished \mu or
 * an empty box is not done yet (press space, an operator, or Enter).
 */
export function isDone(text: string, targetTyped: string): boolean {
  if (!text.trim()) return false
  return seq(displayNodes(text)) === canonical(targetTyped)
}

// The symbols of an equation in reading order (brackets left out, since Word
// drops some of them when it builds), for measuring progress.
function leaves(nodes: Node[] | undefined, out: string[] = []): string[] {
  for (const n of nodes ?? []) {
    switch (n.t) {
      case 'mi': case 'mn': case 'mo': case 'fn': case 'text': case 'unk':
        out.push(ch(n.v)); break
      case 'group': leaves(n.body, out); break
      case 'frac': leaves(n.num, out); leaves(n.den, out); break
      case 'script': leaves([n.base], out); leaves(n.sub, out); leaves(n.sup, out); break
      case 'acc': leaves([n.base], out); out.push(n.acc); break
      case 'sqrt': out.push('√'); leaves(n.body, out); break
      case 'nary': out.push(n.op); leaves(n.sub, out); leaves(n.sup, out); leaves(n.body, out); break
    }
  }
  return out
}

/**
 * How much of the target is right so far, 0 … 1, for the race ladder: how
 * many of the target's symbols, in reading order, the answer already has.
 * Capped below 1 – only a done answer counts fully.
 */
export function partialMatch(text: string, targetTyped: string): number {
  if (!text.trim()) return 0
  if (isDone(text, targetTyped)) return 1
  const t = leaves(finalNodes(typeAll(targetTyped)))
  const u = leaves(finalNodes(text))
  let k = 0
  while (k < t.length && k < u.length && t[k] === u[k]) k++
  return Math.min(0.9, (0.9 * k) / Math.max(1, t.length))
}

/** Structure of what Word shows right now after typing this (for tests). */
export function canonicalLive(typed: string): string {
  return seq(displayNodes(typeAll(typed)))
}

/** Structure of what the answer field shows right now (for tests). */
export function canonicalLiveText(text: string): string {
  return seq(displayNodes(text))
}

/** The finished, built-up equation for something typed (the target). */
export function renderWord(typed: string): string {
  return toMathML(finalNodes(typeAll(typed)))
}

/** The answer field as Word shows it right now: not-yet-built parts as typed. */
export function renderLive(text: string): string {
  return toMathML(displayNodes(text))
}
