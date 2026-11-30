import { describe, expect, it } from 'vitest'
import { CHEATSHEET, cheatFor } from './cheatsheet'
import { FORMULAS, SUBJECTS } from './formulas'
import { canonical, matches, renderWord } from '../umath/compare'
import { typeAll } from '../umath/word'

describe('how to type table', () => {
  it.each(CHEATSHEET.map((r) => [r.src]))('%s parses cleanly', (src) => {
    const c = canonical(src)
    expect(c).not.toContain('□') // no empty slot
    expect(c).not.toContain('?\\') // no unknown control word
    expect(renderWord(src)).not.toContain('class="unk"')
    expect(matches(typeAll(src), src)).toBe(true)
  })

  it('has every note in both languages', () => {
    for (const r of CHEATSHEET) expect(!!r.en).toBe(!!r.da)
  })

  it('has no row twice', () => {
    const srcs = CHEATSHEET.map((r) => r.src)
    expect(srcs.filter((s, i) => srcs.indexOf(s) !== i)).toEqual([])
  })

  it('has no row that no formula needs', () => {
    expect(CHEATSHEET.filter((r) => !FORMULAS.some((f) => r.when.test(f.src))).map((r) => r.src)).toEqual([])
  })

  it('shows every row once per subject that uses it', () => {
    for (const s of SUBJECTS) {
      const shown = Object.values(cheatFor(s)).flat()
      expect(new Set(shown).size).toBe(shown.length)
      expect(cheatFor(s)[1].length).toBeGreaterThan(0) // basic always has something
    }
  })
})
