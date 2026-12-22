import { describe, expect, it } from 'vitest'
import { CHEATSHEET, cheatFor, LATEXSHEET } from './cheatsheet'
import { FORMULAS, SUBJECTS } from './formulas'
import { canonical, latexOf, matches, renderWord } from '../umath/compare'
import { parseLatex } from '../umath/latex'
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

describe('the same table for LaTeX', () => {
  it.each(LATEXSHEET.map((r) => [r.src]))('%s compiles', (src) => {
    expect(parseLatex(src)).toMatchObject({ problems: [], open: false, comment: false })
  })

  it('has every note in both languages, no row twice, none that no formula needs', () => {
    for (const r of LATEXSHEET) expect(!!r.en).toBe(!!r.da)
    expect(new Set(LATEXSHEET.map((r) => r.src)).size).toBe(LATEXSHEET.length)
    expect(LATEXSHEET.filter((r) => !FORMULAS.some((f) => r.when.test(latexOf(f.src)))).map((r) => r.src)).toEqual([])
    for (const s of SUBJECTS) expect(cheatFor(s, 'latex')[1].length).toBeGreaterThan(0)
  })

  it('explains every command the answers use', () => {
    const shown = new Set(LATEXSHEET.flatMap((r) => (r.src + ' ' + r.en).match(/\\(?:[A-Za-z]+|.)/g) ?? []))
    const greek = /^\\(alpha|beta|gamma|delta|varepsilon|epsilon|theta|lambda|mu|nu|xi|pi|rho|sigma|tau|phi|chi|omega|eta|Delta|Pi|Gamma|Sigma|Omega)$/
    const used = new Set(FORMULAS.flatMap((f) => latexOf(f.src).match(/\\(?:[A-Za-z]+|.)/g) ?? []))
    expect([...used].filter((c) => !shown.has(c) && !greek.test(c))).toEqual([])
  })
})
