// Every formula in the bank must be typeable in the ways people really type.
import { describe, expect, it } from 'vitest'
import { FORMULAS } from './formulas'
import { isDone, matches, renderLive } from '../umath/compare'
import { applyInput, backspace, buildAll, typeChar, type Edit } from '../umath/word'

// type key by key through the answer field's logic, like the browser does
function keys(typed: string, start: Edit = { s: '', p: 0 }): Edit {
  let e = start
  for (const ch of typed) {
    e = applyInput(e, e.s.slice(0, e.p) + ch + e.s.slice(e.p), e.p + 1)
    renderLive(e.s) // must never throw
  }
  return e
}

function press(e: Edit, key: 'Backspace'): Edit {
  if (key === 'Backspace') return backspace(e) ?? applyInput(e, e.s.slice(0, e.p - 1) + e.s.slice(e.p), e.p - 1)
  return e
}

describe.each(FORMULAS.map((f) => [f.src, f]))('%s', (src) => {
  it('typed exactly', () => {
    expect(matches(keys(src).s, src)).toBe(true)
  })

  it('with a space after = + − and ,', () => {
    expect(matches(keys(src.replace(/([=+,]|-(?!>))/g, '$1 ')).s, src)).toBe(true)
  })

  it('with a typo fixed by backspace halfway', () => {
    const half = Math.floor(src.length / 2)
    let e = keys(src.slice(0, half) + 'q')
    e = press(e, 'Backspace')
    e = keys(src.slice(half), e)
    expect(matches(e.s, src)).toBe(true)
  })

  it('is done after Enter (everything built, looks exactly like the target)', () => {
    expect(isDone(buildAll(keys(src).s), src)).toBe(true)
  })

  it('is done after typing it and then spaces until it is built', () => {
    let e = keys(src)
    for (let k = 0; k < 3 && !isDone(e.s, src); k++) e = typeChar(e, ' ')
    expect(isDone(e.s, src)).toBe(true)
  })

  it('with a space at the end', () => {
    expect(matches(typeChar(keys(src), ' ').s, src)).toBe(true)
  })
})
