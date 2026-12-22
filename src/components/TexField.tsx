// The answer field for LaTeX: plain source, as in any editor, and under it what
// LaTeX makes of it so far. Nothing is built up or closed for you.

import { useLayoutEffect, useMemo, type RefObject } from 'react'
import { renderLatex } from '../umath/compare'
import { parseLatex, type TexProblem } from '../umath/latex'
import { useT, type Strings } from '../lib/i18n'
import { MathView } from './MathView'

/** The longest answer in LaTeX is ~160 characters. */
const MAX_TEX = 1000

export function problemText(p: TexProblem, t: Strings): string {
  switch (p.kind) {
    case 'unknown': return t.texUnknown(p.what)
    case 'missingArg': return t.texMissingArg(p.what)
    case 'misplaced': return t.texMisplaced(p.what)
    default: return t.texProblem[p.kind]
  }
}

/** A text box as tall as what is in it. */
export function useFit(fieldRef: RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    const el = fieldRef.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = el.scrollHeight + 'px'
    }
    fit()
    let width = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [value, fieldRef])
}

interface Props {
  fieldRef: RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (v: string) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  placeholder: string | null
  ok: boolean
}

export function TexField({ fieldRef, value, onChange, onKeyDown, placeholder, ok }: Props) {
  const t = useT()
  const tex = useMemo(() => parseLatex(value), [value])
  const math = useMemo(() => (value.trim() ? renderLatex(value, tex) : ''), [value, tex])
  const problem = tex.problems[0]

  useFit(fieldRef, value)

  return (
    <>
      <label className={'answer tex-answer' + (ok ? ' ok' : '')}>
        <textarea
          ref={fieldRef}
          className="mono"
          rows={1}
          value={value}
          placeholder={placeholder ?? undefined}
          // a line break is a space to LaTeX, and the formula is one line
          onChange={(e) => e.target.value.length <= MAX_TEX && onChange(e.target.value.replace(/\r?\n/g, ' '))}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          aria-label={t.yourAnswer}
        />
      </label>
      <div className="tex-out">
        {math && <MathView mathml={math} fit />}
        <p className="hint" role="status">
          {problem ? problemText(problem, t) : tex.comment ? t.texComment : ''}
        </p>
      </div>
    </>
  )
}
