import { describe, expect, it } from 'vitest'
import { climbPosition, formulaSequence, gradeAt, hintDelay, ladderTotal, TOP, validLevel, validSubject, validTime } from './util'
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

describe('saved settings from an older version or a messed-up browser', () => {
  it('fall back to the defaults', () => {
    expect(validSubject('chemistry')).toBe('stats')
    expect(validSubject('macro')).toBe('macro')
    expect(validLevel(7)).toBe(1)
    expect(validLevel('2')).toBe(1)
    expect(validLevel(3)).toBe(3)
    expect(validTime('x')).toBe(60)
    expect(validTime(30)).toBe(60)
    expect(validTime(0)).toBe(0)
  })
  it('an empty pool never loops forever', () => {
    // @ts-expect-error: a subject that doesn't exist
    expect(formulaSequence('chemistry', 1, 1)).toEqual([])
  })
})
