// The race view: one ladder per player with a stick figure, seen from behind,
// climbing it hand over hand and foot over foot. The view follows the
// climber, so you see the grades come up as you go: −3, 00, 02, 4, 7, 10, 12.
//
// The figure's limbs come from its (smoothly animated) height on the ladder:
// every two rungs is one climbing cycle – right hand, left foot, left hand,
// right foot – so any progress, even a bit of a formula, shows as a move.

import { useEffect, useRef, useState } from 'react'
import { GRADES, TOP, gradeAt } from '../lib/util'
import { useT } from '../lib/i18n'

// One clear colour per player (no purple – see CLAUDE.md).
export const COLORS = ['#1f5fbf', '#c0392b', '#2e8b57', '#d9822b', '#333333']

export interface Climber {
  id: string
  name: string
  pos: number // 0 (−3) … TOP (12)
  color: string
  me?: boolean
  gone?: boolean
  hops: number // goes up by one for every solved formula: the figure bounces
}

const RUNGS_PER_GRADE = 4
const R = 22 // px between rungs
const VW = 160 // view box
const VH = 330
const CX = VW / 2
const RAIL = 26 // half the ladder's width
const TOP_RUNG = TOP * RUNGS_PER_GRADE // where 12 is
const EXTRA = 6 // the ladder goes on a bit above 12 (for the hands)

/** Smoothly follow a moving target (so the limbs pass through every phase). */
function useGlide(target: number) {
  const [v, setV] = useState(target)
  const cur = useRef(target)
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const d = target - cur.current
      // at most ~1.6 rungs a second, so a big jump still climbs visibly
      const move = Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * dt * 4, dt * 1.6 / RUNGS_PER_GRADE * 4))
      cur.current = Math.abs(d) < 0.001 ? target : cur.current + move
      setV(cur.current)
      if (cur.current !== target) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return v
}

/** A short bounce every time `hops` goes up. */
function useHop(hops: number) {
  const [t, setT] = useState(1)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 380)
      setT(k)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [hops])
  return t < 1 ? Math.sin(Math.PI * t) * 9 : 0
}

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))

// Where a limb is (in rungs) when the figure's feet are at c. Each limb moves
// up two rungs during its quarter of the two-rung cycle; `lift` (0…1) is how
// far through that move it is, for the little outward swing.
function limb(c: number, offset: number, base: number): { rung: number; lift: number } {
  const x = c - offset
  const cycle = Math.floor(x / 2)
  const f = Math.max(0, Math.min(1, (x - cycle * 2) / 0.5))
  return { rung: base + cycle * 2 + 2 * ease(f), lift: f > 0 && f < 1 ? Math.sin(Math.PI * f) : 0 }
}

/** The climber from behind, feet at rung c. y grows downwards; rung r is at -r*R. */
function Figure({ c, color, top }: { c: number; color: string; top: boolean }) {
  const y = (r: number) => -r * R
  // feet on the rungs around c, hips two rungs up, hands reaching above the head
  const hip = { x: CX, y: y(c + 2.3) }
  const shoulder = y(c + 4.3)
  const head = y(c + 4.3) - 14
  let rh = limb(c, 0, 5), lf = limb(c, 0.5, 0), lh = limb(c, 1, 6), rf = limb(c, 1.5, -1)
  const ground = (l: { rung: number; lift: number }) => (l.rung < 0 ? { rung: 0, lift: 0 } : l)
  rf = ground(rf)
  lf = ground(lf)
  if (top) {
    // made it: standing on the 12 rung, both arms up
    rf = lf = { rung: c, lift: 0 }
    rh = lh = { rung: c + 6.3, lift: 0 }
  }
  const handX = top ? 20 : RAIL - 3
  const H = { r: { x: CX + handX + rh.lift * 10, y: y(rh.rung) }, l: { x: CX - handX - lh.lift * 10, y: y(lh.rung) } }
  const F = { r: { x: CX + 14 + rf.lift * 9, y: y(rf.rung) }, l: { x: CX - 14 - lf.lift * 9, y: y(lf.rung) } }
  const joint = (a: { x: number; y: number }, b: { x: number; y: number }, out: number) => ({ x: (a.x + b.x) / 2 + out, y: (a.y + b.y) / 2 + 3 })
  const sR = { x: CX + 9, y: shoulder }, sL = { x: CX - 9, y: shoulder }
  const hR = { x: CX + 6, y: hip.y }, hL = { x: CX - 6, y: hip.y }
  const eR = joint(sR, H.r, top ? 5 : 11), eL = joint(sL, H.l, top ? -5 : -11)
  const kR = joint(hR, F.r, 11), kL = joint(hL, F.l, -11)
  const path = (...p: { x: number; y: number }[]) => 'M' + p.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(' L')
  return (
    <g stroke={color} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={path(hR, kR, F.r)} strokeWidth={4.5} />
      <path d={path(hL, kL, F.l)} strokeWidth={4.5} />
      <path d={path({ x: CX, y: hip.y }, { x: CX, y: shoulder - 2 })} strokeWidth={7} />
      <path d={path(sL, sR)} strokeWidth={5} />
      <path d={path(sR, eR, H.r)} strokeWidth={4} />
      <path d={path(sL, eL, H.l)} strokeWidth={4} />
      <circle cx={CX} cy={head} r={9.5} fill={color} stroke="none" />
    </g>
  )
}

