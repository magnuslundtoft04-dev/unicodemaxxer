import { useEffect, useMemo, useState } from 'react'
import { LEVELS, SUBJECTS, type Level, type Subject } from '../data/formulas'
import { Pick } from '../components/Pick'
import { Run } from '../components/Run'
import { useT, type Strings } from '../lib/i18n'
import { bestKey, cpm, formulaSequence, randomSeed, saveBest, store, TIMES, validTime, type RunResult } from '../lib/util'

// The three settings, shared by practice and the race lobby.
export const subjectOptions = (t: Strings) => SUBJECTS.map((s) => ({ value: s, label: t.subjectShort[s] }))
// levels are coloured green / yellow / red (classes lv1 lv2 lv3 in styles.css)
export const levelOptions = (t: Strings) => LEVELS.map((l) => ({ value: l, label: t.levels[l], tone: 'lv' + l }))
export const timeOptions = (t: Strings, zen: boolean) => [
  ...TIMES.map((d) => ({ value: d, label: t.seconds(d) })),
  ...(zen ? [{ value: 0, label: t.zen }] : []),
]

export function Practice() {
  const t = useT()
  const [subject, setSubject] = useState<Subject>(store.get('subject', 'stats'))
  const [level, setLevel] = useState<Level>(store.get('level', 1))
  const [duration, setDuration] = useState<number>(validTime(store.get('duration', 60)))
  const [seed, setSeed] = useState(randomSeed)
  const [result, setResult] = useState<{ r: RunResult; best: boolean } | null>(null)

  useEffect(() => {
    store.set('subject', subject)
    store.set('level', level)
    store.set('duration', duration)
  }, [subject, level, duration])

  const formulas = useMemo(() => formulaSequence(subject, level, seed), [subject, level, seed])

  function restart() {
    setResult(null)
    setSeed(randomSeed())
  }

  function change<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v)
      restart()
    }
  }

  // enter / esc on the result screen starts a new round
  useEffect(() => {
    if (!result) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault()
        restart()
      }
    }
    // listen from the next tick: the Esc that ended a zen round is still on its
    // way up to window and would otherwise skip the result screen at once
    const t = setTimeout(() => window.addEventListener('keydown', onKey))
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
    }
  }, [result])

  return (
    <>
      <div className="settings-wrap">
        <div className="settings">
          <Pick label={t.subject} options={subjectOptions(t)} value={subject} onChange={change(setSubject)} />
          <Pick label={t.level} options={levelOptions(t)} value={level} onChange={change(setLevel)} />
          <Pick label={t.time} options={timeOptions(t, true)} value={duration} onChange={change(setDuration)} />
        </div>
      </div>

      {result ? (
        <div className="result">
          <p className="big mono">
            {result.r.points} {t.pts}
            {result.best && <span className="newbest"> {t.newBest}</span>}
          </p>
          <p className="mono">{t.resultLine(result.r.solved, result.r.skipped, cpm(result.r))}</p>
          <p>
            <a href="#" onClick={(e) => { e.preventDefault(); restart() }}>{t.again}</a>{' '}
            <span className="hint">(enter)</span>
          </p>
        </div>
      ) : (
        <Run
          key={`${subject}-${level}-${duration}-${seed}`}
          formulas={formulas}
          duration={duration}
          onRestart={restart}
          onFinish={(r) => {
            const best = r.solved > 0 && saveBest(bestKey(subject, level, duration), r)
            setResult({ r, best })
          }}
        />
      )}
    </>
  )
}
