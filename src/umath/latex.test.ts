import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import katex from 'katex'
import { FORMULAS } from '../data/formulas'
import { rng } from '../lib/util'
import { canonicalLatex, canonicalLatexTarget, isDoneLatex, latexOf, partialMatchLatex, renderLatex, structure } from './compare'
import { fromLatex, fromWord, toPlainMathML, toWord, stripDelimiters } from './convert'
import { knownCommand, parseLatex, TEX_ACCENTS, TEX_SYMBOLS, toLatex } from './latex'
import { randomFormula } from './random'
import { finalNodes, typeAll } from './word'

const compiles = (src: string) => {
  const tex = parseLatex(src)
  return !tex.open && !tex.problems.length
}
const inKatex = (src: string) => {
  try {
    katex.renderToString(src, { strict: 'ignore' })
    return true
  } catch {
    return false
  }
}
const done = (typed: string, word: string) => isDoneLatex(typed, word)

describe('every formula in the bank, as LaTeX', () => {
  for (const f of FORMULAS) {
    it(`${f.subject}: ${f.name}`, () => {
      const tex = latexOf(f.src)
      expect(done(tex, f.src), tex).toBe(true)
      expect(inKatex(tex), tex).toBe(true) // a second opinion
      expect(canonicalLatex(tex)).toBe(canonicalLatexTarget(f.src))

      // typed key by key: always something to show, and not done before the end
      let part = 0
      for (let i = 1; i < tex.length; i++) {
        const typed = tex.slice(0, i)
        expect(renderLatex(typed)).toContain('<math')
        if (done(typed, f.src)) expect(tex.slice(i).replace(/[\s{}]/g, ''), `done at ${typed}`).toBe('')
        const p = partialMatchLatex(typed, f.src)
        expect(p).toBeGreaterThanOrEqual(0)
        part = Math.max(part, p)
      }
      expect(part).toBeGreaterThan(0.3)
      expect(partialMatchLatex(tex, f.src)).toBe(1)

      // spaces mean nothing (except after a command)
      expect(done(tex.replace(/([=+<>(){}^_])/g, ' $1 '), f.src)).toBe(true)
      // any symbol left out makes it another formula (not inside a command: \leq and \le are the same)
      const symbols = tex.replace(/\\[A-Za-z]+/g, (m) => ' '.repeat(m.length))
      for (let i = 0; i < tex.length; i++) {
        if (!/[A-Za-z0-9=+<>()|;,-]/.test(symbols[i])) continue
        const less = tex.slice(0, i) + tex.slice(i + 1)
        expect(done(less, f.src), less).toBe(false)
      }
    })
  }
})

describe('what LaTeX takes and what it refuses', () => {
  // each line was run through pdflatex; the file says what it answered
  const cases = readFileSync(new URL('./testdata/pdflatex.txt', import.meta.url), 'utf8').split('\n').filter((l) => /^(yes|no ) /.test(l)).map((l) => [l.slice(0, 3).trim(), l.slice(4)])
  // still being typed: the site waits for the rest instead of calling it done
  const waiting = /\\$|\\(over|choose)$/
  // LaTeX would let these through, but nobody means them
  const odd = /\\[b-]|\\cdotp|\^\^|\{x\\hat\}|\\bar\\sum/

  it('has plenty of cases', () => expect(cases.length).toBeGreaterThan(800))
  it('never counts something LaTeX refuses', () => {
    // $ is the one exception: people put it around a formula, and then it is fine
    for (const [real, src] of cases) if (real === 'no' && src !== '$x$') expect(compiles(src), src).toBe(false)
  })
  it('takes what LaTeX takes', () => {
    for (const [real, src] of cases) if (real === 'yes' && !waiting.test(src) && !odd.test(src)) expect(compiles(src), src).toBe(true)
  })
  it('knows no command that does not exist', () => {
    for (const name of [...Object.keys(TEX_SYMBOLS), ...Object.keys(TEX_ACCENTS)]) {
      // KaTeX lacks a few that amssymb/amsmath do have
      if (['amalg', 'P', 'S', 'pounds', 'smallsetminus', 'hdots'].includes(name)) continue
      expect(inKatex(`\\${name}${name in TEX_ACCENTS ? '{x}' : ''}`), name).toBe(true)
    }
    for (const name of ['foo', 'cbrt', 'atopp', 'Alpha', 'degree', 'inc']) expect(knownCommand(name), name).toBe(false)
  })
})

