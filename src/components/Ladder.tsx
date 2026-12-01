// The race view: one ladder per player with a stick figure, seen from behind,
// climbing it hand over hand and foot over foot. The view follows the
// climber, so you see the grades come up as you go: −3, 00, 02, 4, 7, 10, 12.
//
// Everyone wears a navy chalk-stripe suit; the player's colour is the head,
// hands and tie. The figure's limbs come from its (smoothly animated) height on the ladder:
// every two rungs is one climbing cycle – right hand, left foot, left hand,
// right foot – so any progress, even a bit of a formula, shows as a move.

import { useEffect, useId, useRef, useState } from 'react'
import { GRADES, TOP, gradeAt } from '../lib/util'
import { useT } from '../lib/i18n'

// One clear colour per player (up to 10), readable on light and dark pages and
// still telling apart when darkened into suit cloth (no purple – see CLAUDE.md).
export const COLORS = [
  '#1f5fbf', // blue
  '#c62828', // red
  '#2e8b57', // green
  '#e07b1a', // orange
  '#d81b60', // pink
  '#00897b', // teal
  '#c99a06', // gold
  '#8d5a3b', // brown
  '#3d9be0', // sky
  '#7cb342', // lime
]

export interface Climber {
  id: string
  name: string
  pos: number // 0 (−3) … TOP (12)
  color: string
  me?: boolean
  gone?: boolean
  hops: number // goes up by one for every solved formula: the figure bounces
  look?: Look // what the figure wears (default: the suit)
}

const RUNGS_PER_GRADE = 4
const R = 22 // px between rungs
const VW = 160 // view box
const VH = 330
const CX = VW / 2
const RAIL = 26 // half the ladder's width
const TOP_RUNG = TOP * RUNGS_PER_GRADE // where 12 is
const EXTRA = 6 // the ladder goes on a bit above 12 (for the hands)

/**
 * Follow the climber's place with a spring: progress shows at once as a quick,
 * eager climb that eases in and settles softly – fast enough to feel the rush,
 * never a jump (the limbs pass through every phase of the climb).
 */
function useGlide(target: number) {
  const [v, setV] = useState(target)
  const x = useRef(target)
  const vel = useRef(0)
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const W = 15 // spring stiffness: settles in about a quarter of a second
    const VMAX = 5 // grades a second at most
    const VMAX_DOWN = 1.2
    const step = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000)
      last = now
      const d = target - x.current
      // critically damped: speeds up smoothly, slows down without overshooting
      vel.current += (W * W * d - 2 * W * vel.current) * dt
      // going down (a skipped formula) is a short slide, not a fall
      vel.current = Math.max(-VMAX_DOWN, Math.min(VMAX, vel.current))
      const nx = x.current + vel.current * dt
      const done = Math.abs(d) < 1e-4 || (d > 0 ? nx >= target : nx <= target)
      x.current = done ? target : nx
      if (done) vel.current = 0
      setV(x.current)
      if (!done) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target])
  return v
}

/** A small, soft bounce every time `hops` goes up (a formula solved). */
function useHop(hops: number) {
  const [t, setT] = useState(1)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    let raf = 0
    const start = performance.now()
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / 240)
      setT(k)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [hops])
  return t < 1 ? Math.sin(Math.PI * t) * 7 : 0
}

/**
 * The win: once `on`, k runs 0 → 1 (eased) as the figure steps up and raises
 * its arms; `t` keeps a slow clock for the tie fluttering afterwards.
 */
function useWin(on: boolean, delay = 0) {
  const [s, setS] = useState({ k: 0, t: 0 })
  useEffect(() => {
    if (!on) { setS({ k: 0, t: 0 }); return }
    let raf = 0
    const start = performance.now() + delay
    const step = (now: number) => {
      const t = Math.max(0, (now - start) / 1000)
      const u = Math.min(1, t / 0.38)
      setS({ k: u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2, t })
      if (t < 6) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [on, delay])
  return s
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const lerpP = (a: P, b: P, k: number): P => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) })
const lerpBody = (a: Body, b: Body, k: number): Body => ({
  hip: lerpP(a.hip, b.hip, k),
  chest: lerpP(a.chest, b.chest, k),
  head: lerpP(a.head, b.head, k),
  arms: a.arms.map((c, i) => c.map((p, j) => lerpP(p, b.arms[i][j], k))) as [Curve, Curve],
  legs: a.legs.map((c, i) => c.map((p, j) => lerpP(p, b.legs[i][j], k))) as [Curve, Curve],
})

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
type Curve = [P, P, P] // a quadratic curve: start, control, end

