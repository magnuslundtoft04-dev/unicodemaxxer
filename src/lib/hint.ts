// The race hint: after a while without solving, show how to type the hardest
// part of the formula – exactly as you'd type it in Word (or in LaTeX).

/** Split a typed formula into its top-level terms (at = + − ± outside brackets). */
function terms(src: string): string[] {
  const out: string[] = []
  let depth = 0
  let cur = ''
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if ('([{'.includes(ch)) depth++
    else if (')]}'.includes(ch)) depth--
    // a sign right after _ ^ or at the start belongs to what follows (e^-x, −b)
    const sign = (ch === '+' || ch === '-') && (i === 0 || '_^(='.includes(src[i - 1]))
    const cut = depth === 0 && !sign && (ch === '=' || ch === '+' || ch === '-' || src.startsWith('\\pm', i) || src.startsWith('\\approx', i) || src.startsWith('\\equiv', i))
    if (cut) {
      if (cur.trim()) out.push(cur.trim())
      cur = ''
      if (ch === '\\') i += src.startsWith('\\pm', i) ? 2 : src.startsWith('\\approx', i) ? 6 : 5
      continue
    }
    cur += ch
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/** How many Word tricks a piece of typed formula uses. */
function tricks(t: string): number {
  return (
    (t.match(/\/|\\(frac|binom)(?![a-z])/g)?.length ?? 0) * 2 +
    (t.match(/[_^]/g)?.length ?? 0) +
    (t.match(/\\(sqrt|sum|prod|int)/g)?.length ?? 0) * 3 +
    (t.match(/\\(bar|hat|tilde|dot)/g)?.length ?? 0) * 2 +
    (t.match(/\\[A-Za-z]+/g)?.length ?? 0) +
    (t.match(/[()]/g)?.length ?? 0) * 0.5
  )
}

/** The hardest part of a typed formula, as you'd type it. */
export function hardestPart(src: string): string {
  const parts = terms(src)
  if (!parts.length) return src
  return parts.reduce((best, p) => (tricks(p) > tricks(best) ? p : best), parts[0])
}
