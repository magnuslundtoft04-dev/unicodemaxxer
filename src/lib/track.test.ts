import { afterEach, describe, expect, it, vi } from 'vitest'
import { roundKey, track, trackReturn } from './track'

const counted: string[] = []
const mem = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) })
vi.stubGlobal('window', { goatcounter: { count: (o: { path: string }) => counted.push(o.path) } })

afterEach(() => { counted.length = 0; mem.clear() })

describe('track', () => {
  it('sends an event path', () => {
    track('race-create')
    expect(counted).toEqual(['race-create'])
  })
  it('never throws without goatcounter', () => {
    vi.stubGlobal('window', {})
    expect(() => track('x')).not.toThrow()
    vi.stubGlobal('window', { goatcounter: { count: (o: { path: string }) => counted.push(o.path) } })
  })
  it('names rounds by subject, level and time', () => {
    expect(roundKey('stats', 2, 60)).toBe('stats/2/60')
    expect(roundKey('micro', 1, 0)).toBe('micro/1/zen')
  })
  it('counts a return once a day, only for players who came before', () => {
    trackReturn(new Date('2026-12-01T10:00:00Z'))
    expect(counted).toEqual([]) // first visit
    trackReturn(new Date('2026-12-01T18:00:00Z'))
    expect(counted).toEqual([]) // same day
    trackReturn(new Date('2026-12-05T09:00:00Z'))
    expect(counted).toEqual(['return/within-7-days'])
    trackReturn(new Date('2026-12-20T09:00:00Z'))
    expect(counted).toEqual(['return/within-7-days', 'return/later'])
  })
})
