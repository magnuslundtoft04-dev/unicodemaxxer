import { describe, expect, it } from 'vitest'
import { DANISH, FORMULAS, notBasic, typingScore } from './formulas'
import { canonical, matches } from '../umath/compare'
import { typeAll } from '../umath/word'

describe('formula bank', () => {
  it('has formulas for every subject and level', () => {
    for (const s of ['stats', 'micro', 'macro']) for (const l of [1, 2, 3]) {
      expect(FORMULAS.filter((f) => f.subject === s && f.level === l).length).toBeGreaterThanOrEqual(10)
    }
  })

  it.each(FORMULAS.map((f) => [f.src, f]))('%s parses cleanly', (_src, f) => {
    const c = canonical(f.src)
    expect(c).not.toContain('□') // no empty slot
    expect(c).not.toContain('?\\') // no unknown control word
    expect(matches(typeAll(f.src), f.src)).toBe(true)
  })

  it.each(FORMULAS.map((f) => [f.src, f]))('%s actually trains something', (_src, f) => {
    // at least two Word tricks (fraction, script, root, sum, accent, \greek …)
    expect(typingScore(f.src)).toBeGreaterThanOrEqual(2)
  })

  it('writes multiplication as * (not \\cdot or \\times)', () => {
    for (const f of FORMULAS) expect(f.src).not.toMatch(/\\(cdot|times)(?![A-Za-z])/)
  })
  it('has no duplicates', () => {
    const keys = FORMULAS.map((f) => canonical(f.src))
    const dupes = keys.filter((k, i) => keys.indexOf(k) !== i)
    expect(dupes).toEqual([])
  })

  it('has a name for every formula', () => {
    for (const f of FORMULAS) expect(f.name.length).toBeGreaterThan(2)
  })

  it('keeps sums, roots and fractions in fractions out of basic', () => {
    expect(FORMULAS.filter((f) => f.level === 1 && notBasic(f.src)).map((f) => f.src)).toEqual([])
    expect(notBasic('SSE=\\sum_(i=1)^n e_i^2')).toBe(true)
    expect(notBasic('Z=(X-nP)/\\sqrt(nP(1-P))')).toBe(true)
    expect(notBasic('F=SSR/(SSE/(n-2))')).toBe(true)
    expect(notBasic('W/P=1/(1+m)')).toBe(false)
  })

  it('keeps second-semester statistics and \\lambda out of basic', () => {
    const stats = FORMULAS.filter((f) => f.subject === 'stats')
    const names = (re: RegExp) => stats.filter((f) => f.level === 1 && re.test(f.src)).map((f) => f.src)
    expect(names(/\\lambda(?![a-z])/)).toEqual([])
    for (const n of ['multiple regression model', 'durbin-watson statistic', 'holt, level', 'AR(1) model', 'logit']) {
      expect(stats.find((f) => f.name === n)?.level).toBeGreaterThan(1)
    }
    // the first semester is untouched: a plain formula can still be basic
    expect(stats.find((f) => f.name === 'complement rule')?.level).toBe(1)
  })

  it('has a Danish name for every formula (bank/da.txt)', () => {
    const missing = FORMULAS.filter((f) => !(f.name in DANISH)).map((f) => f.name)
    expect(missing).toEqual([])
  })

  it('has no Danish names for formulas that are gone', () => {
    const names = new Set(FORMULAS.map((f) => f.name))
    expect(Object.keys(DANISH).filter((n) => !names.has(n))).toEqual([])
  })
})
