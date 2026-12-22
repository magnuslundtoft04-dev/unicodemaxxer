// One round of typing: shows a formula, checks what you type, moves on.
// Used by both practice and race.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Formula } from '../data/formulas'
import { renderLive } from '../umath/compare'
import { applyInput, backspace, buildAll, deleteForward, extendSelection, moveCaret, moveVertical, snapCaret, tidy, wordAt, type Edit } from '../umath/word'
import { formatTime, formulaNotations, formulaPoints, type RunResult, HINT_STUCK } from '../lib/util'
import { hardestPart } from '../lib/hint'
import { partOf, solves, sourceOf, targetOf, type Format } from '../lib/format'
import { formulaName, useLang, useT } from '../lib/i18n'
import { MathView } from './MathView'
import { TexField } from './TexField'
import { caretBox, posFromPoint, selectionRects, symbolAt, type CaretBox, type SelRect } from './caret'


type Snap = { s: string; a: number; c: number } // text, selection anchor, caret

interface Props {
  formulas: Formula[]
  duration: number // seconds, 0 = zen
  format?: Format // typed as in Word (default) or as LaTeX
  startNow?: boolean // race: clock runs from mount, not first key
  allowRestart?: boolean
  onRestart?: () => void
  onProgress?: (r: RunResult) => void
  onFinish: (r: RunResult) => void
  // race: how much of the current formula is right (0…1), and each solved formula
  onPartial?: (fraction: number, f: Formula) => void
  onSolved?: (f: Formula) => void
  hintAfter?: (f: Formula) => number // seconds without solving before the hint shows (race)
  allowPeek?: boolean // shift+enter shows the answer (practice)
  showPoints?: boolean // practice scores points; the race scores grades
  untimedLabel?: string // without a clock: what to call it (default flow-state); a race shows the time spent too
  allowStop?: boolean // without a clock, Esc / stop ends the round (not in a race: first to 12 ends it)
  onStart?: () => void // the clock started (first key, or at once in a race)
  onSkip?: (f: Formula) => void // a formula was skipped
  // what floats up when a formula is solved (points in practice); null = nothing. A race passes its own: the new grade, only on moving up.
  reward?: (f: Formula, points: number) => string | null
}

/** The answer field takes at most this many characters (the longest formula is ~110). */
const MAX_INPUT = 400