function LadderView({ c: climber }: { c: Climber }) {
  const t = useT()
  const pos = useGlide(climber.pos)
  const hop = useHop(climber.hops)
  const c = pos * RUNGS_PER_GRADE // in rungs
  const top = climber.pos >= TOP && pos > TOP - 0.02
  // the camera: keep the climber a bit below the middle; never below the ground
  const ty = Math.max(VH - 26, VH * 0.6 + (c + 3.2) * R)
  const firstRung = Math.max(0, Math.floor(c - (VH - (VH * 0.62)) / R) - 2)
  const lastRung = Math.min(TOP_RUNG + EXTRA, Math.ceil(c + VH / R) + 2)
  const rungs: number[] = []
  for (let r = firstRung; r <= lastRung; r++) rungs.push(r)
  const near = Math.round(pos)
  return (
    <figure className={'ladder' + (climber.me ? ' me' : '') + (climber.gone ? ' gone' : '')}>
      <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={`${climber.name}: ${gradeAt(pos)}`}>
        <g transform={`translate(0 ${ty.toFixed(1)})`}>
          {/* ground */}
          <line x1={CX - RAIL - 30} y1={0} x2={CX + RAIL + 30} y2={0} className="ground" />
          {/* rails */}
          <line x1={CX - RAIL} y1={0} x2={CX - RAIL} y2={-(TOP_RUNG + EXTRA) * R} className="rail" />
          <line x1={CX + RAIL} y1={0} x2={CX + RAIL} y2={-(TOP_RUNG + EXTRA) * R} className="rail" />
          {rungs.map((r) => {
            const grade = r % RUNGS_PER_GRADE === 0 && r <= TOP_RUNG ? r / RUNGS_PER_GRADE : -1
            return (
              <g key={r}>
                <line x1={CX - RAIL} y1={-r * R} x2={CX + RAIL} y2={-r * R} className={grade >= 0 ? 'rung grade-rung' : 'rung'} />
                {grade >= 0 && (
                  <text x={CX - RAIL - 9} y={-r * R + 5} textAnchor="end" className={'grade-label' + (grade === near ? ' here' : '')}>
                    {GRADES[grade]}
                  </text>
                )}
              </g>
            )
          })}
          <g transform={`translate(0 ${-hop})`}>
            <Figure c={c} color={climber.color} top={top} />
          </g>
        </g>
      </svg>
      <figcaption>
        <span className="who" style={{ color: climber.color }}>{climber.name}</span>
        <span className="grade">{climber.gone ? t.gone : gradeAt(pos)}</span>
      </figcaption>
    </figure>
  )
}

export function Ladders({ climbers }: { climbers: Climber[] }) {
  return (
    <div className={'ladders n' + climbers.length}>
      {climbers.map((c) => (
        <LadderView key={c.id} c={c} />
      ))}
    </div>
  )
}

/** A standing figure for the podium, from behind; the winner has its arms up. */
function Standing({ color, up }: { color: string; up: boolean }) {
  return (
    <svg viewBox="-30 -78 60 80" className="standing" aria-hidden>
      <g stroke={color} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M-6 -30 L-9 -14 L-8 0 M6 -30 L9 -14 L8 0" strokeWidth={4.5} />
        <path d="M0 -30 L0 -58" strokeWidth={7} />
        <path d="M-9 -56 L9 -56" strokeWidth={5} />
        <path d={up ? 'M9 -56 L16 -66 L19 -78 M-9 -56 L-16 -66 L-19 -78' : 'M9 -56 L13 -42 L12 -30 M-9 -56 L-13 -42 L-12 -30'} strokeWidth={4} />
        <circle cx={0} cy={-68} r={9.5} fill={color} stroke="none" />
      </g>
    </svg>
  )
}

/** The end: top three on a podium, the rest listed below. */
export function Podium({ climbers }: { climbers: Climber[] }) {
  const [first, second, third] = climbers
  const block = (c: Climber | undefined, place: number, height: number) =>
    c ? (
      <figure className={'step' + (c.me ? ' me' : '')}>
        <Standing color={c.color} up={place === 1} />
        <div className="block" style={{ height }}>
          <span className="place">{place}</span>
        </div>
        <figcaption>
          <span className="who" style={{ color: c.color }}>{c.name}</span>
          <span className="grade">{gradeAt(c.pos)}</span>
        </figcaption>
      </figure>
    ) : (
      <figure className="step empty" />
    )
  return (
    <>
      <div className="podium">
        {block(second, 2, 60)}
        {block(first, 1, 92)}
        {block(third, 3, 38)}
      </div>
      {climbers.length > 3 && (
        <ol className="rest" start={4}>
          {climbers.slice(3).map((c) => (
            <li key={c.id} className={c.me ? 'me' : ''}>
              <span style={{ color: c.color }}>{c.name}</span> – {gradeAt(c.pos)}
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