/**
 * A limb from a to b with a soft bend pushed `out` sideways (elbow, knee).
 * The more the limb is folded (a and b close together), the further the joint
 * sticks out – a knee lifted to a high rung points outwards, like a climber's.
 */
function bend(a: P, b: P, out: number, full = 0): Curve {
  const fold = full ? Math.max(0, Math.min(1, 1 - Math.hypot(b.x - a.x, b.y - a.y) / full)) : 0
  const push = out + Math.sign(out) * fold * 16
  return [a, { x: (a.x + b.x) / 2 + push, y: (a.y + b.y) / 2 + 2 - fold * 6 }, b]
}

const at = ([a, m, b]: Curve, t: number): P => ({
  x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * m.x + t * t * b.x,
  y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * m.y + t * t * b.y,
})

/** The piece of a curve between t0 and t1 (sleeve, cuff, trouser leg). */
function piece(c: Curve, t0: number, t1: number): Curve {
  const [a, m, b] = c
  const A = at(c, t0)
  const k = (t1 - t0) / 2
  const d = { x: 2 * (1 - t0) * (m.x - a.x) + 2 * t0 * (b.x - m.x), y: 2 * (1 - t0) * (m.y - a.y) + 2 * t0 * (b.y - m.y) }
  return [A, { x: A.x + d.x * k, y: A.y + d.y * k }, at(c, t1)]
}

const n = (v: number) => v.toFixed(1)
const path = ([a, m, b]: Curve) => `M${n(a.x)} ${n(a.y)} Q${n(m.x)} ${n(m.y)} ${n(b.x)} ${n(b.y)}`

// The figures are pictograms seen from behind: flat shapes with a thin outline
// in the page colour, so parts stay crisp where they overlap. Each player
// picks a look (the suit is the default); everything is in the player's own
// colour, so ten players are ten clearly different figures. The initial sits
// on the back, like a sports shirt.
export const LOOKS = ['suit', 'hoodie', 'climber', 'turtleneck'] as const
export type Look = (typeof LOOKS)[number]

const SLEEVE = 9
const LEG = 10.5
const TORSO_W = 19 // shoulder to shoulder, where the arms start
const HEAD = 10.3
const EDGE = 2.4

/** The player's colour, darker (suits, hood seams): mixed in CSS so it follows the theme. */
const dark = (color: string, tone = 'var(--suit-tone)') => `color-mix(in srgb, ${color} ${tone}, #000)`

/** A limb-shaped piece of cloth (sleeve, trouser leg) with the page-colour outline. */
function Limb({ c, w, fill, edge = EDGE }: { c: Curve; w: number; fill: string; edge?: number }) {
  const d = path(c)
  return (
    <>
      {edge > 0 && <path d={d} strokeWidth={w + edge * 2} stroke="var(--bg)" />}
      <path d={d} strokeWidth={w} stroke={fill} />
    </>
  )
}

/** Chalk stripes along a sleeve or trouser leg: two thin lines. */
function Chalk({ c, w, fill }: { c: Curve; w: number; fill: string }) {
  const d = path(c)
  return (
    <>
      <path d={d} strokeWidth={w * 0.5 + 0.8} stroke="var(--chalk)" strokeLinecap="butt" />
      <path d={d} strokeWidth={w * 0.5} stroke={fill} strokeLinecap="butt" />
    </>
  )
}

function Shoe({ foot, side, fill, edge }: { foot: P; side: number; fill: string; edge: string }) {
  const { x, y } = foot
  return (
    <path
      d={`M${n(x - 4.5 * side)} ${n(y + 4.5)} L${n(x + 7 * side)} ${n(y + 4.5)} Q${n(x + 8.5 * side)} ${n(y + 1)} ${n(x + 3 * side)} ${n(y - 0.5)} L${n(x - 4.5 * side)} ${n(y - 0.5)}Z`}
      fill={fill} stroke={edge} strokeWidth={1.2}
    />
  )
}

const Hand = ({ at: p, color }: { at: P; color: string }) => (
  <circle cx={p.x} cy={p.y} r={4.4} fill={color} stroke="var(--bg)" strokeWidth={2.2} paintOrder="stroke" />
)

const Head = ({ at: p, color }: { at: P; color: string }) => (
  <circle cx={p.x} cy={p.y} r={HEAD} fill={color} stroke="var(--bg)" strokeWidth={EDGE * 2} paintOrder="stroke" />
)

