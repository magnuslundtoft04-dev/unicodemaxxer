// The race view: a ruler like the one above a Word page, with the grades on it:
// −3 · 00 · 02 · 4 · 7 · 10 · 12 (a dot between each). Every player is a small
// figure standing on it, in their own colour, and slides to the right as they
// type. A solved formula is a leap forward; a leap that lands on a new grade
// is bigger. You can see everybody at the edge of your eye, above the formula.

import { useEffect, useRef, useState } from 'react'
import { GRADES, TOP, gradeAt, gradeIndex } from '../lib/util'
import { Standing, initial, useGlide, type Climber } from './Ladder'

const FAN = 22 // px between figures that all stand on the start line (less with many)
const NAME_GAP = 0.75 // grades (about a name's width): names closer than this go on another row
const ROWS = 3
const fanPx = (i: number, n: number, v: number) => i * Math.min(FAN, 150 / Math.max(1, n - 1)) * Math.max(0, 1 - v / 0.6)

/**
 * A leap every time `hops` goes up (a formula solved): a quick arc, and a
 * higher, slower one when it lands on a grade higher than any before.
 */
function useLeap(hops: number, pos: number) {
  const [h, setH] = useState(0)
  const seen = useRef({ hops, best: gradeIndex(pos) })
  useEffect(() => {
    const s = seen.current
    if (hops < s.hops) { s.hops = hops; s.best = gradeIndex(pos); return } // a new race
    if (hops === s.hops) return
    s.hops = hops
    const g = gradeIndex(pos)
    const up = g > s.best
    s.best = Math.max(s.best, g)
    const height = up ? 26 : 9
    const ms = up ? 520 : 260
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms)
      // up fast, down softly: the arc is a sine with its top early
      setH(Math.sin(Math.PI * Math.pow(k, 0.7)) * height)
      if (k < 1) raf = requestAnimationFrame(step)
      else setH(0)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [hops, pos])
  return h
}

/** The slot of this figure on the lobby's waiting line: evenly along the ruler. */
const lineUp = (i: number, n: number) => (n > 1 ? (i / (n - 1)) * (TOP - 0.6) : 0)

function Runner({ c, i, n, row, lobby }: { c: Climber; i: number; n: number; row: number; lobby: boolean }) {
  const target = lobby ? lineUp(i, n) : c.pos
  const v = useGlide(target, lobby ? 6 : 1.2)
  const lift = useLeap(c.hops, c.pos)
  // on the start line everybody would stand in one spot: fan out a little, closing up as they leave it
  const fan = lobby ? 0 : fanPx(i, n, v)
  const left = `calc(${((v / TOP) * 100).toFixed(2)}% + ${fan.toFixed(1)}px)`
  return (
    <>
      <div className={'runner' + (c.me ? ' me' : '') + (c.gone ? ' gone' : '')} style={{ left }}>
        <div style={{ transform: `translateY(${-lift}px)` }}>
          <Standing className="runner-fig" color={c.color} up={false} letter={initial(c.name)} look={c.look ?? 'suit'} />
        </div>
      </div>
      <span className={'runner-name' + (c.me ? ' me' : '') + (c.gone ? ' gone' : '') + (row ? ' row' + (row + 1) : '')} style={{ left, color: c.color }}>
        {c.name}
      </span>
    </>
  )
}

/** Marks on the ruler: a label on every grade, a dot halfway between. */
function Marks({ here, color }: { here: number; color?: string }) {
  const out: React.ReactNode[] = []
  GRADES.forEach((g, i) => {
    out.push(
      <span key={g} className={'mark' + (i === here ? ' here' : '')} style={{ left: `${(i / TOP) * 100}%`, color: i === here ? color : undefined }}>
        {g}
      </span>,
    )
    if (i < TOP) out.push(<span key={g + '.'} className="mark dot" style={{ left: `${((i + 0.5) / TOP) * 100}%` }}>·</span>)
  })
  return <>{out}</>
}

export function Ruler({ climbers, lobby = false }: { climbers: Climber[]; lobby?: boolean }) {
  const n = climbers.length
  const me = climbers.find((c) => c.me)
  const myPos = useGlide(me ? me.pos : 0, 1.2)
  // names on two rows, so neighbours don't write over each other
  const rows = new Map<string, number>()
  const lastX = Array<number>(ROWS).fill(-9)
  climbers
    .map((c, i) => ({ c, x: lobby ? lineUp(i, n) : c.pos + fanPx(i, n, c.pos) / 130 }))
    .sort((a, b) => a.x - b.x)
    .forEach(({ c, x }) => {
      // the first row where there is room, else the row whose last name is furthest away
      let row = lastX.findIndex((l) => x - l >= NAME_GAP)
      if (row < 0) row = lastX.indexOf(Math.min(...lastX))
      lastX[row] = x
      rows.set(c.id, row)
    })
  return (
    <div className={'ruler' + (n > 5 ? ' many' : '')} role="img" aria-label={climbers.map((c) => `${c.name}: ${gradeAt(c.pos)}`).join(', ')}>
      <div className="ruler-bar">
        <div className="ruler-band">
          <div className="ruler-track">
            <Marks here={me ? gradeIndex(me.pos) : -1} color={me?.color} />
            {me && !lobby && <div className="ruler-ink" style={{ width: `${(myPos / TOP) * 100}%`, background: me.color }} />}
          </div>
        </div>
      </div>
      <div className="ruler-field">
        {climbers.map((c, i) => (
          <Runner key={c.id} c={c} i={i} n={n} row={rows.get(c.id) ?? 0} lobby={lobby} />
        ))}
      </div>
    </div>
  )
}
