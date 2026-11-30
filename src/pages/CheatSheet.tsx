import { renderWord } from '../umath/compare'
import { MathView } from '../components/MathView'
import { CHEATSHEET } from '../data/cheatsheet'
import { useLang, useT } from '../lib/i18n'

export function CheatSheet() {
  const t = useT()
  const lang = useLang()
  return (
    <div className="page">
      <h2>{t.helpTitle}</h2>
      <p className="hint">{t.helpLead}</p>

      {CHEATSHEET.map((s) => (
        <table key={s.en} className="cheat">
          <caption>{s[lang]}</caption>
          <tbody>
            {s.rows.map((row) => (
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
      ))}
    </div>
  )
}