/** A group in the torso's own frame: origin mid-body, y down, tilted with the body. */
function Trunk({ b, extra, children }: { b: Body; extra: number; children: (top: number, bot: number) => React.ReactNode }) {
  const { hip, chest } = b
  const h = Math.hypot(chest.x - hip.x, chest.y - hip.y) + extra
  const angle = (Math.atan2(chest.x - hip.x, hip.y - chest.y) * 180) / Math.PI
  return <g transform={`translate(${n((hip.x + chest.x) / 2)} ${n((hip.y + chest.y) / 2)}) rotate(${n(angle)})`}>{children(-h / 2, h / 2)}</g>
}

/** A torso outline, wider at the shoulders (wT) than at the hem (wB). */
const torso = (top: number, bot: number, wT: number, wB: number, r = 6) =>
  `M${-wT / 2 + r} ${n(top)} L${wT / 2 - r} ${n(top)} Q${wT / 2} ${n(top)} ${wT / 2} ${n(top + r)} L${wB / 2} ${n(bot - 1.5)} Q${wB / 2} ${n(bot)} ${wB / 2 - 1.5} ${n(bot)} L${-wB / 2 + 1.5} ${n(bot)} Q${-wB / 2} ${n(bot)} ${-wB / 2} ${n(bot - 1.5)} L${-wT / 2} ${n(top + r)} Q${-wT / 2} ${n(top)} ${-wT / 2 + r} ${n(top)}Z`

const Letter = ({ y, letter, size = 12 }: { y: number; letter: string; size?: number }) => (
  <text x={0} y={n(y)} textAnchor="middle" className="shirt" style={{ fontSize: size }}>{letter}</text>
)

/** The winner's briefcase, hanging from the raised hand. */
function Briefcase({ hand }: { hand: P }) {
  return (
    <g transform={`translate(${n(hand.x)} ${n(hand.y + 13)}) rotate(6)`}>
      <path d="M-4.5 -9 L-4.5 -12 Q-4.5 -14 -2.5 -14 L2.5 -14 Q4.5 -14 4.5 -12 L4.5 -9" stroke="var(--case)" strokeWidth={1.8} />
      <rect x={-11} y={-9} width={22} height={15} rx={1.5} fill="var(--case)" stroke="var(--bg)" strokeWidth={3.6} paintOrder="stroke" />
      <line x1={-11} y1={-3.5} x2={11} y2={-3.5} stroke="#000" strokeWidth={0.9} strokeOpacity={0.35} />
      <rect x={-2} y={-5} width={4} height={3} fill="#c9a227" />
    </g>
  )
}

export interface Body {
  hip: P
  chest: P
  head: P
  arms: [Curve, Curve] // right, left: shoulder → hand
  legs: [Curve, Curve] // right, left: hip → foot
}

interface Dress {
  b: Body
  color: string
  letter: string
  flap: number // the tie's swing
  win: number // 0 … 1: the winner's moment (briefcase, …)
}

// ---- the looks ----------------------------------------------------------------

