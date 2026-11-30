import { describe, expect, it } from 'vitest'
import { CHEATSHEET } from './cheatsheet'
import { canonical, matches, renderWord } from '../umath/compare'
import { typeAll } from '../umath/word'

const rows = CHEATSHEET.flatMap((s) => s.rows)

describe('how to type table', () => {
  it.each(rows.map((r) => [r.src]))('%s parses cleanly', (src) => {
    const c = canonical(src)
    expect(c).not.toContain('□') // no empty slot
    expect(c).not.toContain('?\\') // no unknown control word
    expect(renderWord(src)).not.toContain('class="unk"')
    expect(matches(typeAll(src), src)).toBe(true)
  })

  it('has every note in both languages', () => {
    for (const r of rows) expect(!!r.en).toBe(!!r.da)
    for (const s of CHEATSHEET) expect(s.en && s.da).toBeTruthy()
  })

  it('has no row twice', () => {
    const srcs = rows.map((r) => r.src)
    expect(srcs.filter((s, i) => srcs.indexOf(s) !== i)).toEqual([])
  })
})
