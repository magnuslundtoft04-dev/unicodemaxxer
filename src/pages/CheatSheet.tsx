import { useState } from 'react'
import { renderLatex, renderWord } from '../umath/compare'
import { MathView } from '../components/MathView'
import { Pick } from '../components/Pick'
import { cheatFor } from '../data/cheatsheet'
import { LEVELS, type Subject } from '../data/formulas'
import { validFormat, type Format } from '../lib/format'
import { useLang, useT } from '../lib/i18n'
import { whereAmI } from '../lib/site'
import { store } from '../lib/util'
import { formatOptions, subjectOptions } from './Practice'

// How to type it: for one subject, what you need at basic, then what mid adds,
// then what maxx adds. Starts on the subject you practise; picking another one
// here doesn't change that.
export function CheatSheet() {
  const t = useT()
  const lang = useLang()
  const [subject, setSubject] = useState<Subject>(store.get('subject', 'stats'))
  // /latex/ and /en/latex/ open the LaTeX table
  const [format, setFormat] = useState<Format>(() => (whereAmI(location.pathname).page === 'latex' ? 'latex' : validFormat(store.get('format', 'word'))))
  const rows = cheatFor(subject, format)

  return (
    <div className="page help">
      <h2>{t.helpTitle[format]}</h2>
      <p className="hint">{t.helpLead[format]}</p>
      <div className="settings-wrap">
        <div className="settings">
          <Pick label={t.subject} options={subjectOptions(t)} value={subject} onChange={setSubject} />
          <Pick label={t.format} options={formatOptions(t)} value={format} onChange={setFormat} />
        </div>
      </div>

      {LEVELS.map((l) => (
        <section key={l} className="help-level">
          <h3 className={'lv' + l}>{t.levels[l]}</h3>
          {rows[l].length ? (
            <table className={format === 'latex' ? 'cheat tex' : 'cheat'}>
              <tbody>
                {rows[l].map((row) => (
                  <tr key={row.src}>
                    <td className="mono src">{row.src}</td>
                    <td className="res">
                      <MathView mathml={(format === 'latex' ? renderLatex : renderWord)(row.src)} />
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