describe('the same formula, written another way', () => {
  const same: [string, string][] = [
    ['x_i^2', 'x^2_i'],
    ['x_i^2', 'x_{i}^{2}'],
    ['x\\bar', '\\bar x'],
    ['x\\bar', '\\overline{x}'],
    ['\\beta\\hat_1', '\\hat\\beta_1'],
    ['\\beta\\hat_1', '\\widehat{\\beta}_{1}'],
    ['1/2', '\\frac12'],
    ['1/n', '\\frac 1n'],
    ['1/n', '\\dfrac{1}{n}'],
    ['1/n', '{1 \\over n}'],
    ['(n\\atop k)', '\\binom nk'],
    ['(n\\atop k)', '{n \\choose k}'],
    ['a\\le b', 'a \\leq b'],
    ['a\\le b', 'a\\le b'],
    ['a\\ne b', 'a \\not= b'],
    ['a*b', 'a\\cdot b'],
    ['a*b', 'a \\times b'],
    ['a*b', 'a*b'],
    ['(1+1/n)^2', '(1+\\frac{1}{n})^2'],
    ['(1+1/n)^2', '\\left(1+\\frac{1}{n}\\right)^2'],
    ['(1+1/n)^2', '\\Bigl(1+\\frac{1}{n}\\Bigr)^2'],
    ['z_(\\alpha/2)', 'z_{\\alpha/2}'],
    ['z_(\\alpha/2)', 'z_{\\frac{\\alpha}{2}}'],
    ['Var(X)', '\\text{Var}(X)'],
    ['Var(X)', '\\operatorname{Var}(X)'],
    ['Var(X)', '\\mathrm{Var}(X)'],
    ['\\sum_(i=1)^n x_i', '\\sum\\limits_{i=1}^{n}x_i'],
    ['\\sum_(i=1)^n x_i', '\\displaystyle\\sum^n_{i=1} x_{i}'],
    ['0.25x', '0{,}25x'],
    ['Y\'_t', "Y_t'"],
    ['Y\'_t', 'Y^{\\prime}_t'],
    ['x=1', '$x=1$'],
    ['x=1', '\\[x=1\\]'],
    ['x=1', 'x=1 % done'],
    ['100%', '100\\%'],
    ['\\phi', '\\varphi'],
  ]
  for (const [word, tex] of same) it(`${tex} is ${word}`, () => expect(done(tex, word)).toBe(true))

  const not: [string, string][] = [
    ['x_ij', 'x_ij'], // x_i j in LaTeX
    ['x^10', 'x^10'],
    ['\\epsilon', '\\varepsilon'],
    ['1/n', '1/n'], // a slash, not a fraction
    ['x\\bar', 'x\\bar'],
    ['\\sqrt(x+1)', '\\sqrt(x+1)'],
    ['\\sum_(i=1)^n x', '\\sum_(i=1)^n x'],
    ['100%', '100%'],
    ['\\beta\\hat_1', '\\hat{\\beta_1}x'],
    ['ln x', 'lnx'],
    ['x_i^2', 'x_i^2^2'],
    ['1/n', '\\frac{1}{n'],
    ['x', '\\foo x'],
  ]
  for (const [word, tex] of not) it(`${tex} is not ${word}`, () => expect(done(tex, word)).toBe(false))
})

