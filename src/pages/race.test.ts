// Rooms are public: whatever arrives must be cleaned before the race uses it.
import { describe, expect, it } from 'vitest'
import { cleanMsg } from './Race'
import { TOP } from '../lib/util'

describe('cleanMsg', () => {
  it('passes good messages through', () => {
    expect(cleanMsg({ type: 'hello', name: 'anna' })).toEqual({ type: 'hello', name: 'anna' })
    expect(cleanMsg({ type: 'progress', pos: 2.5, hops: 3 })).toEqual({ type: 'progress', pos: 2.5, hops: 3 })
    const lobby = cleanMsg({ type: 'lobby', players: { a: { name: 'anna', order: 0, pos: 0, hops: 0, look: 'suit' } }, settings: { subject: 'micro', level: 2, duration: 120 } })
    expect(lobby).toEqual({ type: 'lobby', players: { a: { name: 'anna', order: 0, pos: 0, hops: 0, look: 'suit', gone: undefined } }, settings: { subject: 'micro', level: 2, duration: 120, format: 'word' } })
    // a room that types LaTeX; anything else (or an older version that sends nothing) is Word
    const latex = cleanMsg({ type: 'lobby', players: {}, settings: { subject: 'micro', level: 2, duration: 120, format: 'latex' } })
    expect(latex).toMatchObject({ settings: { format: 'latex' } })
  })

  it('drops what is not a message', () => {
    for (const m of [null, 'x', 42, [], {}, { type: 'nope' }, { type: '__proto__' }, { type: 'hello', name: {} }, { type: 'hello', name: '   ' },
      { type: 'lobby', players: null, settings: {} }, { type: 'scores', players: 'boom' }, { type: 'end', players: [1], end: { reason: 'time' } },
      { type: 'end', players: {}, end: { reason: 'hack' } }])
      expect(cleanMsg(m)).toBeNull()
  })

  it('clamps numbers and cuts names', () => {
    expect(cleanMsg({ type: 'progress', pos: 99, hops: -4 })).toEqual({ type: 'progress', pos: TOP, hops: 0 })
    expect(cleanMsg({ type: 'progress', pos: 'Infinity', hops: NaN })).toEqual({ type: 'progress', pos: 0, hops: 0 })
    expect(cleanMsg({ type: 'hello', name: 'x'.repeat(500) })).toEqual({ type: 'hello', name: 'x'.repeat(20) })
    const s = cleanMsg({ type: 'scores', players: { a: { name: '<img src=x onerror=alert(1)>', pos: NaN, look: 'cape' }, b: { pos: 3 } } })
    expect(s).toEqual({ type: 'scores', players: { a: { name: '<img src=x onerror=a', order: 0, pos: 0, hops: 0, look: undefined, gone: undefined } } })
  })

  it('falls back to sane settings', () => {
    const m = cleanMsg({ type: 'start', players: {}, settings: { subject: 'chem', level: 9, duration: 'x', format: 'pdf' }, seed: 'NaN' })
    expect(m).toEqual({ type: 'start', players: {}, settings: { subject: 'stats', level: 1, duration: 60, format: 'word' }, seed: 0 })
  })

  it('never lets in more than ten players', () => {
    const players = Object.fromEntries(Array.from({ length: 50 }, (_, i) => ['p' + i, { name: 'p' + i }]))
    const m = cleanMsg({ type: 'scores', players })
    expect(m && m.type === 'scores' && Object.keys(m.players).length).toBe(10)
  })
})
