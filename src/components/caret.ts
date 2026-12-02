// The answer field shows rendered math, not text, so we draw the caret
// ourselves. Every symbol in the rendered equation carries data-a / data-b:
// the characters of the typed text it came from. That is enough to go from a
// caret position in the text to a spot on screen, and from a click back to a
// caret position.

import { focusBox, objectSpans, type Span } from '../umath/word'

export interface CaretBox {
  left: number
  top: number
  height: number
}

interface Sym {
  a: number
  b: number
  r: DOMRect
  el: Element
}

function symbols(root: Element): Sym[] {
  return Array.from(root.querySelectorAll('[data-a]')).map((el) => ({
    a: Number(el.getAttribute('data-a')),
    b: Number(el.getAttribute('data-b')),
    r: el.getBoundingClientRect(),
    el,
  }))
}

// The on-screen extent of a built object, and the part the caret takes its
// height from next to it: for x_1 the base x (the caret after x_1 is a normal
// one on the line, like in Word, not a small one in the subscript).
function objectRect(o: Span, syms: Sym[], text: string): { all: DOMRect; side: DOMRect } | null {
  const inside = syms.filter((x) => x.a >= o.a && x.b <= o.b && x.r.width + x.r.height > 0)
  if (!inside.length) return null
  const union = (list: Sym[]) => {
    const l = Math.min(...list.map((x) => x.r.left))
    const t = Math.min(...list.map((x) => x.r.top))
    const r = Math.max(...list.map((x) => x.r.right))
    const b = Math.max(...list.map((x) => x.r.bottom))
    return new DOMRect(l, t, r - l, b - t)
  }
  // the object's own element (mfrac, msub, the root …): its box includes the
  // fraction bar and the root sign, which no symbol does
  let box: Element | null = inside[0].el
  const last = inside[inside.length - 1].el
  while (box && !box.contains(last)) box = box.parentElement
  const all = box && box.tagName.toLowerCase() !== 'math' ? box.getBoundingClientRect() : union(inside)
  const base = o.boxes[0]?.[0] === o.a ? inside.filter((x) => x.b <= o.boxes[0][1]) : /[_^]/.test(text[o.a + 1] ?? '') ? inside.filter((x) => x.a === o.a) : []
  return { all, side: base.length ? union(base) : all }
}

/** Where to draw the caret for text position `pos` in `text`, relative to `field`. */
export function caretBox(field: Element, pos: number, text: string): CaretBox | null {
  const math = field.querySelector('math')
  if (!math) return null
  const f = field.getBoundingClientRect()
  const syms = symbols(math)
  const at = (x: number, r: DOMRect): CaretBox => ({ left: x - f.left, top: r.top - f.top, height: r.height })

  // right after a built object: after all of it, as tall as the object (or its
  // base, for a script). Right before one: in front of all of it.
  let after: { o: Span; size: number } | null = null
  let before: { o: Span; size: number } | null = null
  for (const o of objectSpans(text)) {
    if (o.b === pos && (!after || o.b - o.a > after.size)) after = { o, size: o.b - o.a }
    if (o.a === pos && (!before || o.b - o.a > before.size)) before = { o, size: o.b - o.a }
  }
  const objAfter = after && objectRect(after.o, syms, text)
  if (objAfter) return at(objAfter.all.right, objAfter.side)
  // a script with an empty base (_⟦⟧): the start of the object IS the empty base
  // box, so there the caret belongs in the middle of that ⬚, not in front of it
  const emptyBase = !!before && before.o.boxes[0]?.[0] === before.o.a && before.o.boxes[0][1] === before.o.a
  const objBefore = !emptyBase && before && objectRect(before.o, syms, text)
  if (objBefore) return at(objBefore.all.left, objBefore.side)

  if (pos >= text.length) {
    // at the end: full height, right after the whole equation
    const m = math.getBoundingClientRect()
    return at(m.right, m)
  }

  // in an empty box: the middle of the ⬚
  const empty = syms.find((s) => s.a === pos && s.b === pos)
  if (empty) return at(empty.r.left + empty.r.width / 2, empty.r)

  // inside one symbol (e.g. in the middle of 123 or \alph)
  const inside = syms.find((s) => s.a < pos && pos < s.b)
  if (inside) return at(inside.r.left + (inside.r.width * (pos - inside.a)) / (inside.b - inside.a), inside.r)

  let prev: Sym | null = null
  let next: Sym | null = null
  for (const s of syms) {
    if (s.b <= pos && (!prev || s.b > prev.b || (s.b === prev.b && s.a > prev.a))) prev = s
    if (s.a >= pos && (!next || s.a < next.a)) next = s
  }
  if (prev && (prev.b === pos || !next)) return at(prev.r.right, prev.r)
  if (next) return at(next.r.left, next.r)
  return at(math.getBoundingClientRect().left, math.getBoundingClientRect())
}

