// The two ways to write a formula: Word's linear format ("unicode", the
// default) and LaTeX. The bank is written once, in Word's format; the LaTeX is
// made from it (src/umath/latex.ts).

import type { Formula } from '../data/formulas'
import { isDone, isDoneLatex, latexOf, partialMatch, partialMatchLatex, renderLatex, renderWord } from '../umath/compare'

export type Format = 'word' | 'latex'
export const FORMATS: Format[] = ['word', 'latex']

/** A saved or received format; anything else is Word's. */
export function validFormat(f: unknown): Format {
  return f === 'latex' ? 'latex' : 'word'
}

/** The formula as you type it in this format. */
export function sourceOf(f: Formula, format: Format): string {
  return format === 'latex' ? latexOf(f.src) : f.src
}

/** The formula as it looks: Word's own look, or what LaTeX makes of it. */
export function targetOf(f: Formula, format: Format): string {
  return format === 'latex' ? renderLatex(latexOf(f.src)) : renderWord(f.src)
}

export function solves(typed: string, f: Formula, format: Format): boolean {
  return format === 'latex' ? isDoneLatex(typed, f.src) : isDone(typed, f.src)
}

/** How much of the formula is right so far: 0 … 0.9, 1 = done. */
export function partOf(typed: string, f: Formula, format: Format): number {
  return format === 'latex' ? partialMatchLatex(typed, f.src) : partialMatch(typed, f.src)
}
