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

// One clear colour per player (up to 10), readable on light and dark pages (no purple – see CLAUDE.md).
export const COLORS = [
  '#1f5fbf', // blue
  '#c0392b', // red
  '#2e8b57', // green
  '#d9822b', // orange
  '#c2185b', // pink
  '#0e8a8a', // teal
  '#b8860b', // mustard
  '#a0522d', // sienna
  '#5f7d95', // slate
  '#6b8e23', // olive
]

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

type P = { x: number; y: number }

/**
 * A limb from a to b with a soft bend pushed `out` sideways (elbow, knee).
 * The more the limb is folded (a and b close together), the further the joint
 * sticks out – a knee lifted to a high rung points outwards, like a climber's.
 */
function limbPath(a: P, b: P, out: number, full = 0) {
  const fold = full ? Math.max(0, Math.min(1, 1 - Math.hypot(b.x - a.x, b.y - a.y) / full)) : 0
  const push = out + Math.sign(out) * fold * 16
  const m = { x: (a.x + b.x) / 2 + push, y: (a.y + b.y) / 2 + 2 - fold * 6 }
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${m.x.toFixed(1)} ${m.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`
}

// Pictogram style, like the figures on road signs: a solid torso, a round
// head with a gap, thick rounded arms and legs. Arms and torso carry a thin
// outline in the page colour, so the parts stay crisp where they overlap.
// On the back, like a sports shirt: the player's initial.
const ARM = 8
const LEG = 10
const TORSO_W = 19
const HEAD = 10.5
const EDGE = 2.4

function Part({ d, w, color }: { d: string; w: number; color: string }) {
  return (
    <>
      <path d={d} strokeWidth={w + EDGE * 2} stroke="var(--bg)" />
      <path d={d} strokeWidth={w} stroke={color} />
    </>
  )
}

/** Torso from hip to chest (a rounded slab, tilted with the body) with the initial on it. */
function Torso({ hip, chest, color, letter }: { hip: P; chest: P; color: string; letter: string }) {
  const len = Math.hypot(chest.x - hip.x, chest.y - hip.y)
  const angle = (Math.atan2(chest.x - hip.x, hip.y - chest.y) * 180) / Math.PI
  const cx = (hip.x + chest.x) / 2
  const cy = (hip.y + chest.y) / 2
  const h = len + 8
  return (
    <g transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${angle.toFixed(1)})`}>
      <rect x={-TORSO_W / 2 - EDGE} y={-h / 2 - EDGE} width={TORSO_W + EDGE * 2} height={h + EDGE * 2} rx={8} fill="var(--bg)" />
      <rect x={-TORSO_W / 2} y={-h / 2} width={TORSO_W} height={h} rx={6.5} fill={color} />
      <text x={0} y={4.5} textAnchor="middle" className="shirt">{letter}</text>
    </g>
  )
}

/** The climber from behind, feet at rung c. y grows downwards; rung r is at -r*R. */
function Figure({ c, color, top, letter }: { c: number; color: string; top: boolean; letter: string }) {
  const y = (r: number) => -r * R
  let rh = limb(c, 0, 5), lf = limb(c, 0.5, 1), lh = limb(c, 1, 6), rf = limb(c, 1.5, 0)
  // a trailing foot lifts a little early instead of stretching the leg; never below the ground
  const ground = (l: { rung: number; lift: number }) => {
    const rung = Math.max(0, Math.max(l.rung, c - 0.4))
    return { rung, lift: rung > l.rung ? Math.max(l.lift, 0.35) : l.lift }
  }
  rf = ground(rf)
  lf = ground(lf)
  // at the very start: both feet on the ground, ready to go; the first step
  // lifts the left foot onto the bottom rung
  if (c < 0.5) {
    rf = { rung: 0, lift: 0 }
    lf = { rung: ease(c / 0.5) * 1, lift: c > 0 ? Math.sin(Math.PI * (c / 0.5)) : 0 }
  }
  if (top) {
    // made it: standing on the 12 rung, both arms up
    rf = lf = { rung: c, lift: 0 }
    rh = lh = { rung: c + 6.6, lift: 0 }
  }
  // the body leans a little towards the higher foot, so the climb looks weighted
  const sway = top ? 0 : Math.max(-2.5, Math.min(2.5, (rf.rung - lf.rung) * 1.6))
  const hip: P = { x: CX + sway, y: y(c + 2.3) }
  const chest: P = { x: CX + sway * 0.4, y: y(c + 3.95) }
  const headY = chest.y - 4 - 3 - HEAD
  // shoulders sit on the outer edge of the torso, so the arms come out from the sides
  const shR: P = { x: chest.x + TORSO_W / 2 - 1, y: chest.y + 2 }, shL: P = { x: chest.x - TORSO_W / 2 + 1, y: chest.y + 2 }
  const hpR: P = { x: hip.x + 4.5, y: hip.y }, hpL: P = { x: hip.x - 4.5, y: hip.y }
  // hands grip the rails, feet stand on the rungs near them
  const handX = top ? 16 : RAIL - 4
  const hR: P = { x: CX + handX + rh.lift * 3, y: y(rh.rung) }, hL: P = { x: CX - handX - lh.lift * 3, y: y(lh.rung) }
  const fR: P = { x: CX + 11 + rf.lift * 3, y: y(rf.rung) - LEG / 2 + 1 }, fL: P = { x: CX - 11 - lf.lift * 3, y: y(lf.rung) - LEG / 2 + 1 }
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={limbPath(hpR, fR, 5, 2.4 * R)} strokeWidth={LEG} stroke={color} />
      <path d={limbPath(hpL, fL, -5, 2.4 * R)} strokeWidth={LEG} stroke={color} />
      <Torso hip={hip} chest={chest} color={color} letter={letter} />
      <Part d={limbPath(shR, hR, top ? 3 : 6, 3 * R)} w={ARM} color={color} />
      <Part d={limbPath(shL, hL, top ? -3 : -6, 3 * R)} w={ARM} color={color} />
      <circle cx={chest.x} cy={headY} r={HEAD + EDGE} fill="var(--bg)" />
      <circle cx={chest.x} cy={headY} r={HEAD} fill={color} />
    </g>
  )
}

