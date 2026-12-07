import { describe, expect, it } from 'vitest'
import { climbPosition, formulaWeight, partialWeight, formulaNotations, formulaSequence, subjectFromHash, gradeAt, gradeIndex, hintDelay, ladderTotal, notationsPerMinute, TOP, validLevel, validSubject, validTime } from './util'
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
    expect(hintDelay(short)).toBe(20)
    expect(hintDelay(long)).toBeGreaterThan(80)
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

describe('notations per minute (result screen)', () => {
  const base = { solved: 3, skipped: 0, points: 100, chars: 40, seconds: 60 }
  it('is notations divided by the minutes used', () => {
    expect(notationsPerMinute({ ...base, notations: 12 })).toBe(12)
    expect(notationsPerMinute({ ...base, notations: 12, seconds: 120 })).toBe(6)
    expect(notationsPerMinute({ ...base, notations: 5, seconds: 30 })).toBe(10)
  })
  it('says nothing for a very short run, an old best without the count, or nothing solved', () => {
    expect(notationsPerMinute({ ...base, notations: 4, seconds: 5 })).toBeNull()
    expect(notationsPerMinute(base)).toBeNull()
    expect(notationsPerMinute({ ...base, notations: 0 })).toBeNull()
  })
  it('counts every bank formula as at least two notations', () => {
    for (const f of FORMULAS) expect(formulaNotations(f)).toBeGreaterThanOrEqual(2)
  })
})

describe('a subject in the address (#practice/makro)', () => {
  it('reads Danish and English names', () => {
    expect(subjectFromHash('#practice/makro')).toBe('macro')
    expect(subjectFromHash('#practice/Macro')).toBe('macro')
    expect(subjectFromHash('#practice/mikro')).toBe('micro')
    expect(subjectFromHash('#practice/stat')).toBe('stats')
    expect(subjectFromHash('#practice/makro%C3%B8konomi')).toBe('macro')
  })
  it('ignores anything else', () => {
    expect(subjectFromHash('#practice')).toBeNull()
    expect(subjectFromHash('#practice/kemi')).toBeNull()
    expect(subjectFromHash('#practice/toString')).toBeNull()
    expect(subjectFromHash('')).toBeNull()
  })
})

describe('gradeIndex', () => {
  it('is the last rung you have reached, and 12 only once reached', () => {
    expect(gradeIndex(0)).toBe(0)
    expect(gradeIndex(1.4)).toBe(1)
    expect(gradeIndex(1.99)).toBe(1)
    expect(gradeIndex(2)).toBe(2)
    expect(gradeIndex(TOP - 0.01)).toBe(TOP - 1)
    expect(gradeIndex(TOP)).toBe(TOP)
    expect(gradeAt(TOP - 0.01)).toBe(gradeAt(TOP - 1))
  })
})

describe('partialWeight', () => {
  const f = FORMULAS[0]
  it('grows with the right symbols but stays well under the whole formula', () => {
    expect(partialWeight(0, f)).toBe(0)
    expect(partialWeight(0.45, f)).toBeCloseTo(partialWeight(0.9, f) / 2)
    expect(partialWeight(0.9, f)).toBeLessThan(0.6 * formulaWeight(f))
    expect(partialWeight(1, f)).toBe(partialWeight(0.9, f))
  })
})

describe('the rung gate', () => {
  const total = ladderTotal('stats', 1, 60)
  it('typing alone never takes you over the next rung', () => {
    for (let solved = 0; solved < total; solved += total / 37) {
      const base = climbPosition(solved, 0, total)
      const typing = climbPosition(solved, total, total) // as if far more than a formula had been typed
      expect(Math.floor(typing + 1e-6)).toBe(Math.floor(base + 1e-6))
      expect(typing).toBeGreaterThanOrEqual(base)
    }
  })
  it('finishing the formula is what takes you over', () => {
    expect(gradeIndex(climbPosition(0.99 * total / 6, total, total))).toBe(0)
    expect(gradeIndex(climbPosition(1.01 * total / 6, 0, total))).toBe(1)
  })
})
