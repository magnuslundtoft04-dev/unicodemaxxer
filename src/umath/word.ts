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
import { hasPlaceholder, parseUnits, type Ch, type Node, type Unit } from './parse'

export type Mode = 'consume' | 'keep'

const TRIGGERS = new Set(['+', '-', '−', '=', '<', '>', ')', ']', '}', '⟩', '|'])
const OPEN = new Set(['(', '[', '{', '⟨'])
const CLOSE = new Set([')', ']', '}', '⟩'])
// Anything that makes a build-up worth doing.
const BUILDS = new Set(['_', '^', '/', '¦', '▒', '√', '∛', '∜', '∑', '∏', '∐', '∫', '∬', '∭', '∮', '⋃', '⋂', ...CLOSE])
// Typed then followed by a space, these build at once with an empty box (a/ → a over ⬚).
const EAGER = new Set(['/', '_', '^'])

const isCh = (u: Unit | undefined): u is Ch => !!u && 'c' in u

// Put plain letters, digits and operators back as typed characters so they keep
// merging with what follows; built-up pieces (fractions, scripts …) stay whole.
function toUnit(n: Node): Unit {
  if ((n.t === 'mi' || n.t === 'mn' || n.t === 'mo' || n.t === 'fn' || n.t === 'unk') && n.a !== undefined && n.b !== undefined) {
    return { c: n.v, a: n.a, b: n.b }
  }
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
      if (!isCh(u)) continue
      if (CLOSE.has(u.c)) depth++
      else if (OPEN.has(u.c)) {
        if (depth === 0) { start = k + 1; break }
        depth--
      }
    }
  }
  const region = out.slice(start)
  if (!region.some((u) => isCh(u) && BUILDS.has(u.c))) return false
  const nodes = parseUnits(region)
  if (!force && hasPlaceholder(nodes)) return false // half-typed, e.g. "√" – wait
  out.splice(start, region.length, ...nodes.map(toUnit))
  return true
}

function lastIsClose(out: Unit[]) {
  const u = out[out.length - 1]
  if (u === undefined) return false
  if (isCh(u)) return CLOSE.has(u.c)
  return u.t === 'group' && !!u.close
}

/** Replay the typing. The result is what Word shows right now. */
export function typeLikeWord(input: string, mode: Mode = 'consume'): Unit[] {
  const chars = Array.from(input)
  const out: Unit[] = []
  let inText = false

  const push = (c: string, a: number, b = a + 1) => {
    // Word's ASCII autocorrect: <= → ≤, -> → →, ... → …
    const prev = out[out.length - 1]
    if (isCh(prev)) {
      for (const [from, to] of ASCII_AUTOCORRECT) {
        if (from.length === 2 && prev.c + c === from) { out[out.length - 1] = { c: to, a: prev.a, b }; return }
      }
      const prev2 = out[out.length - 2]
      if (c === '.' && prev.c === '.' && isCh(prev2) && prev2.c === '.') { out.splice(-2, 2, { c: '…', a: prev2.a, b }); return }
    }
    out.push({ c, a, b })
  }

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]

    if (inText || ch === '"') {
      push(ch, i)
      if (ch === '"') inText = !inText
      continue
    }

    if (ch === '\\') {
      let j = i + 1
      let word = ''
      while (j < chars.length && /[A-Za-z]/.test(chars[j])) word += chars[j++]
      if (j === chars.length) {
        // still typing it – Word shows the backslash and the letters
        out.push({ t: 'lit', v: '\\' + word, a: i, b: j })
        break
      }
      const sym = CONTROL_WORDS[word]
      if (sym === undefined) {
        out.push({ c: '\\' + word, a: i, b: j }) // unknown: stays as text, next key acts normally
        i = j - 1
        continue
      }
      if (chars[j] === ' ' && mode === 'consume') {
        out.push({ c: sym, a: i, b: j + 1 }) // Word eats this space
        i = j
      } else {
        out.push({ c: sym, a: i, b: j })
        i = j - 1
      }
      continue
    }

    if (ch === ' ') {
      if (buildUp(out)) continue
      const last = out[out.length - 1]
      if (isCh(last) && EAGER.has(last.c) && !last.eager) {
        out[out.length - 1] = { ...last, b: i + 1, eager: true }
        continue
      }
      push(ch, i)
      continue
    }
    if (TRIGGERS.has(ch) || (ch === '/' && !lastIsClose(out))) buildUp(out)
    push(ch, i)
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
