import { describe, expect, it } from 'vitest'
import { climbPosition, gradeAt, hintDelay, ladderTotal, TOP } from './util'
import { FORMULAS } from '../data/formulas'

describe('race ladder', () => {
  const total = ladderTotal('stats', 1, 60)
  it('only a finished formula reaches 12', () => {
    expect(climbPosition(0, total * 2, total)).toBeLessThan(TOP) // lots of half-typed progress: still below 12
    expect(climbPosition(total * 0.95, total * 0.5, total)).toBeLessThan(TOP)
    expect(climbPosition(total, 0, total)).toBe(TOP)
  })
  it('slows down from 10 upwards and never jumps backwards', () => {
    let prev = 0
    for (let w = 0; w < total; w += total / 200) {
      const p = climbPosition(0, w, total)
      expect(p).toBeGreaterThanOrEqual(prev)
      prev = p
    }
    expect(gradeAt(climbPosition(0, total * 0.999, total))).not.toBe('12')
  })
  it('needs about 20 % more than the first version to reach 12', () => {
    const pool = FORMULAS.filter((f) => f.subject === 'stats' && f.level === 1)
    const avg = pool.reduce((a, f) => a + f.src.replace(/\s/g, '').length, 0) / pool.length
    expect(total / avg).toBeCloseTo(4 * 1.2, 0)
  })
  it('gives long formulas more time before the hint', () => {
    const short = FORMULAS.find((f) => f.src.length < 14)!
    const long = FORMULAS.reduce((a, f) => (f.src.length > a.src.length ? f : a))
    expect(hintDelay(short)).toBe(10)
    expect(hintDelay(long)).toBeGreaterThan(40)
  })
})
