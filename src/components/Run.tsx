// One round of typing: shows a formula, checks what you type, moves on.
// Used by both practice and race.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Formula } from '../data/formulas'
import { matches, renderLive, renderWord } from '../umath/compare'
import { applyInput, backspace, deleteForward, moveCaret, moveVertical, snapCaret, type Edit } from '../umath/word'
import { formatTime, formulaPoints, type RunResult } from '../lib/util'
import { MathView } from './MathView'
import { caretBox, posFromPoint, type CaretBox } from './caret'

interface Props {
  formulas: Formula[]
  duration: number // seconds, 0 = zen
  startNow?: boolean // race: clock runs from mount, not first key
  allowRestart?: boolean
  onRestart?: () => void
  onProgress?: (r: RunResult) => void
  onFinish: (r: RunResult) => void
}

export function Run({ formulas, duration, startNow, allowRestart = true, onRestart, onProgress, onFinish }: Props) {
  const [idx, setIdx] = useState(0)
  const [input, setInput] = useState('')
  const [startedAt, setStartedAt] = useState<number | null>(startNow ? Date.now() : null)
  const [now, setNow] = useState(Date.now())
  const [result, setResult] = useState<RunResult>({ solved: 0, skipped: 0, points: 0, chars: 0, seconds: 0 })
  const [flash, setFlash] = useState(false)
  const [peeked, setPeeked] = useState(false)
  const done = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const fieldRef = useRef<HTMLLabelElement>(null)
  const [caret, setCaret] = useState(0) // position in the typed text
  const [caretAt, setCaretAt] = useState<CaretBox | null>(null)

  const formula = formulas[idx % formulas.length]
  const target = useMemo(() => renderWord(formula.src), [formula])
  const live = useMemo(() => (input ? renderLive(input) : ''), [input])

  const elapsed = startedAt ? (now - startedAt) / 1000 : 0
  const left = duration ? duration - elapsed : 0

  useEffect(() => inputRef.current?.focus(), [])

  // The caret: arrow keys, Home/End and clicks move it, like in Word. The
  // browser's own caret in the hidden input is kept in step with ours.
  function readCaret() {
    const el = inputRef.current
    if (!el || el.selectionStart !== el.selectionEnd) return
    const p = snapCaret(el.value, el.selectionEnd ?? 0)
    if (p !== caret) setCaret(p)
  }

  useLayoutEffect(() => {
    const el = inputRef.current
    if (el && document.activeElement === el && el.selectionStart === el.selectionEnd && el.selectionEnd !== caret) {
      el.setSelectionRange(caret, caret)
    }
    setCaretAt(fieldRef.current && input ? caretBox(fieldRef.current, caret, input.length) : null)
  }, [live, caret, input])

  function edit(e: Edit) {
    setCaret(e.p)
    if (e.s !== input) change(e.s, e.p)
  }

  function onMouseDown(e: React.MouseEvent) {
    const el = inputRef.current
    if (!el || !fieldRef.current) return
    e.preventDefault()
    const pos = snapCaret(input, posFromPoint(fieldRef.current, e.clientX, e.clientY, input.length))
    el.focus()
    el.setSelectionRange(pos, pos)
    setCaret(pos)
  }

  useEffect(() => {
    if (!startedAt || done.current) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [startedAt])

  function finish(r: RunResult) {
    if (done.current) return
    done.current = true
    onFinish({ ...r, seconds: startedAt ? Math.min(duration || Infinity, (Date.now() - startedAt) / 1000) : 0 })
  }

  useEffect(() => {
    if (duration && startedAt && left <= 0) finish(result)
  })

  function next(skip: boolean) {
    setIdx((i) => i + 1)
    setInput('')
    setCaret(0)
    setPeeked(false)
    if (skip) {
      const r = { ...result, skipped: result.skipped + 1 }
      setResult(r)
      onProgress?.(r)
    }
  }

  // the browser changed the hidden input: redo it the Word way
  function onChange(el: HTMLInputElement) {
    if (flash || done.current) return
    const e = applyInput({ s: input, p: caret }, el.value, el.selectionEnd ?? el.value.length)
    change(e.s, e.p)
  }

  function change(value: string, p: number) {
    if (flash || done.current) return
    if (!startedAt && value) setStartedAt(Date.now())
    setInput(value)
    setCaret(p)
    if (matches(value, formula.src)) {
      const r = {
        ...result,
        solved: result.solved + 1,
        points: result.points + (peeked ? 0 : formulaPoints(formula)),
        chars: result.chars + value.length,
      }
      setResult(r)
      onProgress?.(r)
      setFlash(true)
      setTimeout(() => {
        setFlash(false)
        next(false)
      }, 260)
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const plain = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey
    const collapsed = inputRef.current?.selectionStart === inputRef.current?.selectionEnd
    if (plain && collapsed && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      edit({ s: input, p: moveCaret(input, caret, e.key === 'ArrowLeft' ? -1 : 1) })
    } else if (plain && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const p = moveVertical(input, caret, e.key === 'ArrowUp' ? -1 : 1)
      if (p !== null) edit({ s: input, p })
    } else if (plain && collapsed && e.key === 'Backspace') {
      const r = backspace({ s: input, p: caret })
      if (r) { e.preventDefault(); edit(r) }
    } else if (plain && collapsed && e.key === 'Delete') {
      const r = deleteForward({ s: input, p: caret })
      if (r) { e.preventDefault(); edit(r) }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      if (!flash) next(true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      if (!duration) finish(result)
      else if (allowRestart) onRestart?.()
    } else if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault()
      setPeeked(true)
    }
  }

  return (
    <div className="run">
      <div className="run-stats mono">
        <span className={duration && left < 10 && startedAt ? 'low' : ''}>
          {duration ? formatTime(startedAt ? left : duration) : 'zen'}
        </span>
        <span>{result.solved} solved</span>
        <span>{result.points} pts</span>
      </div>

      <div className={'target' + (flash ? ' ok' : '')}>
        <MathView mathml={target} />
      </div>
      <div className="formula-name">{formula.name}</div>

      {/* The real input is invisible; what you see is the equation as Word
          would show it right now, built up on space, = , + and so on. */}
      <label ref={fieldRef} className={'answer' + (flash ? ' ok' : '')} onMouseDown={onMouseDown}>
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => onChange(e.target)}
          onKeyDown={onKeyDown}
          onSelect={readCaret}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          aria-label="your answer"
        />
        {live ? (
          <span className="typed">
            <MathView mathml={live} />
            {caretAt && (
              <span
                key={caret}
                className="caret moved"
                style={{ left: caretAt.left, top: caretAt.top, height: Math.max(caretAt.height, 18) }}
              />
            )}
          </span>
        ) : (
          <span className="typed">
            <span className="caret" />
            {idx === 0 && !startedAt && <span className="hint placeholder">type it like you would in word …</span>}
          </span>
        )}
      </label>

      {peeked && (
        <div className="peek mono">
          {formula.src} <span className="hint">(no points for this one)</span>
        </div>
      )}

      <div className="keys hint">
        tab = skip · shift+enter = show answer{allowRestart || !duration ? ` · esc = ${duration ? 'restart' : 'stop'}` : ''}
      </div>
    </div>
  )
}
