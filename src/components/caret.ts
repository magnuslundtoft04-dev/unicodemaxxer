// The answer field shows rendered math, not text, so we draw the caret
// ourselves. Every symbol in the rendered equation carries data-a / data-b:
// the characters of the typed text it came from. That is enough to go from a
// caret position in the text to a spot on screen, and from a click back to a
// caret position.

export interface CaretBox {
  left: number
  top: number
  height: number
}

interface Sym {
  a: number
  b: number
  r: DOMRect
}

function symbols(root: Element): Sym[] {
  return Array.from(root.querySelectorAll('[data-a]')).map((el) => ({
    a: Number(el.getAttribute('data-a')),
    b: Number(el.getAttribute('data-b')),
    r: el.getBoundingClientRect(),
  }))
}

/** Where to draw the caret for text position `pos`, relative to `field`. */
export function caretBox(field: Element, pos: number, textLength: number): CaretBox | null {
  const math = field.querySelector('math')
  if (!math) return null
  const f = field.getBoundingClientRect()
  const syms = symbols(math)
  const at = (x: number, r: DOMRect): CaretBox => ({ left: x - f.left, top: r.top - f.top, height: r.height })

  if (pos >= textLength) {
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

  let before: Sym | null = null
  let after: Sym | null = null
  for (const s of syms) {
    if (s.b <= pos && (!before || s.b > before.b || (s.b === before.b && s.a > before.a))) before = s
    if (s.a >= pos && (!after || s.a < after.a)) after = s
  }
  if (before && (before.b === pos || !after)) return at(before.r.right, before.r)
  if (after) return at(after.r.left, after.r)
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

/** Which text position a click at (x, y) means. */
export function posFromPoint(field: Element, x: number, y: number, textLength: number): number {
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
}

/** Boxes to shade for a selection from text position `from` to `to`. */
export function selectionRects(field: Element, from: number, to: number): SelRect[] {
  const math = field.querySelector('math')
  if (!math) return []
  const f = field.getBoundingClientRect()
  return symbols(math)
    .filter((s) => s.a >= from && s.b <= to && s.r.width > 0)
    .map((s) => ({ left: s.r.left - f.left, top: s.r.top - f.top, width: s.r.width, height: s.r.height }))
}
