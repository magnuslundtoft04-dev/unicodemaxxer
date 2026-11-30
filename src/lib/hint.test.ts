import { describe, expect, it } from 'vitest'
import { hardestPart } from './hint'
import { FORMULAS } from '../data/formulas'

describe('race hint', () => {
  it('picks the hardest part, as typed', () => {
    expect(hardestPart('x\\bar=1/n \\sum_(i=1)^n x_i')).toBe('1/n \\sum_(i=1)^n x_i')
    expect(hardestPart('z=(x-\\mu)/\\sigma')).toBe('(x-\\mu)/\\sigma')
    expect(hardestPart('P(A\\bar)=1-P(A)')).toBe('P(A\\bar)')
    expect(hardestPart('x=(-b\\pm\\sqrt(b^2-4ac))/2a')).toBe('(-b\\pm\\sqrt(b^2-4ac))/2a')
  })
  it('gives a non-empty piece of the formula for every formula in the bank', () => {
    for (const f of FORMULAS) {
      const h = hardestPart(f.src)
      expect(h.length).toBeGreaterThan(0)
      expect(f.src.includes(h)).toBe(true)
    }
  })
})
