import { useState } from 'react'
import { renderWord } from '../umath/compare'
import { MathView } from '../components/MathView'
import { Pick } from '../components/Pick'
import { cheatFor } from '../data/cheatsheet'
import { LEVELS, type Subject } from '../data/formulas'
import { useLang, useT } from '../lib/i18n'
import { store } from '../lib/util'
import { subjectOptions } from './Practice'

// How to type it: for one subject, what you need at basic, then what mid adds,
// then what maxx adds. Starts on the subject you practise; picking another one
// here doesn't change that.
export function CheatSheet() {
  const t = useT()
  const lang = useLang()
  const [subject, setSubject] = useState<Subject>(store.get('subject', 'stats'))
  const rows = cheatFor(subject)

  return (
    <div className="page help">
      <h2>{t.helpTitle}</h2>
      <p className="hint">{t.helpLead}</p>
      <div className="settings-wrap">
        <div className="settings">
          <Pick label={t.subject} options={subjectOptions(t)} value={subject} onChange={setSubject} />
        </div>
      </div>

      {LEVELS.map((l) => (
        <section key={l} className="help-level">
          <h3 className={'lv' + l}>{t.levels[l]}</h3>
          {rows[l].length ? (
            <table className="cheat">
              <tbody>
                {rows[l].map((row) => (
                  <tr key={row.src}>
                    <td className="mono src">{row.src}</td>
                    <td className="res">
                      <MathView mathml={renderWord(row.src)} />
                    </td>
                    <td className="hint">{row[lang]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="hint">{t.nothingNew}</p>
          )}
        </section>
      ))}
    </div>
  )
}
