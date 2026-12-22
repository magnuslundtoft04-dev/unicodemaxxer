import { useState } from 'react'
import { LEVELS, SUBJECTS } from '../data/formulas'
import { Pick } from '../components/Pick'
import { validFormat, type Format } from '../lib/format'
import { useT } from '../lib/i18n'
import { bestKey, storedBests, store } from '../lib/util'
import { formatOptions } from './Practice'

const DURATIONS = [60, 120, 0]

export function Bests() {
  const t = useT()
  const bests = storedBests()
  const any = Object.keys(bests).length > 0
  // word and latex apart: they are not the same amount of typing
  const latex = Object.keys(bests).some((k) => k.endsWith('-latex'))
  const [format, setFormat] = useState<Format>(() => (latex ? validFormat(store.get('format', 'word')) : 'word'))

  return (
    <div className="page bests-page">
      <h2>{t.bestsTitle}</h2>
      <p className="hint">{t.bestsHint}</p>
      {!any && <p>{t.bestsNone}</p>}
      {latex && (
        <div className="settings-wrap">
          <div className="settings">
            <Pick label={t.format} options={formatOptions(t)} value={format} onChange={setFormat} />
          </div>
        </div>
      )}
      {any && (
        // the three subjects side by side (they wrap under each other on a phone)
        <div className="bests-row">
          {SUBJECTS.map((s) => (
            <table key={s} className="bests mono">
              <caption>{t.subjectLong[s]}</caption>
              <thead>
                <tr>
                  <th></th>
                  {DURATIONS.map((d) => (
                    <th key={d}>{d ? t.seconds(d) : t.zen}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((l) => (
                  <tr key={l}>
                    <th className={'lv' + l}>{t.levels[l]}</th>
                    {DURATIONS.map((d) => {
                      const b = bests[bestKey(s, l, d, format)]
                      return (
                        <td key={d} title={b ? t.bestTitle(b.solved, b.date) : ''}>
                          {b && typeof b.points === 'number' ? b.points : '–'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>
      )}
    </div>
  )
}
