import { APP_PATHS, practiceLink, SITE } from '../lib/site'
import { roundKey, track, trackReturn, trackSkip } from '../lib/track'
import { useEffect, useMemo, useState } from 'react'
import { LEVELS, SUBJECTS, type Formula, type Level, type Subject } from '../data/formulas'
import { Copy } from '../components/Copy'
import { Pick } from '../components/Pick'
import { Run } from '../components/Run'
import { useLang, useT, type Strings } from '../lib/i18n'
import { FORMATS, validFormat, type Format } from '../lib/format'
import { bestKey, formulaSequence, notationsPerMinute, randomSeed, saveBest, store, TIMES, subjectFromHash, validLevel, validSubject, validTime, type RunResult } from '../lib/util'

// The settings, shared by practice and the race lobby.
export const subjectOptions = (t: Strings) => SUBJECTS.map((s) => ({ value: s, label: t.subjectShort[s] }))
// levels are coloured green / yellow / red (classes lv1 lv2 lv3 in styles.css)
export const levelOptions = (t: Strings) => LEVELS.map((l) => ({ value: l, label: t.levels[l], tone: 'lv' + l }))
// 0 = no clock: "flow-state" in practice, "first to 12" in a race
export const timeOptions = (t: Strings, untimed: string) => [
  ...TIMES.map((d) => ({ value: d, label: t.seconds(d) })),
  { value: 0, label: untimed },
]

export const formatOptions = (t: Strings) => FORMATS.map((f) => ({ value: f, label: t.formats[f] }))

export function Practice() {
  const t = useT()
  const lang = useLang()
  // a link can pick the subject, one formula to start with, and the format
  const [link] = useState(() => practiceLink(location.hash))
  const [first, setFirst] = useState<Formula | null>(link.formula)
  const [subject, setSubject] = useState<Subject>(() => link.formula?.subject ?? subjectFromHash(location.hash) ?? validSubject(store.get('subject', 'stats')))
  const [level, setLevel] = useState<Level>(() => link.formula?.level ?? validLevel(store.get('level', 1)))
  const [duration, setDuration] = useState<number>(() => validTime(store.get('duration', 60)))
  const [format, setFormat] = useState<Format>(() => link.format ?? validFormat(store.get('format', 'word')))
  const [seed, setSeed] = useState(randomSeed)
  const [result, setResult] = useState<{ r: RunResult; best: boolean } | null>(null)

  useEffect(() => {
    store.set('subject', subject)
    store.set('level', level)
    store.set('duration', duration)
    store.set('format', format)
  }, [subject, level, duration, format])

  // a link to #practice/makro while the page is already open switches subject too
  useEffect(() => {
    const onHash = () => {
      const { formula, format } = practiceLink(location.hash)
      const s = formula?.subject ?? subjectFromHash(location.hash)
      if (!s && !format) return
      if (s) setSubject(s)
      if (formula) setLevel(formula.level)
      if (format) setFormat(format)
      restart()
      setFirst(formula)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const formulas = useMemo(() => {
    const all = formulaSequence(subject, level, seed)
    return first ? [first, ...all.filter((f, i) => i || f !== first)] : all
  }, [subject, level, seed, first])

  function restart() {
    setResult(null)
    setFirst(null)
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
          <Pick label={t.time} options={timeOptions(t, t.zen)} value={duration} onChange={change(setDuration)} />
          <Pick label={t.format} options={formatOptions(t)} value={format} onChange={change(setFormat)} />
        </div>
      </div>

      {result ? (
        <div className="result">
          <p className="big mono">
            {result.r.points} {t.pts}
            {result.best && <span className="newbest"> {t.newBest}</span>}
          </p>
          <p className="mono">{t.resultLine(result.r.solved, result.r.skipped, notationsPerMinute(result.r))}</p>
          <p>
            <a href="#" onClick={(e) => { e.preventDefault(); restart() }}>{t.again}</a>{' '}
            <span className="hint">(enter)</span>
            {result.r.solved > 0 && (
              <>
                {' '}· <Copy
                  label={t.copyResult}
                  text={t.share(
                    result.r.points,
                    [t.subjectLong[subject], t.levels[level], ...(format === 'latex' ? [t.formats.latex] : [])].join(', '),
                    duration ? t.seconds(duration) : t.zen,
                    `${SITE}${APP_PATHS[lang].home}#practice/${t.subjectShort[subject]}${format === 'latex' ? '/latex' : ''}`,
                  )}
                />
              </>
            )}
          </p>
        </div>
      ) : (
        <Run
          key={`${subject}-${level}-${duration}-${format}-${seed}`}
          formulas={formulas}
          duration={duration}
          format={format}
          onRestart={restart}
          onStart={() => {
            track(`round-start/${roundKey(subject, level, duration, format)}`)
            trackReturn()
          }}
          onSkip={(f) => trackSkip(f, format)}
          onFinish={(r) => {
            track(`round-finish/${roundKey(subject, level, duration, format)}`, `${r.solved} solved`)
            const best = r.solved > 0 && saveBest(bestKey(subject, level, duration, format), r)
            setResult({ r, best })
          }}
        />
      )}
    </>
  )
}
