import { LEVELS, SUBJECTS } from '../data/formulas'
import { useT } from '../lib/i18n'
import { bestKey, store, type Best } from '../lib/util'

const DURATIONS = [60, 120, 0]

export function Bests() {
  const t = useT()
  const bests = store.get<Record<string, Best>>('bests', {})
  const any = Object.keys(bests).length > 0

  return (
    <div className="page bests-page">
      <h2>{t.bestsTitle}</h2>
      <p className="hint">{t.bestsHint}</p>
      {!any && <p>{t.bestsNone}</p>}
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
                      const b = bests[bestKey(s, l, d)]
                      return (
                        <td key={d} title={b ? t.bestTitle(b.solved, b.date) : ''}>
                          {b ? b.points : '–'}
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
