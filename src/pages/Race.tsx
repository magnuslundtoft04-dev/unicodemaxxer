// Race your friends: 2–5 players. Messages go through a free public MQTT
// broker (src/lib/room.ts), so it works between any networks; there is no
// server of our own. The host's browser is in charge: it keeps everyone's
// place on the ladder, ends the race (first to 12, or time) and relays scores.
//
// Each player climbs a ladder of Danish grades, −3 → 12. Every bit of a
// formula you get right moves you up a little; a solved formula is a hop. The
// first to reach 12 wins and the race stops for everyone; otherwise the
// highest on the ladder when time runs out wins.

import { useEffect, useMemo, useRef, useState } from 'react'
import { type Formula, type Level, type Subject } from '../data/formulas'
import { Pick } from '../components/Pick'
import { Run } from '../components/Run'
import { COLORS, Ladders, Podium, type Climber } from '../components/Ladder'
import { climbPosition, formulaSequence, formulaWeight, hintDelay, ladderTotal, randomSeed, store, TIME_OPTIONS, TOP, validTime } from '../lib/util'
import { LEVEL_OPTIONS, SUBJECT_OPTIONS } from './Practice'
import type { Room } from '../lib/room'

// the broker client is only loaded when you actually make or join a room
const loadRoom = () => import('../lib/room').then((m) => m.Room)

interface Settings {
  subject: Subject
  level: Level
  duration: number
}

interface Player {
  name: string
  order: number // join order: decides the hair colour
  pos: number // place on the ladder, 0 (−3) … TOP (12)
  hops: number // solved formulas
  gone?: boolean
}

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

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
const COUNTDOWN = 3
const MAX_PLAYERS = 5
const BEAT = 1000 // heartbeat
const LOST = 6000 // silent this long = gone
const ANSWER = 5000 // a room that doesn't answer a hello within this doesn't exist

function newCode() {
  return Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('')
}

function fresh(name: string, order: number): Player {
  return { name, order, pos: 0, hops: 0 }
}

