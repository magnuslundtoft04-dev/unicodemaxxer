// Two inputs count as the same if they build up to the same equation,
// no matter how they were typed (x_i^2 vs x^2_i, extra spaces, ▒ or not …).

import type { Node } from './parse'
import { toMathML } from './render'
import { displayNodes, finalNodes, type Mode } from './word'

const CHAR_NORMALIZE: Record<string, string> = {
  '-': '−', '*': '∗', '·': '⋅', 'ϵ': 'ε', 'ϕ': 'φ', '∣': '|', "'": '′',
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
    case 'lit':
      return `L${n.v}`
    case 'group':
      return `${n.open}${seq(n.body)}${n.close}`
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

export function canonical(input: string, mode: Mode = 'consume'): string {
  return seq(finalNodes(input, mode))
}

export function matches(userInput: string, target: string): boolean {
  if (!userInput.trim()) return false
  const t = canonical(target)
  return canonical(userInput, 'consume') === t || canonical(userInput, 'keep') === t
}

/** Structure of what Word shows right now (for tests). */
export function canonicalLive(input: string, mode: Mode = 'consume'): string {
  return seq(displayNodes(input, mode))
}

/** The finished, built-up equation. */
export function renderWord(input: string): string {
  return toMathML(finalNodes(input, 'consume'))
}

/**
 * What Word would show right now while you type – parts that have not been
 * built up yet are shown as typed. If only the lenient reading (extra space
 * after a control word) matches the target, show that one.
 */
export function renderLive(userInput: string, target?: string): string {
  let mode: Mode = 'consume'
  if (target) {
    const t = canonical(target)
    if (canonical(userInput, 'consume') !== t && canonical(userInput, 'keep') === t) mode = 'keep'
  }
  return toMathML(displayNodes(userInput, mode))
}