/** Chalk-stripe suit in a deep shade of the player's colour; tie, head and hands in the colour itself. */
function Suit({ b, color, letter, flap, win }: Dress) {
  const cloth = dark(color)
  const id = useId()
  return (
    <>
      {b.legs.map((l, i) => (
        <g key={i}>
          <Limb c={piece(l, 0, 0.93)} w={LEG} fill={cloth} />
          <Chalk c={piece(l, 0, 0.93)} w={LEG} fill={cloth} />
          <Shoe foot={l[2]} side={i ? -1 : 1} fill="var(--shoe)" edge="var(--shoe-edge)" />
        </g>
      ))}
      <Trunk b={b} extra={13}>
        {(top, bot) => {
          const body = `M-6.5 ${n(top)} L6.5 ${n(top)} Q12.5 ${n(top)} 12.5 ${n(top + 6)} L9.5 ${n(bot - 1.5)} Q9.5 ${n(bot)} 8 ${n(bot)} L-8 ${n(bot)} Q-9.5 ${n(bot)} -9.5 ${n(bot - 1.5)} L-12.5 ${n(top + 6)} Q-12.5 ${n(top)} -6.5 ${n(top)}Z`
          return (
            <>
              <clipPath id={id}><path d={body} /></clipPath>
              <path d={body} fill={cloth} stroke="var(--bg)" strokeWidth={EDGE * 2} paintOrder="stroke" />
              <g clipPath={`url(#${id})`} stroke="var(--chalk)" strokeWidth={0.8}>
                {[-10, -6.5, -3, 3, 6.5, 10].map((x) => <line key={x} x1={x} y1={top} x2={x} y2={bot} />)}
              </g>
              {/* the vent, the shirt collar, the initial, and the tie thrown back over the shoulder */}
              <path d={`M0 ${n(bot)} l0 -8`} stroke="var(--bg)" strokeWidth={1.3} />
              <path d={`M-6 ${n(top - 2.5)} L6 ${n(top - 2.5)} L5.2 ${n(top + 1.2)} L-5.2 ${n(top + 1.2)}Z`} fill="var(--collar)" stroke={cloth} strokeWidth={0.9} />
              <Letter y={bot - 4} letter={letter} size={13} />
              <path
                d={`M-1.6 ${n(top + 0.5)} L1.6 ${n(top + 0.5)} Q${n(3 + flap * 0.5)} ${n(top + 9)} ${n(6 + flap)} ${n(top + 16)} L${n(3.5 + flap)} ${n(top + 20)} L${n(1 + flap)} ${n(top + 17.5)} Q${n(-0.5 + flap * 0.4)} ${n(top + 9)} -1.6 ${n(top + 0.5)}Z`}
                fill={color} stroke="var(--bg)" strokeWidth={1.8} paintOrder="stroke"
              />
            </>
          )
        }}
      </Trunk>
      {b.arms.map((a, i) => (
        <g key={i}>
          <Limb c={piece(a, 0, 0.9)} w={SLEEVE} fill={cloth} />
          <Chalk c={piece(a, 0, 0.9)} w={SLEEVE} fill={cloth} />
          <Limb c={piece(a, 0.88, 0.985)} w={7.4} fill="var(--collar)" edge={1.2} />
          <Hand at={a[2]} color={color} />
        </g>
      ))}
      {win > 0.5 && <g opacity={win * 2 - 1}><Briefcase hand={b.arms[0][2]} /></g>}
      <Head at={b.head} color={color} />
    </>
  )
}

/** A clean hoodie in the player's colour, dark jeans, white sneakers, and a headset. */
function Hoodie({ b, color, letter }: Dress) {
  const seam = dark(color, '72%')
  const { x, y } = b.head
  return (
    <>
      {b.legs.map((l, i) => (
        <g key={i}>
          <Limb c={piece(l, 0, 0.93)} w={LEG} fill="var(--denim)" />
          <Shoe foot={l[2]} side={i ? -1 : 1} fill="var(--collar)" edge="var(--fg)" />
        </g>
      ))}
      <Trunk b={b} extra={13}>
        {(top, bot) => (
          <>
            <path d={torso(top, bot, 25, 21, 7)} fill={color} stroke="var(--bg)" strokeWidth={EDGE * 2} paintOrder="stroke" />
            {/* the hood lying on the shoulders, and the ribbed hem */}
            <path d={`M-9 ${n(top + 0.5)} Q-10 ${n(top + 11)} 0 ${n(top + 12)} Q10 ${n(top + 11)} 9 ${n(top + 0.5)}`} stroke={seam} strokeWidth={1.3} />
            <path d={`M-10.3 ${n(bot - 2.6)} L10.3 ${n(bot - 2.6)}`} stroke={seam} strokeWidth={1.3} />
            <Letter y={top + (bot - top) * 0.68} letter={letter} size={13} />
          </>
        )}
      </Trunk>
      {b.arms.map((a, i) => (
        <g key={i}>
          <Limb c={piece(a, 0, 0.93)} w={10} fill={color} />
          <Limb c={piece(a, 0.85, 0.88)} w={10} fill={seam} edge={0} />
          <Hand at={a[2]} color={color} />
        </g>
      ))}
      <Head at={b.head} color={color} />
      {/* headset: band over the top, two ear cups */}
      <path d={`M${n(x - 11.2)} ${n(y + 1)} Q${n(x - 12.6)} ${n(y - 14.6)} ${n(x)} ${n(y - 14)} Q${n(x + 12.6)} ${n(y - 14.6)} ${n(x + 11.2)} ${n(y + 1)}`} stroke="var(--gear)" strokeWidth={2.6} />
      <rect x={n(x - 14.5)} y={n(y - 4)} width={5.6} height={9.5} rx={2.6} fill="var(--gear)" stroke="var(--bg)" strokeWidth={1.4} paintOrder="stroke" />
      <rect x={n(x + 8.9)} y={n(y - 4)} width={5.6} height={9.5} rx={2.6} fill="var(--gear)" stroke="var(--bg)" strokeWidth={1.4} paintOrder="stroke" />
    </>
  )
}

