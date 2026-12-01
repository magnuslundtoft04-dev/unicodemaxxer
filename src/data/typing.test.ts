// Every formula in the bank must be typeable in the ways people really type.
import { describe, expect, it } from 'vitest'
import { FORMULAS } from './formulas'
import { canonicalText, isDone, matches, renderLive } from '../umath/compare'
import { SC, SO } from '../umath/parse'
import { applyInput, backspace, buildAll, deleteForward, moveCaret, objectSpans, typeChar, type Edit } from '../umath/word'

// type key by key through the answer field's logic, like the browser does
function keys(typed: string, start: Edit = { s: '', p: 0 }): Edit {
  let e = start
  for (const ch of typed) {
    e = applyInput(e, e.s.slice(0, e.p) + ch + e.s.slice(e.p), e.p + 1)
    renderLive(e.s) // must never throw
  }
  return e
}

// what the answer field does with Backspace / Delete (Run.tsx): next to an
// object the key only selects it; otherwise the browser deletes a character
function press(e: Edit, key: 'Backspace' | 'Delete'): Edit {
  if (e.a !== undefined && e.a !== e.p) return deleteSelection(e)
  const r = key === 'Backspace' ? backspace(e) : deleteForward(e)
  if (r) return r
  if (key === 'Backspace') return applyInput(e, e.s.slice(0, e.p - 1) + e.s.slice(e.p), e.p - 1)
  return applyInput(e, e.s.slice(0, e.p) + e.s.slice(e.p + 1), e.p)
}

function deleteSelection(e: Edit): Edit {
  const lo = Math.min(e.a!, e.p)
  const hi = Math.max(e.a!, e.p)
  return applyInput({ s: e.s, p: hi }, e.s.slice(0, lo) + e.s.slice(hi), lo)
}

const balanced = (s: string) => {
  let d = 0
  for (const c of s) {
    if (c === SO) d++
    else if (c === SC && --d < 0) return false
  }
  return d === 0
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

  it('a wrong letter fixed with Backspace, at every position', () => {
    for (let k = 1; k < src.length; k++) {
      let e = keys(src.slice(0, k) + 'q')
      e = press(e, 'Backspace')
      e = keys(src.slice(k), e)
      expect(isDone(buildAll(e.s), src), `typo after ${src.slice(0, k)}`).toBe(true)
    }
  })

  it('a wrong operator (which builds up what is before it) fixed with Backspace', () => {
    for (let k = 1; k < src.length; k++) {
      // Word builds on the operator; what it built stays built after Backspace.
      // That still has to give the same formula wherever the result is whole.
      let e = keys(src.slice(0, k) + '=')
      e = press(e, 'Backspace')
      e = keys(src.slice(k), e)
      const out = buildAll(e.s)
      // a built thing never swallows what comes after it in Word either, so
      // only a clean break (after an operand that is complete) must match
      if (/[A-Za-z0-9)}\]]$/.test(src.slice(0, k)) && /^[-+=<>,)]/.test(src.slice(k))) {
        expect(isDone(out, src), `wrong operator after ${src.slice(0, k)}`).toBe(true)
      }
      expect(balanced(out)).toBe(true)
    }
  })

  it('every box emptied with Backspace shows ⬚, and typing it again gives the formula', () => {
    const full = buildAll(keys(src).s)
    for (let k = 0; k < full.length; k++) {
      if (full[k] !== SO) continue
      let end = k + 1
      for (let d = 1; d > 0; end++) d += full[end] === SO ? 1 : full[end] === SC ? -1 : 0
      end-- // the SC
      const inner = full.slice(k + 1, end)
      if (inner.includes(SO) || !inner) continue // boxes with boxes inside: their own boxes are tested
      let e: Edit = { s: full, p: end }
      // Backspace until the box is empty (a built bracket on the way is
      // selected first and then deleted as a whole, like Word)
      for (let n = 0; e.p > k + 1 && n < 200; n++) e = press(e, 'Backspace')
      expect(e.s.slice(k, k + 2), `emptied ${inner}`).toBe(SO + SC)
      expect(renderLive(e.s)).toContain('⬚')
      expect(isDone(e.s, src)).toBe(false)
      // Backspace in ⬚ does not delete ⬚: it selects the object around it
      const r = press(e, 'Backspace')
      expect(r.s).toBe(e.s)
      expect(r.a).toBeDefined()
      for (const ch of inner) e = typeChar(e, ch)
      expect(isDone(buildAll(e.s), src), `retyped ${inner}`).toBe(true)
    }
  })

  it('arrow keys go through every box and back, and every stop can be backspaced safely', () => {
    const full = buildAll(keys(src).s)
    const stops = [0]
    for (let p = 0, n = 0; p < full.length && n < 10000; n++) stops.push((p = moveCaret(full, p, 1)))
    expect(stops[stops.length - 1]).toBe(full.length)
    const back = [full.length]
    for (let p = full.length, n = 0; p > 0 && n < 10000; n++) back.push((p = moveCaret(full, p, -1)))
    expect(back.reverse()).toEqual(stops)
    for (const p of stops) {
      for (const key of ['Backspace', 'Delete'] as const) {
        let e = press({ s: full, p }, key)
        if (e.a !== undefined) {
          // a whole object selected: one of the objects in the text
          expect(objectSpans(full).some((o) => o.a === Math.min(e.a!, e.p) && o.b === Math.max(e.a!, e.p))).toBe(true)
          e = press(e, key)
        }
        expect(balanced(e.s)).toBe(true)
        renderLive(e.s) // never throws
        canonicalText(e.s)
      }
    }
  })

  it('is never counted as solved before it is all typed', () => {
    for (let k = 1; k < src.length; k++) {
      expect(isDone(keys(src.slice(0, k)).s, src), `solved early at ${src.slice(0, k)}`).toBe(false)
    }
  })

  it('editing the finished formula: a letter or an operator typed and backspaced anywhere changes nothing', () => {
    const full = buildAll(keys(src).s)
    for (let p = 0, n = 0; n < 2000; n++) {
      // ('=' not '+': -+ and +- are Word's autocorrect for ∓ and ±, <= is ≤)
      for (const ch of ['q', '=']) {
        if (ch === '=' && '<>'.includes(full[p - 1] ?? '')) continue
        let e = typeChar({ s: full, p }, ch)
        e = press(e, 'Backspace')
        expect(canonicalText(e.s), `${ch} at ${p}`).toBe(canonicalText(full))
        expect(isDone(e.s, src), `${ch} at ${p}`).toBe(true)
      }
      if (p >= full.length) break
      p = moveCaret(full, p, 1)
    }
  })

  it('typing over a selected object replaces it', () => {
    const full = buildAll(keys(src).s)
    for (const o of objectSpans(full)) {
      // select the object (as Backspace at its end does), then type over it
      const e = applyInput({ s: full, p: o.b, a: o.a }, full.slice(0, o.a) + 'q' + full.slice(o.b), o.a + 1)
      expect(balanced(e.s)).toBe(true)
      expect(e.s).toBe(full.slice(0, o.a) + 'q' + full.slice(o.b))
      renderLive(e.s)
    }
  })

  it('pasted in one go (Ctrl+V) and then Enter', () => {
    const e = applyInput({ s: '', p: 0 }, src, src.length)
    expect(isDone(buildAll(e.s), src)).toBe(true)
  })
})