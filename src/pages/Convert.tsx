import { useMemo, useRef, useState } from 'react'
import { Copy } from '../components/Copy'
import { MathView } from '../components/MathView'
import { Pick } from '../components/Pick'
import { problemText, useFit } from '../components/TexField'
import { FORMATS, type Format } from '../lib/format'
import { useT } from '../lib/i18n'
import { renderLatex, renderWord } from '../umath/compare'
import { fromLatex, fromWord, stripDelimiters } from '../umath/convert'

const START: Record<Format, string> = {
  latex: '\\bar{x}=\\frac{1}{n}\\sum_{i=1}^n x_i',
  word: 'x\\bar=1/n \\sum_(i=1)^n x_i',
}
const MAX = 2000

// LaTeX to Word and back: /latex-til-word/. Not in the menu – people come here
// from a search or a link, and it does one thing.
export function Convert() {
  const t = useT()
  const [from, setFrom] = useState<Format>('latex')
  const [text, setText] = useState(START.latex)
  const field = useRef<HTMLTextAreaElement>(null)
  useFit(field, text)
  const to: Format = from === 'latex' ? 'word' : 'latex'
  const source = from === 'latex' ? stripDelimiters(text) : text.trim()
  const made = useMemo(() => (source ? (from === 'latex' ? fromLatex(source) : fromWord(source)) : null), [source, from])
  const problem = made?.problems[0]

  function turn(next: Format) {
    // what came out goes in the other way
    setText(made && !problem && text !== START[from] ? made[next] : START[next])
    setFrom(next)
  }

  return (
    <div className="page help convert">
      <h2>{t.convertTitle}</h2>
      <p className="hint">{t.convertLead}</p>
      <div className="settings-wrap">
        <div className="settings">
          <Pick
            label={t.convertFrom}
            options={FORMATS.slice().reverse().map((f) => ({ value: f, label: t.convertWay[f] }))}
            value={from}
            onChange={turn}
          />
        </div>
      </div>
      <label className="answer tex-answer">
        <textarea
          ref={field}
          className="mono"
          rows={1}
          value={text}
          placeholder={from === 'latex' ? t.convertPasteTex : t.convertPasteWord}
          onChange={(e) => e.target.value.length <= MAX && setText(e.target.value)}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={from === 'latex' ? t.convertPasteTex : t.convertPasteWord}
        />
      </label>
      {made && (
        <>
          <div className="target">
            <MathView mathml={from === 'latex' ? renderLatex(source) : renderWord(source)} fit />
          </div>
          {problem ? (
            <p className="hint" role="status">{problemText(problem, t)}</p>
          ) : (
            <>
              <p><code className="made">{made[to]}</code></p>
              <p>
                <Copy label={to === 'word' ? t.copyWord : t.copyTex} text={made[to]} /> · <Copy label={t.copyEquation} text={made.mathml} />
              </p>
              <p className="hint">{to === 'word' ? t.convertHowWord : t.convertHowEquation}</p>
            </>
          )}
        </>
      )}
    </div>
  )
}
