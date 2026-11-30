import { describe, expect, it } from 'vitest'
import { canonical, canonicalLive as live, matches, renderLive, renderWord } from './compare'
import { SC, SO } from './parse'
import { applyInput, backspace, moveCaret, moveVertical, typeAll, typeChar, type Edit } from './word'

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
    expect(matches(typeAll('x\\bar =1/n  \\sum_(i=1)^n▒x_i'), 'x\\bar=1/n \\sum_(i=1)^n x_i')).toBe(true)
    expect(matches(typeAll('x^\\alpha  y^(1-\\alpha)'), 'x^\\alpha  y^(1-\\alpha)')).toBe(true)
    expect(matches(typeAll('E(X)=μ'), 'E(X)=\\mu')).toBe(true)
    expect(matches(typeAll('a <= b'), 'a\\le b')).toBe(true)
  })

  it('rejects different equations', () => {
    expect(matches(typeAll('x^2'), 'x_2')).toBe(false)
    expect(matches(typeAll('1/n+1'), '1/(n+1)')).toBe(false)
    expect(matches(typeAll(''), 'x')).toBe(false)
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
    expect(matches(typeAll('1/ n'), '1/n')).toBe(true)
  })

  it('handles the inflation formula step by step', () => {
    expect(live('\\pi=(P_t-P_(t-1))/')).toBe('π=(S{P}{t}{}−S{P}{t−1}{})L/')
    expect(live('\\pi=(P_t-P_(t-1))/P_(t-1) ')).toBe('π=F{S{P}{t}{}−S{P}{t−1}{}}{S{P}{t−1}{}}')
    expect(matches(typeAll('\\pi=(P_t-P_(t-1))/P_(t-1)'), '\\pi=(P_t-P_(t-1))/P_(t-1)')).toBe(true)
  })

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
    expect(matches(typeAll('1/ n'), '1/n')).toBe(true)
  })

  it('handles the inflation formula step by step', () => {
    expect(live('\\pi=(P_t-P_(t-1))/')).toBe('π=(S{P}{t}{}−S{P}{t−1}{})L/')
    expect(live('\\pi=(P_t-P_(t-1))/P_(t-1) ')).toBe('π=F{S{P}{t}{}−S{P}{t−1}{}}{S{P}{t−1}{}}')
    expect(matches(typeAll('\\pi=(P_t-P_(t-1))/P_(t-1)'), '\\pi=(P_t-P_(t-1))/P_(t-1)')).toBe(true)
  })

  it('never throws on half-typed input', () => {
    for (const s of ['(', '1/', 'x_', '\\sum_(', '\\sqrt(', '\\alph', ')', '^', '/x', 'x\\bar_', '"abc', '▒', '¦', '\\', ' ', '  /  ']) {
      expect(() => renderLive(typeAll(s))).not.toThrow()
    }
  })
})

describe('spaces work like in Word', () => {
  it('a space that builds something up is eaten', () => {
    expect(matches(typeAll('MU_x /MU_y'), 'MU_x/MU_y')).toBe(true)
    expect(matches(typeAll('MU_x / MU_y'), 'MU_x/MU_y')).toBe(true)
    expect(matches(typeAll('z = (x-\\mu)/\\sigma'), 'z=(x-\\mu)/\\sigma')).toBe(true)
    expect(matches(typeAll('E(X) = \\mu'), 'E(X)=\\mu')).toBe(true)
  })

  it('a space still ends a denominator', () => {
    expect(canonical('1/n x')).toBe('F{1}{n}x')
    expect(matches(typeAll('1/nx'), '1/n x')).toBe(false)
  })

  it('a finished fraction is not pulled into the next one', () => {
    expect(canonical('1/n x/2')).toBe('F{1}{n}F{x}{2}')
  })

  it('accepts the answer without a final space', () => {
    expect(matches(typeAll('z=(x-\\mu)/\\sigma'), 'z=(x-\\mu)/\\sigma')).toBe(true)
    expect(matches(typeAll('x\\bar'), 'x\\bar')).toBe(true)
  })
})

// type into an existing state, return the new state
const type = (e: Edit, typed: string) => Array.from(typed).reduce(typeChar, e)
const show = (e: Edit) => live2(e.s)
import { canonicalText } from './compare'
const live2 = (text: string) => canonicalText(text)

describe('boxes, like in a Word equation', () => {
  it('keeps typing inside a box: x_ + space, then t-1', () => {
    const e = type({ s: '', p: 0 }, '\\pi_ t-1')
    expect(show(e)).toBe('S{π}{t−1}{}')
    // and arrow right leaves the box
    const out = type({ s: e.s, p: moveCaret(e.s, e.p, 1) }, '=0')
    expect(show(out)).toBe('S{π}{t−1}{}=0')
  })

  it('types into the denominator after 1/ + space', () => {
    const e = type({ s: '', p: 0 }, '1/ n+1')
    expect(show(e)).toBe('F{1}{n+1}')
  })

  it('can go back into a numerator and type there', () => {
    let e = type({ s: '', p: 0 }, 'a/b ')
    expect(show(e)).toBe('F{a}{b}')
    e = { s: e.s, p: moveCaret(e.s, e.p, -1) } // into the denominator, after b
    e = { s: e.s, p: moveVertical(e.s, e.p, -1)! } // up to the numerator
    e = type(e, '+c')
    expect(show(e)).toBe('F{a+c}{b}')
  })

  it('arrow keys skip positions that do not exist in Word', () => {
    const s = typeAll('a/b ')
    expect(s).toBe(SO + 'a' + SC + '/' + SO + 'b' + SC)
    // start → before fraction(0) → in numerator(1) → after a(2) → in denominator(5) → after b(6) → after fraction(7)
    const stops = [0]
    let p = 0
    while (p < s.length) stops.push((p = moveCaret(s, p, 1)))
    expect(stops).toEqual([0, 1, 2, 5, 6, 7])
  })

  it('backspace steps into a built thing, then takes it apart at the start of a box', () => {
    let e: Edit = { s: typeAll('x_i '), p: typeAll('x_i ').length }
    e = backspace(e)! // into the subscript
    expect(e.s[e.p]).toBe(SC)
    e = { s: e.s, p: e.p - 1 } // before i
    e = backspace(e)! // start of the box: back to x_i as typed
    expect(e.s).toBe('x_i')
  })

  it('handles paste and editing in the middle', () => {
    const e = applyInput({ s: '', p: 0 }, '1/n ', 4)
    expect(show(e)).toBe('F{1}{n}')
  })

  it('a space does not split the numerator', () => {
    expect(canonical('2 x/y')).toBe('F{2x}{y}')
  })
})
