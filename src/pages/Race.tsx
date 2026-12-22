// Race your friends: 2–10 players. Messages go through a free public MQTT
// broker (src/lib/room.ts), so it works between any networks; there is no
// server of our own. The host's browser is in charge: it keeps everyone's
// place on the ladder, ends the race (first to 12, or time) and relays scores.
//
// Each player climbs a ladder of Danish grades, −3 → 12. Every bit of a
// formula you get right moves you up a little; a solved formula is a hop. The
// first to reach 12 wins and the race stops for everyone; otherwise the
// highest on the ladder when time runs out wins.

import { track, trackReturn, trackSkip } from '../lib/track'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type Formula, type Level, type Subject } from '../data/formulas'
import { Copy } from '../components/Copy'
import { Pick } from '../components/Pick'
import { Run } from '../components/Run'
import { COLORS, LOOKS, Podium, type Climber, type Look } from '../components/Ladder'
import { Ruler } from '../components/Ruler'
import { GRADES, climbPosition, formulaSequence, formulaWeight, gradeIndex, hintDelay, ladderTotal, partialWeight as partialWeightOf, randomSeed, store, TOP, validLevel, validSubject, validTime } from '../lib/util'
import { useT, type Strings } from '../lib/i18n'
import { validFormat, type Format } from '../lib/format'
import { formatOptions, levelOptions, subjectOptions, timeOptions } from './Practice'
import type { Room } from '../lib/room'

// the broker client is only loaded when you actually make or join a room
const loadRoom = () => import('../lib/room').then((m) => m.Room)

interface Settings {
  subject: Subject
  level: Level
  duration: number
  format: Format // everyone in the room types the same
}

interface Player {
  name: string
  order: number // join order: decides the colour
  pos: number // place on the ladder, 0 (−3) … TOP (12)
  hops: number // solved formulas
  look?: Look // what their figure wears
  gone?: boolean
}

// errors are kept as "how to say it", so they follow the language switch
type Err = (t: Strings) => string

type End = { reason: 'top' | 'time'; winner: string }

type Msg =
  | { type: 'hello'; name: string }
  | { type: 'full' }
  | { type: 'busy' }
  | { type: 'lobby'; players: Record<string, Player>; settings: Settings }
  | { type: 'start'; seed: number; settings: Settings; players: Record<string, Player> }
  | { type: 'progress'; pos: number; hops: number }
  | { type: 'ping' }
  | { type: 'scores'; players: Record<string, Player> }
  | { type: 'end'; players: Record<string, Player>; end: End }
  | { type: 'bye' } // a guest left (also sent by the broker if their connection dies)
  | { type: 'closed' } // the host left (likewise)

type Phase = 'menu' | 'connecting' | 'lobby' | 'countdown' | 'running' | 'waiting' | 'podium'

const COUNTDOWN = 3
const MAX_PLAYERS = 10
const BEAT = 1000 // heartbeat
const LOST = 6000 // silent this long = gone
const ANSWER = 5000 // a room that doesn't answer a hello within this doesn't exist
const FINAL_WAIT = 700 // time's up: the host waits this long for the guests' last moves

function newCode() {
  // four digits: easy to read out loud and to type on a phone
  return String(Math.floor(Math.random() * 10000)).padStart(4, '0')
}

/** The room in an invite link, unicodemaxxer.com/#race/1234 ('' if there is none). */
function codeFromHash(): string {
  return /^#race\/(\d{4})$/.exec(location.hash)?.[1] ?? ''
}

function fresh(name: string, order: number, look?: Look): Player {
  return { name, order, pos: 0, hops: 0, look }
}

/** Outfits are handed out at random as players join (the host always wears the suit). */
const randomLook = (): Look => LOOKS[Math.floor(Math.random() * LOOKS.length)]

// ---- incoming messages ------------------------------------------------------
// Rooms are public topics on a public broker: anyone who knows (or guesses) a
// room code can publish to it. Everything that arrives is checked and cleaned
// first, so a made-up message can at worst be ignored – never crash the page or
// put nonsense (NaN, a huge name, a bad subject) on screen.

const num = (v: unknown, lo: number, hi: number, dflt = lo) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : dflt)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')

