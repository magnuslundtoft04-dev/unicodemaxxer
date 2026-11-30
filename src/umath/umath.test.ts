import { describe, expect, it } from 'vitest'
import { canonical, canonicalLive as live, matches, renderLive, renderWord } from './compare'
import { typeLikeWord } from './word'

describe('canonical form', () => {
  it('builds fractions from operand runs', () => {
    expect(canonical('1/n')).toBe('F{1}{n}')
    expect(canonical('(x-\\mu)/\\sigma')).toBe('F{x−μ}{σ}')
    expect(canonical('MU_x/MU_y')).toBe('F{MS{U}{x}{}}{MS{U}{y}{}}')
    expect(canonical('a+b/c')).toBe('a+F{b}{c}')
    expect(canonical('1/n x')).toBe('F{1}{n}x')
  })

  it('eats the space after a control word, like Word', () => {
    expect(canonical('\\Delta Q/Q')).toBe('F{ΔQ}{Q}')
    expect(canonical('\\alpha I/p_x')).toBe('F{αI}{S{p}{x}{}}')
  })

  it('handles scripts', () => {
    expect(canonical('x_i^2')).toBe(canonical('x^2_i'))
    expect(canonical('x_(i+1)')).toBe('S{x}{i+1}{}')
    expect(canonical('O_ij')).toBe('S{O}{ij}{}')
    expect(canonical('e^-x')).toBe('S{e}{}{−x}')
    expect(canonical("f'(x)")).toBe('S{f}{}{′}(x)')
  })

  it('handles accents after the base', () => {
    expect(canonical('x\\bar')).toBe('C{x}{̅}')
    expect(canonical('\\beta\\hat_1')).toBe('S{C{β}{̂}}{1}{}')
  })

  it('treats n-ary with and without ▒ the same', () => {
    expect(canonical('\\sum_(i=1)^n▒x_i')).toBe(canonical('\\sum_(i=1)^n x_i'))
    expect(canonical('\\sum_(i=1)^n \\of x_i')).toBe(canonical('\\sum_(i=1)^n x_i'))
  })

  it('handles roots and binomials', () => {
    expect(canonical('\\sqrt(n)')).toBe('R√{n}')
    expect(canonical('(n\\atop k)')).toBe('(A{n}{k})')
  })
})

describe('matching', () => {
  it('accepts equivalent typings', () => {
    expect(matches('x\\bar =1/n  \\sum_(i=1)^n▒x_i', 'x\\bar=1/n \\sum_(i=1)^n x_i')).toBe(true)
    expect(matches('x^\\alpha  y^(1-\\alpha)', 'x^\\alpha  y^(1-\\alpha)')).toBe(true)
    expect(matches('E(X)=μ', 'E(X)=\\mu')).toBe(true)
    expect(matches('a <= b', 'a\\le b')).toBe(true)
  })

  it('rejects different equations', () => {
    expect(matches('x^2', 'x_2')).toBe(false)
    expect(matches('1/n+1', '1/(n+1)')).toBe(false)
    expect(matches('', 'x')).toBe(false)
  })
})

describe('rendering', () => {
  it('never throws on half-typed input', () => {
    for (const s of ['(', '1/', 'x_', '\\sum_(', '\\sqrt(', '\\alph', ')', '^', '/x', 'x\\bar_', '"abc', '▒', '¦']) {
      expect(() => renderWord(s)).not.toThrow()
    }
  })
})