export function Race() {
  const [name, setName] = useState<string>(store.get('name', ''))
  const [joinCode, setJoinCode] = useState('')
  const [phase, setPhase] = useState<Phase>('menu')
  const [role, setRole] = useState<'host' | 'guest' | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [myId, setMyId] = useState('')
  const [players, setPlayers] = useState<Record<string, Player>>({})
  const [settings, setSettings] = useState<Settings>({ subject: store.get('subject', 'stats'), level: store.get('level', 1), duration: validTime(store.get('raceDuration', 60), false) })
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
  const partialWeight = useRef(0)
  const lastSent = useRef(0)

  useEffect(() => () => closeRoom(), [])
  useEffect(() => store.set('name', name), [name])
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
    partialWeight.current = 0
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
    if (!name.trim()) return setError('pick a name first')
    setError('')
    go('connecting')
    const c = newCode()
    let r: Room<Msg>
    try {
      r = await (await loadRoom()).host<Msg>(c, onGuest)
    } catch {
      setError("couldn't reach the race server – check your internet and try again")
      return go('menu')
    }
    if (phaseRef.current !== 'connecting') return r.close() // left meanwhile
    room.current = r
    setRole('host')
    roleRef.current = 'host'
    setCode(c)
    setMyId(r.myId)
    myIdRef.current = r.myId
    updatePlayers({ [r.myId]: fresh(name.trim(), 0) })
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
      updatePlayers({ ...playersRef.current, [from]: fresh(msg.name.slice(0, 20), order) })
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
    const c = joinCode.trim().toUpperCase()
    if (!name.trim()) return setError('pick a name first')
    if (c.length !== 4) return setError('room codes are 4 letters')
    setError('')
    go('connecting')
    let r: Room<Msg>
    try {
      r = await (await loadRoom()).join<Msg>(c, onHost)
    } catch {
      setError("couldn't reach the race server – check your internet and try again")
      return go('menu')
    }
    if (phaseRef.current !== 'connecting') return r.close()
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
        setError(`no room called ${c}`)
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
      setError(msg.type === 'full' ? `room ${c} is full (${MAX_PLAYERS} players)` : `room ${c} is racing right now – join when they're done`)
      leave()
    } else if (msg.type === 'closed') {
      setError('the host left the room')
      leave()
    } else if (phaseRef.current === 'connecting' && msg.type !== 'lobby') {
      return // not let in yet
    } else if (msg.type === 'lobby') {
      if (!msg.players[myIdRef.current]) return // a lobby I'm not in (yet)
      updatePlayers(msg.players)
      setSettings(msg.settings)
      if (phaseRef.current !== 'countdown' && phaseRef.current !== 'running') go('lobby')
    } else if (msg.type === 'start') {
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
          setError('lost the connection to the host')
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
    for (const [id, pl] of Object.entries(playersRef.current)) if (!pl.gone) reset[id] = fresh(pl.name, pl.order)
    updatePlayers(reset)
    broadcast({ type: 'start', seed: s, settings, players: reset })
    startCountdown(s, settings)
  }

  function newGame() {
    const reset: Record<string, Player> = {}
    for (const [id, pl] of Object.entries(playersRef.current)) if (!pl.gone) reset[id] = fresh(pl.name, pl.order)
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
    partialWeight.current = fraction * formulaWeight(f)
    climb()
  }

  function onSolved(f: Formula) {
    solvedWeight.current += formulaWeight(f)
    partialWeight.current = 0
    const me = playersRef.current[myIdRef.current]
    if (me) playersRef.current = { ...playersRef.current, [myIdRef.current]: { ...me, hops: me.hops + 1 } }
    climb(true)
  }

  function timeUp() {
    if (roleRef.current === 'host') finishRace('time')
    else go('waiting')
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
    .map(([id, pl]) => ({ id, name: pl.name, pos: pl.pos, hops: pl.hops, color: COLORS[pl.order % COLORS.length], me: id === myId, gone: pl.gone }))
  const hostName = Object.values(players).find((pl) => pl.order === 0)?.name ?? 'the host'

  if (phase === 'menu' || phase === 'connecting') {
    return (
      <div className="page race">
        <h2>race</h2>
        <p>
          2 to {MAX_PLAYERS} players, same formulas, same clock. Climb from −3 to 12 – every bit you get right takes you
          up, and you reach 12 by finishing a formula. First to 12 wins; otherwise the highest when time runs out. Make a room and send the code to your friends.
        </p>
        <p>
          <label>
            your name{' '}
            <input className="line mono" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} />
          </label>
        </p>
        <p>
          <button onClick={host} disabled={phase === 'connecting'}>make a room</button>
          <span className="hint"> or </span>
          <input
            className="line mono code"
            placeholder="CODE"
            value={joinCode}
            maxLength={4}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && join()}
          />
          <button onClick={join} disabled={phase === 'connecting'}>join</button>
        </p>
        {phase === 'connecting' && <p className="hint">connecting…</p>}
        {error && <p className="err">{error}</p>}
      </div>
    )
  }

  if (phase === 'lobby') {
    const n = Object.keys(players).length
    return (
      <div className="page race">
        <p className="mono">
          room <b className="roomcode">{code}</b> <span className="hint">· send this code to the others</span>
        </p>
        <div className="settings">
          <Pick label="subject" options={SUBJECT_OPTIONS} value={settings.subject} disabled={role !== 'host'} onChange={(v) => changeSettings({ ...settings, subject: v })} />
          <Pick label="level" options={LEVEL_OPTIONS} value={settings.level} disabled={role !== 'host'} onChange={(v) => changeSettings({ ...settings, level: v })} />
          <Pick label="time" options={TIME_OPTIONS} value={settings.duration} disabled={role !== 'host'} onChange={(v) => changeSettings({ ...settings, duration: v })} />
        </div>
        <h3>
          in the room <span className="hint mono">{n}/{MAX_PLAYERS}</span>
        </h3>
        <Ladders climbers={climbers} />
        <p>
          {role === 'host' ? (
            <button onClick={start} disabled={n < 2}>
              {n < 2 ? 'waiting for someone to join…' : 'start'}
            </button>
          ) : (
            <span className="hint">waiting for {hostName} to start…</span>
          )}{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); leave() }}>leave</a>
        </p>
        {error && <p className="err">{error}</p>}
      </div>
    )
  }

  if (phase === 'podium' && end) {
    const ranked = [...climbers].sort((a, b) => (b.id === end.winner ? 1 : 0) - (a.id === end.winner ? 1 : 0) || b.pos - a.pos)
    const winner = ranked[0]
    return (
      <div className="page race result-race">
        <h2>{winner?.me ? 'congrats, you won.' : `congrats, ${winner?.name}.`}</h2>
        <p className="hint">{end.reason === 'top' ? `${winner?.name} reached 12 first.` : 'time ran out – highest on the ladder wins.'}</p>
        <Podium climbers={ranked} />
        <p>
          {role === 'host' ? <button onClick={newGame}>new game</button> : <span className="hint">waiting for {hostName} to start a new game…</span>}{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); leave() }}>leave</a>
        </p>
      </div>
    )
  }

  return (
    <div className="race">
      {phase === 'countdown' && <div className="countdown mono">{count}</div>}
      {phase === 'running' && (
        <Run
          key={seed}
          formulas={formulas}
          duration={settings.duration}
          startNow
          allowRestart={false}
          allowPeek={false}
          showPoints={false}
          hintAfter={hintDelay}
          onPartial={onPartial}
          onSolved={onSolved}
          onFinish={timeUp}
        />
      )}
      {phase === 'waiting' && <p className="page hint">time! waiting for the result…</p>}
      <Ladders climbers={climbers} />
    </div>
  )
}