function cleanPlayers(v: unknown): Record<string, Player> | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const out: Record<string, Player> = {}
  for (const [id, raw] of Object.entries(v as Record<string, unknown>).slice(0, MAX_PLAYERS)) {
    if (!raw || typeof raw !== 'object') continue
    const pl = raw as Record<string, unknown>
    const name = str(pl.name, 20).trim()
    if (!name) continue
    out[id.slice(0, 40)] = {
      name,
      order: Math.round(num(pl.order, 0, 1000)),
      pos: num(pl.pos, 0, TOP),
      hops: Math.round(num(pl.hops, 0, 10000)),
      look: LOOKS.includes(pl.look as Look) ? (pl.look as Look) : undefined,
      gone: pl.gone === true || undefined,
    }
  }
  return out
}

function cleanSettings(v: unknown): Settings | null {
  if (!v || typeof v !== 'object') return null
  const st = v as Record<string, unknown>
  return { subject: validSubject(st.subject), level: validLevel(st.level), duration: validTime(st.duration), format: validFormat(st.format) }
}

export function cleanMsg(raw: unknown): Msg | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  switch (m.type) {
    case 'full': case 'busy': case 'ping': case 'bye': case 'closed':
      return { type: m.type }
    case 'hello': {
      const name = str(m.name, 20).trim()
      return name ? { type: 'hello', name } : null
    }
    case 'progress':
      return { type: 'progress', pos: num(m.pos, 0, TOP), hops: Math.round(num(m.hops, 0, 10000)) }
    case 'lobby': case 'scores': {
      const players = cleanPlayers(m.players)
      if (!players) return null
      if (m.type === 'scores') return { type: 'scores', players }
      const settings = cleanSettings(m.settings)
      return settings ? { type: 'lobby', players, settings } : null
    }
    case 'start': {
      const players = cleanPlayers(m.players)
      const settings = cleanSettings(m.settings)
      return players && settings ? { type: 'start', players, settings, seed: Math.round(num(m.seed, 0, 2 ** 31)) } : null
    }
    case 'end': {
      const players = cleanPlayers(m.players)
      const e = m.end as Record<string, unknown> | undefined
      if (!players || !e || (e.reason !== 'top' && e.reason !== 'time')) return null
      return { type: 'end', players, end: { reason: e.reason, winner: str(e.winner, 40) } }
    }
  }
  return null
}

