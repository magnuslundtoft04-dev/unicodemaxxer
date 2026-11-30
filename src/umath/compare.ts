// Two inputs count as the same if they build up to the same equation,
// no matter how they were typed (x_i^2 vs x^2_i, extra spaces, ▒ or not …).
//
// "typed" = a string as you would type it (x\bar=1/n …).
// "text"  = the answer field's content: typed through word.ts, with boxes.

import { SO, type Node } from './parse'
import { toMathML } from './render'
import { displayNodes, finalNodes, typeAll } from './word'

const CHAR_NORMALIZE: Record<string, string> = {
  '-': '−', '*': '∗', 'ϵ': 'ε', 'ϕ': 'φ', '∣': '|', "'": '′',
  // multiplication is officially * here; \cdot (⋅) and · count as the same
  '⋅': '∗', '·': '∗',
}

function ch(s: string) {
  return Array.from(s).map((c) => CHAR_NORMALIZE[c] ?? c).join('')
}

function seq(nodes: Node[] | undefined): string {
  return nodes ? nodes.map(key).join('') : ''
}

function key(n: Node): string {
  switch (n.t) {
    case 'mi':
    case 'mn':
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

/** Structure of what Word shows right now after typing this (for tests). */
export function canonicalLive(typed: string): string {
  return seq(displayNodes(typeAll(typed)))
}

/** The finished, built-up equation for something typed (the target). */
export function renderWord(typed: string): string {
  return toMathML(finalNodes(typeAll(typed)))
}

/** The answer field as Word shows it right now: not-yet-built parts as typed. */
export function renderLive(text: string): string {
  return toMathML(displayNodes(text))
}
