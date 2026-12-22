// Random formulas for the tests: what the bank could hold, in every mix.
import type { Node } from './parse'

export function randomFormula(rand: () => number, depth = 2): Node[] {
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)]
  const letter = (): Node => ({ t: 'mi', v: pick([...'xyzabnpstkXYZ', 'α', 'β', 'μ', 'σ', 'χ', 'Δ', 'ε', 'θ']) })
  const number = (): Node => ({ t: 'mn', v: pick(['1', '2', '3', '10', '12']) })
  const letters = (): Node => ({ t: 'mi', v: pick([...'xyzabnpst', 'α', 'β', 'μ', 'σ']) })
  const op = (): Node => ({ t: 'mo', v: pick(['+', '-', '=', '±', '≤', '*']) })
  const accent = (): Node => ({ t: 'acc', base: letters(), acc: pick(['̅', '̂']) })
  const brackets = (d: number): Node => ({ t: 'group', open: '(', close: ')', body: sum(d - 1) })
  const small = (): Node[] => pick([() => [letters()], () => [number()], () => [letters(), { t: 'mo', v: '-' } as Node, number()], () => [accent()]])()
  const base = (d: number): Node => pick([letters, letters, accent, () => (d > 0 ? brackets(d) : letters())])()
  const operand = (d: number): Node => {
    const r = rand()
    if (d <= 0 || r < 0.3) return pick([letter, letter, number, accent])()
    if (r < 0.55) {
      const both = rand()
      return { t: 'script', base: base(d - 1), ...(both < 0.7 ? { sub: small() } : {}), ...(both > 0.4 ? { sup: small() } : {}) }
    }
    if (r < 0.75) return { t: 'frac', num: sum(d - 1), den: sum(d - 1) }
    if (r < 0.85) return { t: 'sqrt', op: '√', body: sum(d - 1) }
    return brackets(d)
  }
  const product = (d: number): Node[] => {
    const out: Node[] = []
    if (d > 1 && rand() < 0.1) out.push({ t: 'nary', op: '∑', sub: [letters(), { t: 'mo', v: '=' }, number()], sup: [letters()] })
    const n = 1 + Math.floor(rand() * 3)
    for (let i = 0; i < n; i++) {
      const o = operand(d)
      // two numbers in a row (or a digit after x_1) would be one number
      if (o.t === 'mn' && out.length) continue
      out.push(o)
    }
    return out
  }
  function sum(d: number): Node[] {
    const out = product(d)
    while (rand() < 0.4) out.push(op(), ...product(d))
    return out
  }
  return sum(depth)
}