export function Race() {
  const t = useT()
  const [name, setName] = useState<string>(() => { const n = store.get<unknown>('name', ''); return typeof n === 'string' ? n.slice(0, 20) : '' })
  const [joinCode, setJoinCode] = useState(codeFromHash)
  const [phase, setPhase] = useState<Phase>('menu')
  const [role, setRole] = useState<'host' | 'guest' | null>(null)
  const [code, setCode] = useState('')
  const [error, setErrorFn] = useState<Err | null>(null)
  const setError = (e: Err | null) => setErrorFn(() => e)
  const [myId, setMyId] = useState('')
  const [players, setPlayers] = useState<Record<string, Player>>({})
  const [settings, setSettings] = useState<Settings>(() => ({ subject: validSubject(store.get('subject', 'stats')), level: validLevel(store.get('level', 1)), duration: validTime(store.get('raceDuration', 60)), format: validFormat(store.get('format', 'word')) }))
  const [seed, setSeed] = useState(0)
  const [count, setCount] = useState(COUNTDOWN)
  const [end, setEnd] = useState<End | null>(null)

  const room = useRef<Room<Msg> | null>(null)
  const playersRef = useRef(players)
  const settingsRef = useRef(settings)
  const phaseRef = useRef(phase)
  const roleRef = useRef(role)
  const myIdRef = useRef(myId)
  const lastSeen = useRef<Record<string, number>>({}) // host: guests. guest: 'host'
  playersRef.current = players
  settingsRef.current = settings
  phaseRef.current = phase
  roleRef.current = role
  myIdRef.current = myId

  // my own climb
  const solvedWeight = useRef(0)
  const partialBest = useRef(0) // best match so far in the current formula
  const partialOf = useRef<Formula | null>(null)
  const partialWeight = useRef(0)
  const lastSent = useRef(0)
  const celebrated = useRef(0) // the highest grade I have been celebrated for
  const gradeUp = useRef<string | null>(null) // set when the formula just solved took me up a grade

  useEffect(() => () => closeRoom(), [])
  useEffect(() => store.set('name', name), [name])
  // an invite link opened while this page is already up
  useEffect(() => {
    const onHash = () => codeFromHash() && setJoinCode(codeFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => store.set('raceDuration', settings.duration), [settings.duration])

  const formulas = useMemo(() => formulaSequence(settings.subject, settings.level, seed), [settings, seed])
  const total = useMemo(() => ladderTotal(settings.subject, settings.level, settings.duration), [settings])

  // ---- networking -------------------------------------------------------

  /** To the other side: the host tells everyone, a guest tells the host. */
  function broadcast(msg: Msg) {
    const r = room.current
    if (!r) return
    if (roleRef.current === 'host') r.broadcast(msg)
    else r.send(msg)
  }

  function updatePlayers(next: Record<string, Player>) {
    playersRef.current = next
    setPlayers(next)
  }

  function go(p: Phase) {
    phaseRef.current = p
    setPhase(p)
  }

  function startCountdown(s: number, st: Settings) {
    solvedWeight.current = 0
    celebrated.current = 0
    gradeUp.current = null
    partialWeight.current = 0
    partialBest.current = 0
    partialOf.current = null
    setEnd(null)
    setSeed(s)
    setSettings(st)
    setCount(COUNTDOWN)
    go('countdown')
  }

  /** Host: the race is over. */
  function finishRace(reason: End['reason'], winnerId?: string) {
    if (phaseRef.current === 'podium' || phaseRef.current === 'lobby') return
    const ranking = Object.entries(playersRef.current).sort((a, b) => b[1].pos - a[1].pos || a[1].order - b[1].order)
    const e: End = { reason, winner: winnerId ?? ranking[0]?.[0] ?? '' }
    setEnd(e)
    go('podium')
    broadcast({ type: 'end', players: playersRef.current, end: e })
  }

  /** Host: someone moved on the ladder. */
  function moved(id: string, pos: number, hops: number) {
    const pl = playersRef.current[id]
    if (!pl || phaseRef.current !== 'running' && phaseRef.current !== 'waiting') return
    updatePlayers({ ...playersRef.current, [id]: { ...pl, pos, hops } })
    if (pos >= TOP) finishRace('top', id)
  }

  async function host() {
    if (!name.trim()) return setError((t) => t.errName)
    setError(null)
    go('connecting')
    let r: Room<Msg>
    try {
      r = await (await loadRoom()).host<Msg>(newCode, (from, raw) => { const m = cleanMsg(raw); if (m && typeof from === 'string') onGuest(from.slice(0, 40), m) })
    } catch {
      setError((t) => t.errServer)
      return go('menu')
    }
    if (phaseRef.current !== 'connecting') return r.close() // left meanwhile
    room.current = r
    setRole('host')
    roleRef.current = 'host'
    setCode(r.code)
    setMyId(r.myId)
    myIdRef.current = r.myId
    updatePlayers({ [r.myId]: fresh(name.trim(), 0, 'suit') })
    track('race-create')
    go('lobby')
  }

  /** Host: a message from a guest. */
  function onGuest(from: string, msg: Msg) {
    lastSeen.current[from] = Date.now()
    if (msg.type === 'hello') {
      if (playersRef.current[from]) return
      const n = Object.keys(playersRef.current).length
      // no joining a full room or a race that is already going
      const refuse: Msg | null = n >= MAX_PLAYERS ? { type: 'full' } : phaseRef.current !== 'lobby' ? { type: 'busy' } : null
      if (refuse) {
        delete lastSeen.current[from]
        return room.current?.sendTo(from, refuse)
      }
      const order = Math.max(...Object.values(playersRef.current).map((x) => x.order)) + 1
      updatePlayers({ ...playersRef.current, [from]: fresh(msg.name.slice(0, 20), order, randomLook()) })
      broadcast({ type: 'lobby', players: playersRef.current, settings: settingsRef.current })
    } else if (!playersRef.current[from]) {
      delete lastSeen.current[from] // not in the room (refused, or already dropped)
    } else if (msg.type === 'progress') {
      moved(from, msg.pos, msg.hops)

    } else if (msg.type === 'bye') {
      dropGuest(from)
    }
  }

  /** Host: a guest left or went silent. In the lobby they go; in a race they stay, greyed out. */
  function dropGuest(id: string) {
    delete lastSeen.current[id]
    const pl = playersRef.current[id]
    if (!pl) return
    const next = { ...playersRef.current }
    if (phaseRef.current === 'lobby' || phaseRef.current === 'podium') delete next[id]
    else next[id] = { ...pl, gone: true }
    updatePlayers(next)
    if (phaseRef.current === 'lobby') broadcast({ type: 'lobby', players: next, settings: settingsRef.current })
    else broadcast({ type: 'scores', players: next })
  }

  async function join() {
    const c = joinCode.replace(/\D/g, '')
    if (!name.trim()) return setError((t) => t.errName)
    if (c.length !== 4) return setError((t) => t.errCode)
    setError(null)
    go('connecting')
    let r: Room<Msg>
    try {
      r = await (await loadRoom()).join<Msg>(c, (raw) => { const m = cleanMsg(raw); if (m) onHost(m) })
    } catch {
      setError((t) => t.errServer)
      return go('menu')
    }
    if (phaseRef.current !== 'connecting') return r.close()
    track('race-join')
    room.current = r
    setMyId(r.myId)
    myIdRef.current = r.myId
    setRole('guest')
    roleRef.current = 'guest'
    setCode(c)
    r.send({ type: 'hello', name: name.trim() })
    // no answer: there is no such room
    setTimeout(() => {
      if (room.current === r && phaseRef.current === 'connecting') {
        setError((t) => t.errNoRoom(c))
        leave()
      }
    }, ANSWER)
  }

  /** Guest: a message from the host. */
  function onHost(msg: Msg) {
    lastSeen.current.host = Date.now()
    const c = room.current?.code ?? ''
    if (msg.type === 'full' || msg.type === 'busy') {
      if (phaseRef.current !== 'connecting') return
      setError(msg.type === 'full' ? (t) => t.errFull(c, MAX_PLAYERS) : (t) => t.errBusy(c))
      leave()
    } else if (msg.type === 'closed') {
      setError((t) => t.errHostLeft)
      leave()
    } else if (phaseRef.current === 'connecting' && msg.type !== 'lobby') {
      return // not let in yet
    } else if (msg.type === 'lobby') {
      if (!msg.players[myIdRef.current]) return // a lobby I'm not in (yet)
      updatePlayers(msg.players)
      setSettings(msg.settings)
      if (phaseRef.current !== 'countdown' && phaseRef.current !== 'running') go('lobby')
    } else if ((msg.type === 'start' || msg.type === 'scores' || msg.type === 'end') && !msg.players[myIdRef.current]) {
      return // not about a room I'm in (or made up by someone else on the broker)
    } else if (msg.type === 'start') {
      if (phaseRef.current !== 'lobby') return
      updatePlayers(msg.players)
      startCountdown(msg.seed, msg.settings)
    } else if (msg.type === 'scores') {
      // keep my own place as I know it best; take everyone else's from the host
      const mine = playersRef.current[myIdRef.current]
      updatePlayers(mine && msg.players[myIdRef.current] ? { ...msg.players, [myIdRef.current]: { ...msg.players[myIdRef.current], pos: mine.pos, hops: mine.hops } } : msg.players)
    } else if (msg.type === 'end') {
      updatePlayers(msg.players)
      setEnd(msg.end)
      go('podium')
    }
  }

  function closeRoom() {
    const r = room.current
    room.current = null
    // say goodbye properly; if we can't, the broker sends it for us
    r?.close(() => (roleRef.current === 'host' ? r.broadcast({ type: 'closed' }) : r.send({ type: 'bye' })))
  }

  function leave() {
    go('menu') // first, so nothing that arrives meanwhile is acted on
    closeRoom()
    lastSeen.current = {}
    setRole(null)
    roleRef.current = null
    setCode('')
    setEnd(null)
    updatePlayers({})
  }

  // Heartbeat: the host tells everyone the scores every second and notices
  // guests that went quiet (closed the tab, lost wifi); guests ping the host
  // and notice when it is gone. Nobody can leave the others stuck.
  useEffect(() => {
    if (!role || phase === 'menu' || phase === 'connecting') return
    const t = setInterval(() => {
      const now = Date.now()
      if (roleRef.current === 'host') {
        for (const id of Object.keys(lastSeen.current)) if (now - lastSeen.current[id] > LOST) dropGuest(id)
        if (phaseRef.current === 'lobby') broadcast({ type: 'lobby', players: playersRef.current, settings: settingsRef.current })
        else if (phaseRef.current !== 'podium') broadcast({ type: 'scores', players: playersRef.current })
        else broadcast({ type: 'ping' })
      } else {
        if (now - (lastSeen.current.host ?? now) > LOST) {
          setError((t) => t.errLost)
          leave()
          return
        }
        const me = playersRef.current[myIdRef.current]
        if (me && (phaseRef.current === 'running' || phaseRef.current === 'waiting')) broadcast({ type: 'progress', pos: me.pos, hops: me.hops })
        else broadcast({ type: 'ping' })
      }
    }, BEAT)
    return () => clearInterval(t)
  }, [role, phase])

  function start() {
    const s = randomSeed()
    const reset: Record<string, Player> = {}
    for (const [id, pl] of Object.entries(playersRef.current)) if (!pl.gone) reset[id] = fresh(pl.name, pl.order, pl.look)
    updatePlayers(reset)
    broadcast({ type: 'start', seed: s, settings, players: reset })
    track(`race-start/${settings.subject}/${settings.level}` + (settings.format === 'latex' ? '/latex' : ''))
    startCountdown(s, settings)
  }

  function newGame() {
    const reset: Record<string, Player> = {}
    for (const [id, pl] of Object.entries(playersRef.current)) if (!pl.gone) reset[id] = fresh(pl.name, pl.order, pl.look)
    updatePlayers(reset)
    setEnd(null)
    go('lobby')
    broadcast({ type: 'lobby', players: reset, settings })
  }

  function changeSettings(s: Settings) {
    setSettings(s)
    broadcast({ type: 'lobby', players: playersRef.current, settings: s })
  }

  // ---- my climb -------------------------------------------------------------

  function climb(force = false) {
    const id = myIdRef.current
    const me = playersRef.current[id]
    if (!me) return
    const pos = climbPosition(solvedWeight.current, partialWeight.current, total)
    const hops = me.hops
    if (roleRef.current === 'host') {
      moved(id, pos, hops)
    } else {
      updatePlayers({ ...playersRef.current, [id]: { ...me, pos } })
      const now = Date.now()
      if (force || now - lastSent.current > 200) {
        lastSent.current = now
        broadcast({ type: 'progress', pos, hops })
      }
    }
  }

  function onPartial(fraction: number, f: Formula) {
    // within one formula the figure only goes up: half-typed commands
    // (\su… before \sum) would otherwise make it twitch down and up again.
    // Skipping to the next formula starts from 0 again.
    if (f !== partialOf.current || fraction === 0) partialBest.current = 0
    partialOf.current = f
    partialBest.current = Math.max(partialBest.current, fraction)
    // every right symbol moves you a little, up to just over half of the
    // formula's share; finishing it gives the rest as one clear step
    partialWeight.current = partialWeightOf(partialBest.current, f, settings.format)
    climb()
  }

  function onSolved(f: Formula) {
    solvedWeight.current += formulaWeight(f, settings.format)
    partialWeight.current = 0
    partialBest.current = 0
    partialOf.current = null
    // done with the formula AND on a higher grade than ever before: that is the moment
    const g = gradeIndex(climbPosition(solvedWeight.current, 0, total))
    gradeUp.current = g > celebrated.current ? GRADES[g] : null
    celebrated.current = Math.max(celebrated.current, g)
    const me = playersRef.current[myIdRef.current]
    if (me) playersRef.current = { ...playersRef.current, [myIdRef.current]: { ...me, hops: me.hops + 1 } }
    climb(true)
  }

  function timeUp() {
    if (roleRef.current === 'host') {
      // give the guests' last moves a moment to arrive, so nobody's figure
      // drops back to an older place at the end
      go('waiting')
      setTimeout(() => finishRace('time'), FINAL_WAIT)
    } else {
      climb(true) // send my final place right away
      go('waiting')
    }
  }

  // ---- countdown ----------------------------------------------------------

  useEffect(() => {
    if (phase !== 'countdown') return
    if (count <= 0) {
      go('running')
      return
    }
    const t = setTimeout(() => setCount((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, count])

  // ---- view -------------------------------------------------------------------

  const climbers: Climber[] = Object.entries(players)
    .sort((a, b) => a[1].order - b[1].order)
    // colours in join order; with 10 colours for 10 places, nobody in the room shares one
    .map(([id, pl], i) => ({ id, name: pl.name, pos: pl.pos, hops: pl.hops, look: pl.look, color: COLORS[i % COLORS.length], me: id === myId, gone: pl.gone }))
  const hostName = Object.values(players).find((pl) => pl.order === 0)?.name ?? t.theHost

  if (phase === 'menu' || phase === 'connecting') {
    return (
      <div className="page race race-menu">
        <h2>{t.raceTitle}</h2>
        <p className="race-intro">{t.raceIntro(MAX_PLAYERS)}</p>
        <label className="race-name">
          <span className="pick-label">{t.yourName}</span>
          <input className="line mono" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="race-actions">
          <button onClick={host} disabled={phase === 'connecting'}>{t.makeRoom}</button>
          <span className="hint">{t.or}</span>
          <input
            className="line mono code"
            placeholder={t.code}
            value={joinCode}
            maxLength={4}
            inputMode="numeric"
            pattern="[0-9]*"
            onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, ''))}
            onKeyDown={(e) => e.key === 'Enter' && join()}
          />
          <button onClick={join} disabled={phase === 'connecting'}>{t.join}</button>
        </div>
        {phase === 'connecting' && <p className="hint">{t.connecting}</p>}
        {error && <p className="err">{error(t)}</p>}
      </div>
    )
  }

  if (phase === 'lobby') {
    const n = Object.keys(players).length
    return (
      <div className="page race">
        <p className="mono">
          {t.room} <b className="roomcode">{code}</b> <span className="hint">· {t.sendCode} <Copy label={t.copyLink} text={`${location.origin}${location.pathname}#race/${code}`} /></span>
        </p>
        <div className="settings-wrap">
          <div className="settings">
            <Pick label={t.subject} options={subjectOptions(t)} value={settings.subject} disabled={role !== 'host'} onChange={(v) => changeSettings({ ...settings, subject: v })} />
            <Pick label={t.level} options={levelOptions(t)} value={settings.level} disabled={role !== 'host'} onChange={(v) => changeSettings({ ...settings, level: v })} />
            <Pick label={t.time} options={timeOptions(t, t.firstTo12)} value={settings.duration} disabled={role !== 'host'} onChange={(v) => changeSettings({ ...settings, duration: v })} />
            <Pick label={t.format} options={formatOptions(t)} value={settings.format} disabled={role !== 'host'} onChange={(v) => changeSettings({ ...settings, format: v })} />
          </div>
        </div>
        <h3>
          {t.inTheRoom} <span className="hint mono">{n}/{MAX_PLAYERS}</span>
        </h3>
        <Ruler climbers={climbers} lobby />
        <p>
          {role === 'host' && n >= 2 ? (
            <button onClick={start}>{t.start}</button>
          ) : role === 'host' ? (
            <span className="hint">{t.waitingJoin}</span>
          ) : (
            <span className="hint">{t.waitingStart(hostName)}</span>
          )}{' '}
          <a href="#" className="leave" onClick={(e) => { e.preventDefault(); leave() }}>{t.leave}</a>
        </p>
        {error && <p className="err">{error(t)}</p>}
      </div>
    )
  }

  if (phase === 'podium' && end) {
    const ranked = [...climbers].sort((a, b) => (b.id === end.winner ? 1 : 0) - (a.id === end.winner ? 1 : 0) || b.pos - a.pos)
    const winner = ranked[0]
    return (
      <div className="page race result-race">
        <h2>{winner?.me ? t.youWon : t.congrats(winner?.name ?? '')}</h2>
        <p className="hint">{end.reason === 'top' ? t.reachedTop(winner?.name ?? '') : t.timeRanOut}</p>
        <Podium climbers={ranked} />
        <p>
          {role === 'host' ? <button onClick={newGame}>{t.newGame}</button> : <span className="hint">{t.waitingNewGame(hostName)}</span>}{' '}
          <a href="#" className="leave" onClick={(e) => { e.preventDefault(); leave() }}>{t.leave}</a>
        </p>
      </div>
    )
  }

  return (
    <div className="race">
      <Ruler climbers={climbers} />
      {phase === 'countdown' && <div className="countdown mono" key={count}>{count}</div>}
      {phase === 'running' && (
        <Run
          key={seed}
          formulas={formulas}
          duration={settings.duration}
          format={settings.format}
          untimedLabel={t.firstTo12}
          allowStop={false}
          startNow
          allowRestart={false}
          allowPeek={false}
          showPoints={false}
          hintAfter={(f) => hintDelay(f, settings.format)}
          onPartial={onPartial}
          onSolved={onSolved}
          reward={() => {
            const g = gradeUp.current
            gradeUp.current = null
            return g ? t.gradeUp(g) : null
          }}
          onSkip={(f) => trackSkip(f, settings.format)}
          onStart={() => trackReturn()}
          onFinish={timeUp}
        />
      )}
      {phase === 'waiting' && <p className="page hint">{t.waitingResult}</p>}
    </div>
  )
}