export function Run({ formulas, duration, format = 'word', startNow, allowRestart = true, onRestart, onProgress, onFinish, onPartial, onSolved, hintAfter, allowPeek = true, showPoints = true, untimedLabel, allowStop = true, onStart, onSkip, reward }: Props) {
  const t = useT()
  const lang = useLang()
  const [idx, setIdx] = useState(0)
  const [input, setInput] = useState('')
  const [startedAt, setStartedAt] = useState<number | null>(startNow ? Date.now() : null)
  const [now, setNow] = useState(Date.now())
  const [result, setResult] = useState<RunResult>({ solved: 0, skipped: 0, points: 0, chars: 0, seconds: 0, notations: 0 })
  const [flash, setFlash] = useState(false)
  const [pop, setPop] = useState<{ text: string; key: number; x: number; y: number } | null>(null)
  const [peeked, setPeeked] = useState(false) // answer was shown: no points for this formula
  const [showAnswer, setShowAnswer] = useState(false)
  const done = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const texRef = useRef<HTMLTextAreaElement>(null) // the field, when it is LaTeX
  const fieldRef = useRef<HTMLLabelElement>(null)
  const targetRef = useRef<HTMLDivElement>(null)
  const runRef = useRef<HTMLDivElement>(null)
  const [caret, setCaret] = useState(0) // position in the field's text
  const [anchor, setAnchor] = useState(0) // other end of a selection (= caret if none)
  const [caretAt, setCaretAt] = useState<CaretBox | null>(null)
  const [selRects, setSelRects] = useState<SelRect[]>([])
  const dragging = useRef(false)
  // undo / redo (Ctrl+Z, Ctrl+Y), like Word: the first Ctrl+Z after a
  // build-up gives back what you typed, before Word built it
  const past = useRef<Snap[]>([])
  const future = useRef<Snap[]>([])
  const lastWasTyping = useRef(false)
  const [shownAt, setShownAt] = useState(Date.now()) // when the current formula came up
  const [movedAt, setMovedAt] = useState(Date.now()) // last time you got further in it (for the hint)
  const bestPart = useRef(0) // the furthest you've been in the current formula, 0…1

  const formula = formulas[idx % formulas.length]
  const target = useMemo(() => targetOf(formula, format), [formula, format])
  const source = sourceOf(formula, format)

  // long formulas shrink to fit the column instead of spilling out of it
  useLayoutEffect(() => {
    const el = targetRef.current
    if (!el) return
    const fit = () => {
      el.style.fontSize = ''
      const math = el.querySelector('math')
      if (!math) return
      const room = el.clientWidth
      const need = math.getBoundingClientRect().width
      if (need > room) {
        const base = parseFloat(getComputedStyle(el).fontSize)
        el.style.fontSize = Math.max(14, Math.floor((base * room) / need)) + 'px'
      }
    }
    fit()
    // refit only when the column gets wider or narrower (our own font change
    // alters the height, which must not trigger another round)
    let width = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth
        fit()
      }
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [target])
  const live = useMemo(() => (input && format === 'word' ? renderLive(input) : ''), [input, format])

  const elapsed = startedAt ? (now - startedAt) / 1000 : 0

  const left = duration ? duration - elapsed : 0

  const focus = () => (inputRef.current ?? texRef.current)?.focus()
  useEffect(focus, [])

  // The caret and selection: arrow keys, Home/End, clicks and dragging move
  // them, like in Word. The browser's selection in the hidden input is kept in
  // step with ours, so typing, Backspace and Ctrl+A work on it.
  const selStart = Math.min(anchor, caret)
  const selEnd = Math.max(anchor, caret)

  function select(a: number, c: number) {
    setAnchor(a)
    setCaret(c)
  }

  function readCaret() {
    const el = inputRef.current
    if (!el || dragging.current) return
    const st = el.selectionStart ?? 0
    const en = el.selectionEnd ?? 0
    if (st === selStart && en === selEnd) return
    if (st === en) {
      const p = snapCaret(el.value, en)
      select(p, p)
    } else if (el.selectionDirection === 'backward') select(en, st)
    else select(st, en)
  }

  useLayoutEffect(() => {
    const el = inputRef.current
    if (el && document.activeElement === el && (el.selectionStart !== selStart || el.selectionEnd !== selEnd)) {
      el.setSelectionRange(selStart, selEnd, anchor > caret ? 'backward' : 'forward')
    }
    const f = fieldRef.current
    setCaretAt(f && input && selStart === selEnd ? caretBox(f, caret, input) : null)
    setSelRects(f && input ? selectionRects(f, selStart, selEnd, input) : [])
  }, [live, caret, anchor, input, selStart, selEnd])

  function edit(e: Edit) {
    if (e.s !== input) remember()
    select(e.p, e.p)
    if (e.s !== input) change(e.s, e.p)
  }

  // save the state before a change; letters typed in a row are one undo step
  function remember(unbuilt?: Snap, typing = false) {
    if (!(typing && lastWasTyping.current)) past.current.push({ s: input, a: anchor, c: caret })
    if (unbuilt && unbuilt.s !== input) past.current.push(unbuilt)
    if (past.current.length > 300) past.current.splice(0, past.current.length - 300)
    future.current = []
    lastWasTyping.current = typing
  }

  function undoRedo(from: React.MutableRefObject<Snap[]>, to: React.MutableRefObject<Snap[]>) {
    const snap = from.current.pop()
    if (!snap) return
    to.current.push({ s: input, a: anchor, c: caret })
    lastWasTyping.current = false
    setInput(snap.s)
    select(snap.a, snap.c)
  }

  function onDoubleClick(e: React.MouseEvent) {
    if (!fieldRef.current || !input) return
    const hit = symbolAt(fieldRef.current, e.clientX, e.clientY)
    if (!hit) return
    const [a, b] = wordAt(input, hit[0], hit[1])
    select(a, b)
  }

  function pointAt(e: { clientX: number; clientY: number }) {
    return snapCaret(input, posFromPoint(fieldRef.current!, e.clientX, e.clientY, input))
  }

  function onMouseDown(e: React.MouseEvent) {
    const el = inputRef.current
    if (!el || !fieldRef.current) return
    e.preventDefault()
    el.focus()
    const pos = pointAt(e)
    if (e.shiftKey) select(...extendSelection(input, anchor, pos))
    else select(pos, pos)
    dragging.current = true
    const from = e.shiftKey ? anchor : pos
    // dragging across a delimiter selects the whole object, like Word
    const move = (m: MouseEvent) => select(...extendSelection(input, from, pointAt(m)))
    const up = () => {
      dragging.current = false
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', up)
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', up)
  }

  // copying gives the formula as you would type it, without the hidden box marks
  function onCopy(e: React.ClipboardEvent) {
    if (selStart === selEnd) return
    e.preventDefault()
    e.clipboardData.setData('text/plain', input.slice(selStart, selEnd).replace(/[\uE000-\uE002]/g, ''))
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
    select(0, 0)
    past.current = []
    future.current = []
    setPeeked(false)
    setShowAnswer(false)
    setShownAt(Date.now())
    setMovedAt(Date.now())
    bestPart.current = 0
    onPartial?.(0, formulas[(idx + 1) % formulas.length])
    if (skip) {
      onSkip?.(formula)
      const r = { ...result, skipped: result.skipped + 1 }
      setResult(r)
      onProgress?.(r)
    }
  }

  // the browser changed the hidden input: redo it the Word way
  function onChange(el: HTMLInputElement) {
    if (flash || done.current) return
    // no formula is anywhere near this long; a huge paste would only slow the
    // page down (or, nested thousands deep, overflow the parser)
    if (el.value.length > MAX_INPUT) return
    const caretAfter = el.selectionEnd ?? el.value.length
    const e = applyInput({ s: input, p: selStart }, el.value, caretAfter)
    const typed = e.s === el.value && e.s.length === input.length + 1 && selStart === selEnd && /[\p{L}\p{N}]/u.test(e.s[e.p - 1] ?? '')
    remember(e.s !== el.value ? { s: tidy(el.value), a: caretAfter, c: caretAfter } : undefined, typed)
    change(e.s, e.p)
  }

  function change(value: string, p: number) {
    if (flash || done.current) return
    if (!startedAt && value) {
      setStartedAt(Date.now())
      onStart?.()
    }
    setInput(value)
    select(p, p)
    const solved = solves(value, formula, format)
    const part = solved ? 1 : partOf(value, formula, format)
    if (part > bestPart.current) {
      bestPart.current = part
      setMovedAt(Date.now())
    }
    onPartial?.(part, formula)
    if (solved) {
      if (!peeked) onSolved?.(formula)
      const r = {
        ...result,
        solved: result.solved + 1,
        points: result.points + (peeked ? 0 : formulaPoints(formula, format)),
        chars: result.chars + value.length,
        notations: (result.notations ?? 0) + (peeked ? 0 : formulaNotations(formula)),
      }
      setResult(r)
      onProgress?.(r)
      if (!peeked) {
        const pts = formulaPoints(formula, format)
        const text = reward ? reward(formula, pts) : showPoints ? '+' + pts : null
        if (text) {
          // float up to the right of the formula that was just solved, never over it
          const box = (targetRef.current?.querySelector('math') ?? targetRef.current?.querySelector('.target-in'))?.getBoundingClientRect()
          const run = runRef.current?.getBoundingClientRect()
          let x = 0
          let y = 0
          if (box && run) {
            const room = run.right - box.right
            x = box.right - run.left + 28
            y = box.top - run.top + box.height / 2 - 16
            // no room beside a wide formula: above its right end instead
            if (room < 140) { x = run.right - run.left - 140; y = box.top - run.top - 36 }
          }
          setPop({ text, key: r.solved, x, y })
        }
      }
      setFlash(true)
      setTimeout(() => {
        setFlash(false)
        next(false)
      }, 340)
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const mods = e.ctrlKey || e.metaKey || e.altKey
    const collapsed = selStart === selEnd
    const arrow = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
    const z = e.key === 'z' || e.key === 'Z'
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (z || e.key === 'y' || e.key === 'Y')) {
      e.preventDefault()
      if (z && !e.shiftKey) undoRedo(past, future)
      else undoRedo(future, past)
    } else if (!mods && arrow) {
      e.preventDefault()
      const dir = e.key === 'ArrowLeft' ? -1 : 1
      if (e.shiftKey) select(...extendSelection(input, anchor, moveCaret(input, caret, dir), dir)) // grow the selection, whole objects at a time
      else if (!collapsed) edit({ s: input, p: dir < 0 ? selStart : selEnd }) // drop it, like Word
      else edit({ s: input, p: moveCaret(input, caret, dir) })
    } else if (!mods && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault()
      const p = e.key === 'Home' ? 0 : input.length
      if (e.shiftKey) select(...extendSelection(input, anchor, p, p < caret ? -1 : 1))
      else select(p, p)
    } else if (!mods && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault()
      const p = moveVertical(input, caret, e.key === 'ArrowUp' ? -1 : 1)
      if (p !== null) {
        if (e.shiftKey) select(...extendSelection(input, anchor, p))
        else select(p, p)
      }
    } else if (!mods && !e.shiftKey && collapsed && (e.key === 'Backspace' || e.key === 'Delete')) {
      // next to a built object: the first press selects it, the next deletes it (like Word)
      const r = (e.key === 'Backspace' ? backspace : deleteForward)({ s: input, p: caret })
      if (r) {
        e.preventDefault()
        if (r.a !== undefined) select(r.a, r.p)
        else edit(r)
      }
    } else if (e.key === 'Tab') {
      e.preventDefault()
      if (!flash) next(true)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      escape()
    } else if (e.key === 'Enter' && !e.shiftKey && !mods) {
      // Enter = done: build it all up, like leaving the equation in Word
      e.preventDefault()
      const built = buildAll(input)
      if (built !== input) {
        remember()
        change(built, built.length)
      }
    } else if (e.key === 'Enter' && e.shiftKey && allowPeek) {
      e.preventDefault()
      toggleAnswer()
    }
    // these keys belong to this field: they must not also reach the page
    // (Esc in zen used to show the result screen and close it right away)
    if (['Enter', 'Escape', 'Tab'].includes(e.key)) e.stopPropagation()
  }

  // LaTeX is a plain text box: only the keys of the round are ours
  function onTexKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Tab') {
      if (!flash) next(true)
    } else if (e.key === 'Escape') escape()
    else if (e.key !== 'Enter') return
    else if (e.shiftKey && allowPeek) toggleAnswer()
    e.preventDefault()
    e.stopPropagation()
  }

  function toggleAnswer() {
    setPeeked(true)
    setShowAnswer((v) => !v)
  }

  // Esc: stop a zen round, restart a timed one
  function escape() {
    if (!duration) {
      if (allowStop) finish(result)
    } else if (allowRestart) onRestart?.()
  }

  // a control button was clicked: do it, and keep typing in the answer
  function act(f: () => void) {
    f()
    focus()
  }

  // the hint is for being stuck, not for being slow: enough time on the formula
  // AND no step forward for HINT_STUCK seconds
  const showHint = !!hintAfter && !!startedAt && !flash && now - shownAt > hintAfter(formula) * 1000 && now - movedAt > HINT_STUCK * 1000

  return (
    <div ref={runRef} className={format === 'latex' ? 'run tex' : 'run'}>
      <div ref={targetRef} className={'target' + (flash ? ' ok' : '')}>
        <span className="target-in">
          <MathView mathml={target} />
          {flash && <span className="ink" />}
        </span>
      </div>
      {pop && (
        <span key={pop.key} className={'pop' + (reward ? ' big' : '')} style={pop.x ? { left: pop.x, top: pop.y } : undefined} onAnimationEnd={() => setPop(null)}>
          {pop.text}
        </span>
      )}
      <div className="formula-name">{formulaName(formula, lang)}</div>

      {/* right above the answer, where your eyes already are */}
      <div className="run-stats mono">
        <span className={duration && left < 10 && startedAt ? 'low' : ''}>
          {duration ? (
            <>
              <b>{formatTime(startedAt ? left : duration)}</b> {t.left}
            </>
          ) : untimedLabel ? (
            <>
              {untimedLabel} · <b>{formatTime(Math.floor(elapsed))}</b>
            </>
          ) : (
            t.zen
          )}
        </span>
        <span>
          <b>{result.solved}</b> {t.solved}
          {showPoints && (
            <>
              {' '}· <b>{result.points}</b> {t.pts}
            </>
          )}
        </span>
      </div>

      {/* The real input is invisible; what you see is the equation as Word
          would show it right now, built up on space, = , + and so on. */}
      {format === 'latex' ? (
        <TexField
          fieldRef={texRef}
          value={input}
          onChange={(v) => change(v, v.length)}
          onKeyDown={onTexKeyDown}
          placeholder={idx === 0 && !startedAt ? t.placeholderTex : null}
          ok={flash}
        />
      ) : (
        <label ref={fieldRef} className={'answer' + (flash ? ' ok' : '')} onMouseDown={onMouseDown} onDoubleClick={onDoubleClick}>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => onChange(e.target)}
            onKeyDown={onKeyDown}
            onSelect={readCaret}
            onCopy={onCopy}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            aria-label={t.yourAnswer}
          />
          {live ? (
            <span className="typed">
              {selRects.map((r, i) => (
                <span key={i} className={`sel ${r.kind}`} style={{ left: r.left, top: r.top, width: r.width, height: r.height }} />
              ))}
              <MathView mathml={live} fit />
              {caretAt && (
                <span
                  key={caret}
                  className="caret moved"
                  style={{ left: caretAt.left, top: caretAt.top, height: Math.max(caretAt.height, 15) }}
                />
              )}
            </span>
          ) : (
            <span className="typed">
              <span className="caret" />
              {idx === 0 && !startedAt && <span className="hint placeholder">{t.placeholder}</span>}
            </span>
          )}
        </label>
      )}

      {showHint && (
        <div className="hint-pop">
          {t.stuck} <code className="mono">{hardestPart(source)}</code>
        </div>
      )}

      {showAnswer && (
        <div className="peek mono">
          {source} <span className="hint">{t.noPoints}</span>
        </div>
      )}

      {/* Buttons that do what the keys do. They never take the focus away from
          the answer, so you can click one and keep typing. */}
      <div className="controls" onMouseDown={(e) => e.preventDefault()}>
        <button type="button" onClick={() => act(() => !flash && next(true))}>
          {t.skip} <kbd>tab</kbd>
        </button>
        {allowPeek && (
          <button type="button" aria-pressed={showAnswer} onClick={() => act(toggleAnswer)}>
            {showAnswer ? t.hideAnswer : t.showAnswer}
          </button>
        )}
        {(duration ? allowRestart : allowStop) && (
          <button type="button" onClick={() => act(escape)}>
            {duration ? t.restart : t.stop} <kbd>esc</kbd>
          </button>
        )}
      </div>
    </div>
  )
}