/**
 * A climber on a top rope: long-sleeve top in the player's colour, harness,
 * chalk bag, and the rope (also in the colour) running from the harness up to
 * the anchor at the top of the ladder.
 */
function Climber({ b, color, letter, ropeTo }: Dress & { ropeTo?: number }) {
  const hip = b.hip
  return (
    <>
      {ropeTo !== undefined && (
        <g>
          <path d={`M${n(hip.x)} ${n(hip.y - 2)} L${n(CX)} ${n(ropeTo)}`} stroke="var(--bg)" strokeWidth={4.6} />
          <path d={`M${n(hip.x)} ${n(hip.y - 2)} L${n(CX)} ${n(ropeTo)}`} stroke={color} strokeWidth={2} />
          <circle cx={CX} cy={ropeTo} r={3.2} fill="none" stroke="var(--fg)" strokeWidth={1.6} />
        </g>
      )}
      {b.legs.map((l, i) => (
        <g key={i}>
          <Limb c={piece(l, 0, 0.93)} w={LEG} fill="var(--pants)" />
          {/* leg loop */}
          <Limb c={piece(l, 0.12, 0.17)} w={LEG + 0.5} fill="var(--gear)" edge={0} />
          <Shoe foot={l[2]} side={i ? -1 : 1} fill={color} edge="var(--bg)" />
        </g>
      ))}
      <Trunk b={b} extra={11}>
        {(top, bot) => (
          <>
            <path d={torso(top, bot, 23, 18, 6)} fill={color} stroke="var(--bg)" strokeWidth={EDGE * 2} paintOrder="stroke" />
            <Letter y={top + (bot - top) * 0.5} letter={letter} size={13} />
            {/* harness belt and the chalk bag behind it */}
            <rect x={-10.5} y={n(bot - 4.5)} width={21} height={3.6} rx={1} fill="var(--gear)" />
            <path d={`M-3.6 ${n(bot - 2.5)} L3.6 ${n(bot - 2.5)} L3 ${n(bot + 4.5)} Q0 ${n(bot + 6)} -3 ${n(bot + 4.5)}Z`} fill="var(--collar)" stroke="var(--gear)" strokeWidth={1.1} />
          </>
        )}
      </Trunk>
      {b.arms.map((a, i) => (
        <g key={i}>
          <Limb c={piece(a, 0, 0.93)} w={SLEEVE} fill={color} />
          <Hand at={a[2]} color={color} />
        </g>
      ))}
      <Head at={b.head} color={color} />
    </>
  )
}

/** The cleanest: a turtleneck in the player's colour, dark trousers, dark shoes. */
function Turtleneck({ b, color, letter }: Dress) {
  return (
    <>
      {b.legs.map((l, i) => (
        <g key={i}>
          <Limb c={piece(l, 0, 0.93)} w={LEG} fill="var(--trouser)" />
          <Shoe foot={l[2]} side={i ? -1 : 1} fill="var(--shoe)" edge="var(--shoe-edge)" />
        </g>
      ))}
      <Trunk b={b} extra={12}>
        {(top, bot) => (
          <>
            <path d={torso(top, bot, 22, 19, 6.5)} fill={color} stroke="var(--bg)" strokeWidth={EDGE * 2} paintOrder="stroke" />
            <rect x={-5.5} y={n(top - 3)} width={11} height={5} rx={2} fill={color} stroke="var(--bg)" strokeWidth={1.2} />
            <Letter y={top + (bot - top) * 0.55} letter={letter} size={13} />
          </>
        )}
      </Trunk>
      {b.arms.map((a, i) => (
        <g key={i}>
          <Limb c={piece(a, 0, 0.95)} w={SLEEVE} fill={color} />
          <Hand at={a[2]} color={color} />
        </g>
      ))}
      <Head at={b.head} color={color} />
    </>
  )
}

/** One figure in its look. `ropeTo` is where a climber's rope is anchored (on the ladder). */
export function Person({ look, ropeTo, ...d }: Dress & { look: Look; ropeTo?: number }) {
  return (
    <g strokeLinecap="round" strokeLinejoin="round" fill="none">
      {look === 'hoodie' ? <Hoodie {...d} /> : look === 'climber' ? <Climber {...d} ropeTo={ropeTo} /> : look === 'turtleneck' ? <Turtleneck {...d} /> : <Suit {...d} />}
    </g>
  )
}