describe('while typing', () => {
  it('an unfinished command or { is not an error', () => {
    for (const s of ['\\', '\\fr', '\\frac', '\\frac{1', '\\frac{1}', 'x_', 'x^{', '\\left(x', '\\bar', '\\sum_{i='])
      expect(parseLatex(s), s).toMatchObject({ open: true, problems: [] })
  })
  it('says what is wrong', () => {
    const first = (s: string) => parseLatex(s).problems[0]
    expect(first('\\foo x')).toEqual({ kind: 'unknown', what: '\\foo' })
    expect(first('x^2^3')).toEqual({ kind: 'doubleSup' })
    expect(first('x_1_2')).toEqual({ kind: 'doubleSub' })
    expect(first('x}')).toEqual({ kind: 'extraBrace' })
    expect(first('x\\right)')).toEqual({ kind: 'left' })
    expect(first('a&b')).toMatchObject({ kind: 'misplaced' })
    expect(parseLatex('100% x')).toMatchObject({ comment: true, problems: [] })
  })
  it('never breaks on nonsense', () => {
    const rand = rng(3)
    const bits = ['\\', '{', '}', '^', '_', "'", '\\frac', '\\left(', '\\right)', '\\sqrt', '[', ']', '%', '$', '&', '\\bar', '\\text{', 'x', '1', ' ', '\\sum', '\\over', '~', 'æ', '😀', '\\not', '\\limits', '\\begin{x}']
    for (let i = 0; i < 4000; i++) {
      const s = Array.from({ length: 1 + Math.floor(rand() * 12) }, () => bits[Math.floor(rand() * bits.length)]).join('')
      expect(renderLatex(s), s).toContain('</math>')
      canonicalLatex(s)
      toWord(parseLatex(s).nodes)
    }
    expect(renderLatex('{'.repeat(1000))).toContain('</math>')
    expect(renderLatex('\\frac'.repeat(200))).toContain('</math>')
  })
})

describe('between Word and LaTeX', () => {
  it('every formula survives LaTeX → Word', () => {
    for (const f of FORMULAS) {
      const word = fromLatex(latexOf(f.src)).word
      expect(canonicalLatexTarget(word), word).toBe(canonicalLatexTarget(f.src))
      expect(fromWord(f.src).latex).toBe(latexOf(f.src))
    }
  }, 30_000)
  it('so do 1500 made-up ones, both ways', () => {
    const rand = rng(11)
    for (let i = 0; i < 1500; i++) {
      const nodes = randomFormula(rand, 1 + (i % 2))
      const tex = toLatex(nodes)
      expect(compiles(tex), tex).toBe(true)
      expect(structure(parseLatex(tex).nodes), tex).toBe(structure(nodes))
      const word = toWord(nodes)
      expect(structure(finalNodes(typeAll(word))), word).toBe(structure(nodes))
    }
  }, 30_000)
  it('the MathML is plain and well-formed', () => {
    for (const f of FORMULAS) {
      const xml = toPlainMathML(finalNodes(typeAll(f.src)))
      expect(xml).toMatch(/^<math xmlns="http:\/\/www\.w3\.org\/1998\/Math\/MathML"/)
      expect(xml).not.toMatch(/data-|class=|[\uE000-\uE002]/)
      const open: string[] = []
      for (const m of xml.matchAll(/<(\/?)([a-z]+)[^>]*?(\/?)>/g)) {
        if (m[3]) continue
        if (m[1]) expect(open.pop()).toBe(m[2])
        else open.push(m[2])
      }
      expect(open).toEqual([])
    }
  })
})

describe('pasted LaTeX', () => {
  it('loses what stands around the formula', () => {
    for (const s of ['$x^2$', '$$x^2$$', '\\[ x^2 \\]', '\\(x^2\\)', '\\begin{equation}\n x^2 \\label{eq:a}\n\\end{equation}', '\\begin{equation*}x^2\\end{equation*}', ' x^2 \\nonumber ']) {
      expect(stripDelimiters(s)).toBe('x^2')
    }
    expect(stripDelimiters('\\$V_t')).toBe('\\$V_t')
    expect(stripDelimiters('$')).toBe('$')
  })
})