describe('live view, like a Word equation while typing', () => {
  it('keeps 1/n as typed until a space or operator', () => {
    expect(live('1/n')).toBe('1L/n')
    expect(live('1/n ')).toBe('F{1}{n}')
    expect(live('1/n=')).toBe('F{1}{n}=')
    expect(live('1/n+')).toBe('F{1}{n}+')
  })

  it('converts a control word only once it is finished', () => {
    expect(live('\\sqrt')).toBe('L\\sqrt')
    expect(live('\\alph')).toBe('L\\alph')
    expect(live('\\alpha ')).toBe('α')
    expect(live('\\sqrt(')).toBe('L√(')
    expect(live('\\in')).toBe('L\\in') // not ∈ – you might be typing \infty
  })

  it('needs a second space after a control word to build up', () => {
    expect(live('x^\\alpha ')).toBe('xL^α')
    expect(live('x^\\alpha  ')).toBe('S{x}{}{α}')
  })

  it('builds only inside a bracket that was just closed', () => {
    expect(live('\\sqrt(a^2-')).toBe('L√(S{a}{}{2}−')
    expect(live('\\sqrt(a^2-b^2)')).toBe('L√(S{a}{}{2}−S{b}{}{2})')
    expect(live('\\sqrt(a^2-b^2) ')).toBe('R√{S{a}{}{2}−S{b}{}{2}}')
    expect(live('1/(n-1)')).toBe('1L/(n−1)')
  })

  it('shows scripts and sums as typed until built', () => {
    expect(live('x_i')).toBe('xL_i')
    expect(live('x_i ')).toBe('S{x}{i}{}')
    expect(live('\\sum_(i=1)^n')).toBe('L∑L_(i=1)L^n')
    expect(live('\\sum_(i=1)^n ')).toBe('N∑{i=1}{n}')
  })

  it('builds what is before a slash', () => {
    expect(live('x_i/')).toBe('S{x}{i}{}L/')
    expect(live('(a+b)/')).toBe('(a+b)L/')
  })

  it('builds a / _ ^ followed by a space at once, with an empty box', () => {
    expect(live('a/ ')).toBe('F{a}{□}')
    expect(live('a/ b')).toBe('F{a}{b}')
    expect(live('1/ n ')).toBe('F{1}{n}')
    expect(live('x_ ')).toBe('S{x}{□}{}')
    expect(matches('1/ n', '1/n')).toBe(true)
  })

  it('handles the inflation formula step by step', () => {
    expect(live('\\pi=(P_t-P_(t-1))/')).toBe('π=(S{P}{t}{}−S{P}{t−1}{})L/')
    expect(live('\\pi=(P_t-P_(t-1))/P_(t-1) ')).toBe('π=F{S{P}{t}{}−S{P}{t−1}{}}{S{P}{t−1}{}}')
    expect(matches('\\pi=(P_t-P_(t-1))/P_(t-1)', '\\pi=(P_t-P_(t-1))/P_(t-1)')).toBe(true)
  })

  it('remembers where each symbol was typed (for the caret)', () => {
    const out = typeLikeWord('\\alpha +x_i')
    expect(out[0]).toMatchObject({ c: 'α', a: 0, b: 7 })
    expect(out[1]).toMatchObject({ c: '+', a: 7, b: 8 })
  })

  it('never throws on half-typed input', () => {
    for (const s of ['(', '1/', 'x_', '\\sum_(', '\\sqrt(', '\\alph', ')', '^', '/x', 'x\\bar_', '"abc', '▒', '¦', '\\', ' ', '  /  ']) {
      expect(() => renderLive(s)).not.toThrow()
    }
  })
})

describe('spaces work like in Word', () => {
  it('a space that builds something up is eaten', () => {
    expect(matches('MU_x /MU_y', 'MU_x/MU_y')).toBe(true)
    expect(matches('MU_x / MU_y', 'MU_x/MU_y')).toBe(true)
    expect(matches('z = (x-\\mu)/\\sigma', 'z=(x-\\mu)/\\sigma')).toBe(true)
    expect(matches('E(X) = \\mu', 'E(X)=\\mu')).toBe(true)
  })

  it('a space still ends a denominator', () => {
    expect(canonical('1/n x')).toBe('F{1}{n}x')
    expect(matches('1/nx', '1/n x')).toBe(false)
  })

  it('a finished fraction is not pulled into the next one', () => {
    expect(canonical('1/n x/2')).toBe('F{1}{n}F{x}{2}')
  })

  it('accepts the answer without a final space', () => {
    expect(matches('z=(x-\\mu)/\\sigma', 'z=(x-\\mu)/\\sigma')).toBe(true)
    expect(matches('x\\bar', 'x\\bar')).toBe(true)
  })
})