/** The symbol nearest to (x, y): its text range, or null. */
export function symbolAt(field: Element, x: number, y: number): [number, number] | null {
  const math = field.querySelector('math')
  if (!math) return null
  let best: Sym | null = null
  let bestD = Infinity
  for (const s of symbols(math)) {
    const dx = x < s.r.left ? s.r.left - x : x > s.r.right ? x - s.r.right : 0
    const dy = y < s.r.top ? s.r.top - y : y > s.r.bottom ? y - s.r.bottom : 0
    if (dx + dy * 2 < bestD) { bestD = dx + dy * 2; best = s }
  }
  return best && best.b > best.a ? [best.a, best.b] : null
}

/** Which text position a click at (x, y) in the field showing `text` means. */
export function posFromPoint(field: Element, x: number, y: number, text: string): number {
  const pos = nearestPos(field, x, y, text.length)
  // A click to the right of a built object (x_1, a fraction …) is after it,
  // not at the end of its last box; to the left of one is before it – like
  // Word. Outermost object first.
  const math = field.querySelector('math')
  if (!math) return pos
  const syms = symbols(math)
  const spans = objectSpans(text).sort((u, v) => v.b - v.a - (u.b - u.a))
  for (const o of spans) {
    if (!(o.a < pos && pos < o.b)) continue
    const r = objectRect(o, syms, text)
    if (!r) continue
    if (x >= r.all.right) return o.b
    if (x <= r.all.left) return o.a
  }
  return pos
}

function nearestPos(field: Element, x: number, y: number, textLength: number): number {
  const math = field.querySelector('math')
  if (!math) return textLength
  const m = math.getBoundingClientRect()
  if (x >= m.right) return textLength
  let best: Sym | null = null
  let bestD = Infinity
  for (const s of symbols(math)) {
    const dx = x < s.r.left ? s.r.left - x : x > s.r.right ? x - s.r.right : 0
    const dy = y < s.r.top ? s.r.top - y : y > s.r.bottom ? y - s.r.bottom : 0
    const d = dx + dy * 2
    if (d < bestD) { bestD = d; best = s }
  }
  if (!best) return textLength
  return x < best.r.left + best.r.width / 2 ? best.a : best.b
}

export interface SelRect {
  left: number
  top: number
  width: number
  height: number
  /**
   * What Word shows: `text` a selection, `obj` a whole built object selected
   * (Backspace after it, Delete before it), `focus` the box the caret is in,
   * `empty` the empty box the caret is in.
   */
  kind: 'text' | 'obj' | 'focus' | 'empty'
}

/** Boxes to shade for a selection from text position `from` to `to` (or, with no selection, the box the caret is in). */
export function selectionRects(field: Element, from: number, to: number, text: string): SelRect[] {
  const math = field.querySelector('math')
  if (!math) return []
  const f = field.getBoundingClientRect()
  const syms = symbols(math)
  const rel = (r: DOMRect, kind: SelRect['kind'], pad = 0): SelRect => ({
    left: r.left - f.left - pad,
    top: r.top - f.top - pad,
    width: r.width + 2 * pad,
    height: r.height + 2 * pad,
    kind,
  })
  if (from === to) {
    const fb = focusBox(text, from)
    if (!fb) {
      // the empty base of a script has no box markers: shade its ⬚ like any empty box
      const emptyBase = objectSpans(text).some((o) => o.a === from && o.boxes[0]?.[0] === o.a && o.boxes[0][1] === o.a)
      const ph = emptyBase && syms.find((s) => s.a === from && s.b === from && s.r.width > 0)
      return ph ? [rel(ph.r, 'empty', 1)] : []
    }
    const inBox = syms.filter((s) => s.a >= fb[0] && s.b <= fb[1] && s.r.width > 0)
    const empty = inBox.length === 1 && inBox[0].a === inBox[0].b
    if (!inBox.length) return []
    const l = Math.min(...inBox.map((x) => x.r.left))
    const t = Math.min(...inBox.map((x) => x.r.top))
    const r = Math.max(...inBox.map((x) => x.r.right))
    const b = Math.max(...inBox.map((x) => x.r.bottom))
    return [rel(new DOMRect(l, t, r - l, b - t), empty ? 'empty' : 'focus', 1)]
  }
  // exactly one built object: Word shows the object itself as selected
  const obj = objectSpans(text).find((o) => o.a === from && o.b === to)
  const objRect = obj && objectRect(obj, syms, text)
  if (objRect) return [rel(objRect.all, 'obj', 2)]
  return syms.filter((s) => s.a >= from && s.b <= to && s.r.width > 0).map((s) => rel(s.r, 'text'))
}