/** The letter on the back of the shirt. */
function initial(name: string) {
  return (Array.from(name.trim())[0] ?? '?').toUpperCase()
}

function LadderView({ c: climber }: { c: Climber }) {
  const t = useT()
  const pos = useGlide(climber.pos)
  const hop = useHop(climber.hops)
  const c = pos * RUNGS_PER_GRADE // in rungs
  const top = climber.pos >= TOP && pos > TOP - 0.02
  // the camera: keep the climber a bit below the middle; never below the ground
  const ty = Math.max(VH - 26, VH * 0.6 + (c + 3.4) * R)
  const firstRung = Math.max(0, Math.floor(c - (VH - (VH * 0.62)) / R) - 2)
  const lastRung = Math.min(TOP_RUNG + EXTRA, Math.ceil(c + VH / R) + 2)
  const rungs: number[] = []
  for (let r = firstRung; r <= lastRung; r++) rungs.push(r)
  const near = Math.round(pos)
  return (
    <figure className={'ladder' + (climber.me ? ' me' : '') + (climber.gone ? ' gone' : '')}>
      <svg viewBox={`0 0 ${VW} ${VH}`} role="img" aria-label={`${climber.name}: ${gradeAt(pos)}`}>
        <g transform={`translate(0 ${ty.toFixed(1)})`}>
          <line x1={CX - RAIL - 26} y1={0} x2={CX + RAIL + 26} y2={0} className="ground" />
          {/* the finish: a small flag in the player's colour on the 12 rung */}
          <path d={`M${CX + RAIL} ${-TOP_RUNG * R} l17 -6.5 l-17 -6.5 z`} fill={climber.color} />
          {rungs.map((r) => {
            const grade = r % RUNGS_PER_GRADE === 0 && r <= TOP_RUNG ? r / RUNGS_PER_GRADE : -1
            const here = grade === near
            return (
              <g key={r}>
                <line x1={CX - RAIL} y1={-r * R} x2={CX + RAIL} y2={-r * R} className={grade >= 0 ? 'rung grade-rung' : 'rung'} />
                {grade >= 0 && (
                  <text x={CX - RAIL - 10} y={-r * R + 5} textAnchor="end" className={'grade-label' + (here ? ' here' : '')} style={here ? { fill: climber.color } : undefined}>
                    {GRADES[grade]}
                  </text>
                )}
              </g>
            )
          })}
          <line x1={CX - RAIL} y1={0} x2={CX - RAIL} y2={-(TOP_RUNG + EXTRA) * R} className="rail" />
          <line x1={CX + RAIL} y1={0} x2={CX + RAIL} y2={-(TOP_RUNG + EXTRA) * R} className="rail" />
          <g transform={`translate(0 ${-hop})`}>
            <Figure c={c} color={climber.color} top={top} letter={initial(climber.name)} />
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
    // the ladders share the width: two players get half each, ten a tenth each
    // (styles.css works it out from --n)
    <div className={'ladders' + (climbers.length > 5 ? ' many' : '')} style={{ '--n': Math.max(1, climbers.length) } as React.CSSProperties}>
      {climbers.map((c) => (
        <LadderView key={c.id} c={c} />
      ))}
    </div>
  )
}

/** A standing figure for the podium, from behind; the winner has its arms up. */
function Standing({ color, up, letter }: { color: string; up: boolean; letter: string }) {
  const hip: P = { x: 0, y: -27 }
  const chest: P = { x: 0, y: -55 }
  const sh = TORSO_W / 2 - 1
  // arms hang beside the body with a little air, or go up for the winner
  const hands: [P, P] = up ? [{ x: 19, y: -86 }, { x: -19, y: -86 }] : [{ x: 18, y: -29 }, { x: -18, y: -29 }]
  return (
    <svg viewBox="-32 -104 64 106" className="standing" aria-hidden>
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={limbPath({ x: 4.5, y: hip.y }, { x: 7, y: -5 }, 2)} strokeWidth={LEG} stroke={color} />
        <path d={limbPath({ x: -4.5, y: hip.y }, { x: -7, y: -5 }, -2)} strokeWidth={LEG} stroke={color} />
        <Torso hip={hip} chest={chest} color={color} letter={letter} />
        <Part d={limbPath({ x: sh, y: chest.y + 2 }, hands[0], up ? 4 : 2)} w={ARM} color={color} />
        <Part d={limbPath({ x: -sh, y: chest.y + 2 }, hands[1], up ? -4 : -2)} w={ARM} color={color} />
        <circle cx={0} cy={chest.y - 7 - HEAD} r={HEAD + EDGE} fill="var(--bg)" />
        <circle cx={0} cy={chest.y - 7 - HEAD} r={HEAD} fill={color} />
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
        <Standing color={c.color} up={place === 1} letter={initial(c.name)} />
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
