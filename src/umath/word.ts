// What a Word equation looks like while you type it, keystroke by keystroke.
//
// Word does not build a formula up as you go. It waits for a key that ends
// an expression (formula autobuildup):
//   - space, + − = < > and closing brackets ) ] } ⟩ |
//   - "/" (builds what is before it, so x_i/ shows x_i built)
// Until then 1/n is shown as the characters 1/n.
//
// The space that triggers a build-up is eaten. So in `MU_x /MU_y` the space
// is gone by the time you type "/", and the numerator is still MU_x.
// A space with nothing to build stays, and separates (a b/c = a·b/c).
//
// A closing bracket builds only what is inside it: √(a^2-b^2) shows a², b²
// but the √ waits for the next space or operator.
//
// Control words: \alpha turns into α as soon as you type a key that is not a
// letter. If that key is a space Word eats it, and it does NOT also build up
// – that takes a second space (`x^\alpha  y`). People often type just one,
// so `keep` mode reads that space as a normal one; the matcher tries both.
//
// Reference: Murray Sargent's autobuildup code (MurrayIII/UnicodeMathML,
// checkAutoBuildUp/checkBrackets), which mirrors Word.

import { ASCII_AUTOCORRECT, CONTROL_WORDS } from './controlWords'
import { hasPlaceholder, parseUnits, type Node, type Unit } from './parse'

export type Mode = 'consume' | 'keep'

const TRIGGERS = new Set(['+', '-', '−', '=', '<', '>', ')', ']', '}', '⟩', '|'])
const OPEN = new Set(['(', '[', '{', '⟨'])
const CLOSE = new Set([')', ']', '}', '⟩'])
// Anything that makes a build-up worth doing.
const BUILDS = new Set(['_', '^', '/', '¦', '▒', '√', '∛', '∜', '∑', '∏', '∐', '∫', '∬', '∭', '∮', '⋃', '⋂', ...CLOSE])

function autocorrectAscii(s: string) {
  for (const [from, to] of ASCII_AUTOCORRECT) s = s.split(from).join(to)
  return s
}

// Put whole words back as plain text so they keep merging with what follows.
function toUnit(n: Node): Unit {
  if (n.t === 'mi' || n.t === 'mn' || n.t === 'mo' || n.t === 'fn' || n.t === 'unk') return n.v
  return n
}

/**
 * Build up the part of `out` that Word would build: everything after the last
 * bracket that is still open. Returns whether anything was built.
 */
function buildUp(out: Unit[], force = false): boolean {
  let start = 0
  if (!force) {
    let depth = 0
    for (let k = out.length - 1; k >= 0; k--) {
      const u = out[k]
      if (typeof u !== 'string') continue
      if (CLOSE.has(u)) depth++
      else if (OPEN.has(u)) {
        if (depth === 0) { start = k + 1; break }
        depth--
      }
    }
  }
  const region = out.slice(start)
  if (!region.some((u) => typeof u === 'string' && BUILDS.has(u))) return false
  const nodes = parseUnits(region)
  if (!force && hasPlaceholder(nodes)) return false // half-typed, e.g. "a/" – wait
  out.splice(start, region.length, ...nodes.map(toUnit))
  return true
}

function lastIsClose(out: Unit[]) {
  const u = out[out.length - 1]
  if (u === undefined) return false
  if (typeof u === 'string') return CLOSE.has(u)
  return u.t === 'group' && !!u.close
}

/** Replay the typing. The result is what Word shows right now. */
export function typeLikeWord(input: string, mode: Mode = 'consume'): Unit[] {
  const chars = Array.from(autocorrectAscii(input))
  const out: Unit[] = []
  let inText = false

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]

    if (inText || ch === '"') {
      out.push(ch)
      if (ch === '"') inText = !inText
      continue
    }

    if (ch === '\\') {
      let j = i + 1
      let word = ''
      while (j < chars.length && /[A-Za-z]/.test(chars[j])) word += chars[j++]
      if (j === chars.length) {
        // still typing it – Word shows the backslash and the letters
        out.push({ t: 'lit', v: '\\' + word })
        break
      }
      const sym = CONTROL_WORDS[word]
      if (sym === undefined) {
        out.push('\\' + word) // unknown: stays as text, next key acts normally
        i = j - 1
        continue
      }
      out.push(...Array.from(sym))
      if (chars[j] === ' ' && mode === 'consume') i = j // Word eats this space
      else i = j - 1
      continue
    }

    if (ch === ' ') {
      if (!buildUp(out)) out.push(ch)
      continue
    }
    if (TRIGGERS.has(ch) || (ch === '/' && !lastIsClose(out))) buildUp(out)
    out.push(ch)
  }
  return out
}

/** What Word shows right now – unbuilt parts appear as typed. */
export function displayNodes(input: string, mode: Mode = 'consume'): Node[] {
  return parseUnits(typeLikeWord(input, mode), true)
}

/** The finished equation: as if you pressed space at the end. */
export function finalNodes(input: string, mode: Mode = 'consume'): Node[] {
  const out = typeLikeWord(input + ' ', mode)
  buildUp(out, true)
  return parseUnits(out)
}
