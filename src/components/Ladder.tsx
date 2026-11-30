// The race view: one ladder per player, from −3 at the bottom to 12 at the
// top, with a stick figure climbing it. Plain lines; the only colour is hair.

import { GRADES, TOP, gradeAt } from '../lib/util'
import { useT } from '../lib/i18n'

export const HAIR = ['#222222', '#8a5a2b', '#c9a03a', '#b8442e', '#8c8c8c']

export interface Climber {
  id: string
  name: string
  pos: number // 0 (−3) … TOP (12)
  hair: string
  me?: boolean
  gone?: boolean
  hops: number // goes up by one for every solved formula: the figure hops
}

const W = 110
const H = 230 // ladder height
const TOP_Y = 22
const RAIL_L = 40
const RAIL_R = 80

function rungY(i: number) {
  return TOP_Y + H - (i / TOP) * H
}

/** A stick figure with its feet at (0, 0). */
export function Stickman({ hair, pose }: { hair: string; pose: 'left' | 'right' | 'up' | 'stand' }) {
  const arms = {
    left: 'M0 -27 L-10 -43 M0 -27 L9 -16',
    right: 'M0 -27 L10 -43 M0 -27 L-9 -16',
    up: 'M0 -27 L-10 -44 M0 -27 L10 -44',
    stand: 'M0 -27 L-8 -14 M0 -27 L8 -14',
  }[pose]
  const legs = pose === 'stand' || pose === 'up' ? 'M0 -14 L-6 0 M0 -14 L6 0' : pose === 'left' ? 'M0 -14 L-7 -3 M0 -14 L6 0' : 'M0 -14 L7 -3 M0 -14 L-6 0'
  return (
    <g className="stickman" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
      <path d={legs} />
      <path d="M0 -14 L0 -30" />
      <path d={arms} />
      <circle cx={0} cy={-36} r={5.5} fill="var(--bg)" />
      <path d="M-5.5 -37 A5.5 5.5 0 0 1 5.5 -37" stroke={hair} strokeWidth={3.4} />
    </g>
  )
}

function pose(pos: number): 'left' | 'right' | 'up' | 'stand' {
  if (pos >= TOP) return 'up'
  if (pos <= 0) return 'stand'
  // swap arms every quarter rung, so any progress shows as movement
  return Math.floor(pos * 4) % 2 ? 'left' : 'right'
}

export function Ladders({ climbers }: { climbers: Climber[] }) {
  const t = useT()
  return (
    <div className="ladders">
      {climbers.map((c) => (
        <figure key={c.id} className={'ladder' + (c.me ? ' me' : '') + (c.gone ? ' gone' : '')}>
          <svg width={W} height={TOP_Y + H + 8} viewBox={`0 0 ${W} ${TOP_Y + H + 8}`} aria-hidden>
            <g stroke="currentColor" strokeWidth={1.2}>
              <line x1={RAIL_L} y1={TOP_Y - 6} x2={RAIL_L} y2={TOP_Y + H + 4} />
              <line x1={RAIL_R} y1={TOP_Y - 6} x2={RAIL_R} y2={TOP_Y + H + 4} />
              {GRADES.map((_, i) => (
                <line key={i} x1={RAIL_L} y1={rungY(i)} x2={RAIL_R} y2={rungY(i)} />
              ))}
            </g>
            {GRADES.map((g, i) => (
              <text key={g} x={RAIL_L - 7} y={rungY(i) + 4} textAnchor="end" className="rung">
                {g}
              </text>
            ))}
            <g className="climber" style={{ transform: `translate(${(RAIL_L + RAIL_R) / 2}px, ${rungY(c.pos)}px)` }}>
              <g key={c.hops} className={c.hops ? 'hop' : ''}>
                <Stickman hair={c.hair} pose={pose(c.pos)} />
              </g>
            </g>
          </svg>
          <figcaption>
            <span className="who">{c.name}</span>
            <span className="grade mono">{c.gone ? t.gone : gradeAt(c.pos)}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

/** The end: top three on a podium, the rest listed below. */
export function Podium({ climbers }: { climbers: Climber[] }) {
  const [first, second, third] = climbers
  const block = (c: Climber | undefined, place: number, height: number) =>
    c ? (
      <figure className={'step' + (c.me ? ' me' : '')}>
        <svg width={60} height={56} viewBox="-30 -50 60 56" aria-hidden>
          <Stickman hair={c.hair} pose={place === 1 ? 'up' : 'stand'} />
        </svg>
        <div className="block" style={{ height }}>
          <span className="place">{place}</span>
        </div>
        <figcaption>
          <span className="who">{c.name}</span>
          <span className="grade mono">{gradeAt(c.pos)}</span>
        </figcaption>
      </figure>
    ) : (
      <figure className="step empty" />
    )
  return (
    <>
      <div className="podium">
        {block(second, 2, 56)}
        {block(first, 1, 86)}
        {block(third, 3, 36)}
      </div>
      {climbers.length > 3 && (
        <ol className="rest mono" start={4}>
          {climbers.slice(3).map((c) => (
            <li key={c.id} className={c.me ? 'me' : ''}>
              {c.name} – {gradeAt(c.pos)}
            </li>
          ))}
        </ol>
      )}
    </>
  )
}