/** The climber from behind, feet at rung c. y grows downwards; rung r is at -r*R. */
export function bodyAt(c: number, top: boolean): Body {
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
  const headY = chest.y - 7 - HEAD
  // shoulders sit on the outer edge of the torso, so the arms come out from the sides
  const shR: P = { x: chest.x + TORSO_W / 2 - 1, y: chest.y + 2 }, shL: P = { x: chest.x - TORSO_W / 2 + 1, y: chest.y + 2 }
  const hpR: P = { x: hip.x + 4.5, y: hip.y }, hpL: P = { x: hip.x - 4.5, y: hip.y }
  // hands grip the rails, feet stand on the rungs near them
  const handX = top ? 16 : RAIL - 4
  const hR: P = { x: CX + handX + rh.lift * 3, y: y(rh.rung) }, hL: P = { x: CX - handX - lh.lift * 3, y: y(lh.rung) }
  const fR: P = { x: CX + 11 + rf.lift * 3, y: y(rf.rung) - 4 }, fL: P = { x: CX - 11 - lf.lift * 3, y: y(lf.rung) - 4 }
  const body: Body = {
    hip, chest, head: { x: chest.x, y: headY },
    arms: [bend(shR, hR, top ? 3 : 6, 3 * R), bend(shL, hL, top ? -3 : -6, 3 * R)],
    legs: [bend(hpR, fR, 5, 2.4 * R), bend(hpL, fL, -5, 2.4 * R)],
  }
  return body
}

/** The climber, feet at rung c; `win` blends into the winner's pose on the 12 rung. */
function Figure({ c, color, win, letter, look }: { c: number; color: string; win: boolean; letter: string; look: Look }) {
  const { k, t } = useWin(win)
  const b = k > 0 ? lerpBody(bodyAt(c, false), bodyAt(c, true), k) : bodyAt(c, false)
  // the tie swings with every move, and flutters a little once at the top
  const flap = lerp(Math.sin(c * Math.PI) * 2.5, Math.sin(t * 9) * 2 * Math.min(1, t * 2), k)
  return <Person look={look} b={b} color={color} letter={letter} flap={flap} win={k} ropeTo={-(TOP_RUNG + EXTRA) * R} />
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
            <Figure c={c} color={climber.color} win={top} letter={initial(climber.name)} look={climber.look ?? 'suit'} />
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

/** A standing figure for the podium, from behind; the winner raises its arms (once, softly). */
function Standing({ color, up, letter, look }: { color: string; up: boolean; letter: string; look: Look }) {
  const { k, t } = useWin(up, 200)
  const hip: P = { x: 0, y: -27 }
  const chest: P = { x: 0, y: -55 }
  const sh = TORSO_W / 2 - 1
  const pose = (raised: boolean): Body => ({
    hip, chest, head: { x: 0, y: chest.y - 7 - HEAD },
    // arms hang beside the body with a little air, or go up for the winner
    arms: raised
      ? [bend({ x: sh, y: chest.y + 2 }, { x: 19, y: -86 }, 4), bend({ x: -sh, y: chest.y + 2 }, { x: -19, y: -86 }, -4)]
      : [bend({ x: sh, y: chest.y + 2 }, { x: 18, y: -29 }, 2), bend({ x: -sh, y: chest.y + 2 }, { x: -18, y: -29 }, -2)],
    legs: [bend({ x: 4.5, y: hip.y }, { x: 7, y: -5 }, 2), bend({ x: -4.5, y: hip.y }, { x: -7, y: -5 }, -2)],
  })
  const b = up ? lerpBody(pose(false), pose(true), k) : pose(false)
  return (
    <svg viewBox="-34 -104 68 106" className="standing" aria-hidden>
      <Person look={look} b={b} color={color} letter={letter} flap={up ? Math.sin(t * 9) * 2 * k : 0} win={up ? k : 0} />
    </svg>
  )
}

/** The end: top three on a podium, the rest listed below. */
export function Podium({ climbers }: { climbers: Climber[] }) {
  const [first, second, third] = climbers
  const block = (c: Climber | undefined, place: number, height: number) =>
    c ? (
      <figure className={'step' + (c.me ? ' me' : '')}>
        <Standing color={c.color} up={place === 1} letter={initial(c.name)} look={c.look ?? 'suit'} />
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
        {block(second, 2, 51)}
        {block(first, 1, 78)}
        {block(third, 3, 32)}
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
