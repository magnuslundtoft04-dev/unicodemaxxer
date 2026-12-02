import { describe, expect, it } from 'vitest'
import { canonical, canonicalLive as live, canonicalLiveText as seqLive, canonicalText, isDone, matches, partialMatch, renderLive, renderWord } from './compare'
import { SC, SO } from './parse'
import { applyInput, backspace, buildAll, deleteForward, extendSelection, moveCaret, moveVertical, typeAll, typeChar, wordAt, type Edit } from './word'

/** The field after deleting the selection a … b (what the browser does on the second Backspace). */
function del(s: string, a: number, b: number): string {
  const lo = Math.min(a, b)
  const hi = Math.max(a, b)
  return applyInput({ s, p: hi }, s.slice(0, lo) + s.slice(hi), lo).s
}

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

  it('builds a / _ ^ followed by a space at once, with an empty box, the caret after it (Word A12)', () => {
    expect(live('a/ ')).toBe('F{a}{□}')
    expect(live('x_ ')).toBe('S{x}{□}{}')
    expect(live('x^ ')).toBe('S{x}{}{□}')
    // Word: 1/ + space, then q → 1/⬚ followed by q (the caret is after the fraction)
    expect(live('1/ q')).toBe('F{1}{□}q')
    expect(matches(typeAll('1/ n'), '1/n')).toBe(false)
  })

  it('builds a root at once on a space after √ (\\sqrt + two spaces): an empty box under it', () => {
    expect(live('\\sqrt ')).toBe('L√') // the first space turns \\sqrt into √
    expect(live('\\sqrt  ')).toBe('R√{□}') // the second builds √⬚, caret after it
    expect(live('\\sqrt  x ')).toBe('R√{□}x')
    expect(live('\\cbrt  ')).toBe('R∛{□}')
    expect(live('\\sqrt(x) ')).toBe('R√{x}') // unchanged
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

  it('builds a / _ ^ followed by a space at once, with an empty box, the caret after it (Word A12)', () => {
    expect(live('a/ ')).toBe('F{a}{□}')
    expect(live('x_ ')).toBe('S{x}{□}{}')
    expect(live('x^ ')).toBe('S{x}{}{□}')
    // Word: 1/ + space, then q → 1/⬚ followed by q (the caret is after the fraction)
    expect(live('1/ q')).toBe('F{1}{□}q')
    expect(matches(typeAll('1/ n'), '1/n')).toBe(false)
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
    // but "/ " builds at once with an empty denominator and the caret after it,
    // so MU_x / MU_y is not MU_x over MU_y in Word
    expect(matches(typeAll('MU_x / MU_y'), 'MU_x/MU_y')).toBe(false)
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
const live2 = (text: string) => canonicalText(text)

describe('boxes, like in a Word equation', () => {
  it('x_ + space: ← goes into the empty box, typing there stays in it, → leaves it', () => {
    let e = type({ s: '', p: 0 }, '\\pi_ ')
    e = { s: e.s, p: moveCaret(e.s, e.p, -1) } // into the ⬚
    e = type(e, 't-1')
    expect(show(e)).toBe('S{π}{t−1}{}')
    const out = type({ s: e.s, p: moveCaret(e.s, e.p, 1) }, '=0')
    expect(show(out)).toBe('S{π}{t−1}{}=0')
  })

  it('Word D5: 1/n, ← (end of the denominator), +1', () => {
    let e = type({ s: '', p: 0 }, '1/n ')
    e = type({ s: e.s, p: moveCaret(e.s, e.p, -1) }, '+1')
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

  it('handles paste and editing in the middle', () => {
    const e = applyInput({ s: '', p: 0 }, '1/n ', 4)
    expect(show(e)).toBe('F{1}{n}')
  })

  it('a space Word keeps splits the numerator (iℏ ∂ψ/∂t), one right before / does not', () => {
    expect(canonical('2 x/y')).toBe('2F{x}{y}')
    // the space after \hbar is eaten by the control word; a second one is kept and splits
    expect(canonical('i\\hbar \\partial \\psi/\\partial t')).toBe('F{iℏ∂ψ}{∂t}')
    expect(canonical('i\\hbar  \\partial \\psi/\\partial t')).toBe('iℏF{∂ψ}{∂t}')
    expect(canonical('a /b')).toBe('F{a}{b}')
  })

  it('shows a space Word keeps, so you can see it and move over it', () => {
    expect(renderLive(typeAll('a b'))).toContain('<mspace')
    expect(renderWord('a b')).toContain('<mspace')
  })
})

describe('scripts in every combination Word allows', () => {
  it('nests the same script: Y_t_t, x^a^b, any depth', () => {
    expect(canonical('Y_t_t')).toBe('S{Y}{S{t}{t}{}}{}')
    expect(canonical('x^a^b')).toBe('S{x}{}{S{a}{}{b}}')
    // like Word's grammar: inside the subscript they nest from the left
    expect(canonical('a_b_c_d')).toBe('S{a}{S{S{b}{c}{}}{d}{}}{}')
  })

  it('puts a sub and a sup together, in either order', () => {
    expect(canonical('Y_t_t^2')).toBe('S{Y}{S{t}{t}{}}{2}')
    expect(canonical('x^2_i')).toBe(canonical('x_i^2'))
  })

  it('builds Y_t_t on space, and keeps it while typing', () => {
    expect(live('Y_t_t')).toBe('YL_tL_t')
    expect(live('Y_t_t ')).toBe('S{Y}{S{t}{t}{}}{}')
  })

  it('a second subscript after a built one does not leave an empty box', () => {
    expect(canonical('Y_t _t')).not.toContain('□')
  })

  it('accepts ² and ₁ typed directly', () => {
    expect(canonical('x²')).toBe(canonical('x^2'))
    expect(canonical('x₁')).toBe(canonical('x_1'))
    expect(canonical('σ²')).toBe(canonical('\\sigma^2'))
    expect(canonical('x_i²')).toBe(canonical('x_i^2'))
    expect(matches(typeAll('R²'), 'R^2')).toBe(true)
  })

  it("reads f'' as one double prime", () => {
    expect(canonical("f''(x)")).toBe('S{f}{}{′′}(x)')
    expect(canonical("u'(c)")).toBe('S{u}{}{′}(c)')
  })
})

// Cases from the reference tests of Word's math engine (Murray Sargent,
// MurrayIII/UnicodeMathML test/testmml.js), written the way you type them.
describe("Word's own reference cases", () => {
  it('builds these like Word does', () => {
    expect(canonical('x=(-b\\pm\\sqrt(b^2-4ac))/2a')).toBe('x=F{−b±R√{S{b}{}{2}−4ac}}{2a}')
    expect(canonical('d^n f(x)/dx^n=0')).toBe('F{S{d}{}{n}f(x)}{dS{x}{}{n}}=0')
    expect(canonical('((a+b))/c')).toBe('F{(a+b)}{c}')
    expect(canonical('d/dx (x^2+x+1)=2x+1')).toBe('F{d}{dx}(S{x}{}{2}+x+1)=2x+1')
    expect(canonical('a_(b^i+1)+1+c^(d_i+2)+1')).toBe('S{a}{S{b}{}{i}+1}{}+1+S{c}{}{S{d}{i}{}+2}+1')
    expect(canonical('a^2+b^2=c^2')).toBe(canonical('a²+b²=c²'))
    expect(canonical('\\alpha₂³/(\\beta₂³+\\gamma₂³)')).toBe('F{S{α}{2}{3}}{S{β}{2}{3}+S{γ}{2}{3}}')
    expect(canonical('a\\le b\\le c')).toBe('a≤b≤c')
  })

  it('a kept space ends the numerator: iℏ ∂ψ(x,t)/∂t has only ∂ψ(x,t) on top', () => {
    expect(canonical('ih \\partial \\psi(x,t)/\\partial t')).toBe('ihF{∂ψ(x,t)}{∂t}')
  })

  it('stops the caret where Word does in a/b+c/d=0', () => {
    const s = typeAll('a/b+c/d=0')
    const stops = [0]
    let p = 0
    while (p < s.length) stops.push((p = moveCaret(s, p, 1)))
    // home, then: start num, end num, start den, end den, after fraction,
    // after +, start num, end num, start den, end den, after fraction, after =, end
    expect(stops.length).toBe(14)
  })

  it('typing q at each of those stops gives what Word gives', () => {
    const expected = ['qa/b+c/d=0', 'aq/b+c/d=0', 'a/qb+c/d=0', 'a/bq+c/d=0', 'a/b q+c/d=0', 'a/b+q c/d=0', 'a/b+qc/d=0',
      'a/b+cq/d=0', 'a/b+c/qd=0', 'a/b+c/dq=0', 'a/b+c/d q=0', 'a/b+c/d=q0', 'a/b+c/d=0q']
    const s = typeAll('a/b+c/d=0')
    // Word's list starts at the first stop after home (inside the first numerator)
    const stops: number[] = []
    let p = 0
    while (p < s.length) stops.push((p = moveCaret(s, p, 1)))
    const got = stops.map((q) => canonicalText(typeChar({ s, p: q }, 'q').s))
    expect(got).toEqual(expected.map((x) => canonical(x)))
  })
})

describe('quotes and spaces, like in Word', () => {
  it('"t-test" is normal text', () => {
    expect(canonical('"t-test"')).toBe('"t-test"')
    expect(renderWord('"t-test"')).toContain('<mtext')
    expect(canonical('t-test')).toBe('t−test')
  })

  it('shows the quote while the text is still open', () => {
    expect(renderLive(typeAll('"t-te'))).toContain('"t-te')
  })

  it('eats only the first space after a bracket; more spaces show', () => {
    const one = typeAll('f(x) ')
    const three = typeAll('f(x)   ')
    expect(renderLive(one)).not.toContain('<mspace')
    expect(renderLive(three).split('<mspace').length - 1).toBe(2)
  })

  it('backspace after three spaces removes one visible space', () => {
    let e: Edit = { s: typeAll('a   '), p: typeAll('a   ').length }
    e = backspace(e) ?? applyInput(e, e.s.slice(0, -1), e.p - 1)
    expect(renderLive(e.s).split('<mspace').length - 1).toBe(2)
  })
})

describe('moving like Word, part 2', () => {
  it('Word D2: ↑ from the subscript and ↓ from the superscript go to the end of the base x', () => {
    const s = typeAll('x_i^2 ')
    const base = s.indexOf('x') + 1
    expect(moveVertical(s, s.indexOf('i'), -1)).toBe(base) // ↑ from the start of the subscript
    expect(moveVertical(s, s.indexOf('2'), 1)).toBe(base) // ↓ from the start of the superscript
    expect(moveVertical(s, base, 1)).toBe(s.indexOf('i')) // ↓ from the base: back into the subscript
    expect(moveVertical(s, base, -1)).toBe(s.indexOf('2')) // ↑ from the base: the superscript
  })


  it('double-click picks the word or number', () => {
    const s = typeAll('MU_x=12+ab')
    const on = (ch: string) => s.slice(...wordAt(s, s.indexOf(ch), s.indexOf(ch) + 1))
    expect(on('2')).toBe('12')
    expect(on('b')).toBe('ab')
    expect(on('+')).toBe('+')
  })
})

describe('multiplication is *', () => {
  it('accepts \\cdot and · for *', () => {
    expect(matches(typeAll('w=p\\cdot MP_L'), 'w=p*MP_L')).toBe(true)
    expect(matches(typeAll('w=p·MP_L'), 'w=p*MP_L')).toBe(true)
    expect(matches(typeAll('w=p*MP_L'), 'w=p*MP_L')).toBe(true)
    expect(matches(typeAll('w=pMP_L'), 'w=p*MP_L')).toBe(false)
  })

  it('shows * as Word does (∗) and leaves \\cdots alone', () => {
    expect(renderWord('a*b')).toContain('∗')
    expect(canonical('a+\\cdots')).toBe('a+⋯')
  })
})

describe('the big check-up', () => {
  it("knows Word's symbol control words", () => {
    for (const [cw, ch] of [['hbar', 'ℏ'], ['therefore', '∴'], ['because', '∵'], ['circ', '∘'], ['oplus', '⊕'],
      ['lceil', '⌈'], ['rfloor', '⌋'], ['Longrightarrow', '⟹'], ['iff', '⟺'], ['dd', 'ⅆ'], ['norm', '‖']]) {
      expect(canonical('a\\' + cw + ' b')).toBe('a' + ch + 'b')
    }
  })

  it("puts a prime after a script letter in the script, like Word (Y_t' → Y with t′)", () => {
    expect(canonical("Y_t'")).toBe('S{Y}{S{t}{}{′}}{}')
    expect(canonical("Y'_t")).toBe('S{Y}{t}{′}')
    expect(canonical('a\\prime')).toBe('S{a}{}{′}')
  })

  it('treats ⌈ ⌉ ⌊ ⌋ as brackets', () => {
    expect(canonical('\\lceil x/2\\rceil ')).toBe('⌈F{x}{2}⌉')
  })

  it('a space after ln is not an extra gap (Word: function apply)', () => {
    expect(renderWord('ln x')).not.toContain('<mspace')
    expect(renderWord('a b')).toContain('<mspace')
  })

  it('big operators from the list build limits', () => {
    expect(canonical('\\bigoplus_(i=1)^n x_i')).toBe('N⨁{i=1}{n}S{x}{i}{}')
  })
})

describe('signs', () => {
  it('a minus after = or ( or at the start is a sign, tight like Word', () => {
    expect(renderWord('x=-1/\\varepsilon')).toContain('form="prefix"')
    expect(renderWord('-b')).toContain('form="prefix"')
    expect(renderWord('(-b)')).toContain('form="prefix"')
    expect(renderWord('a-b')).not.toContain('form="prefix"')
    expect(renderWord('(a)-b')).not.toContain('form="prefix"')
  })
})

describe('an answer counts only when it is done (looks exactly like the formula)', () => {
  it('not while part of it is still typed text', () => {
    expect(isDone(typeAll('1/n'), '1/n')).toBe(false)
    expect(isDone(typeAll('1/n '), '1/n')).toBe(true)
    expect(isDone(typeAll('x_i'), 'x_i')).toBe(false)
    expect(isDone(typeAll('x_i '), 'x_i')).toBe(true)
    expect(isDone(typeAll('E(X)=\\mu'), 'E(X)=\\mu')).toBe(false) // \mu not finished
    expect(isDone(typeAll('E(X)=\\mu '), 'E(X)=\\mu')).toBe(true)
    expect(isDone(typeAll('1/ '), '1/n')).toBe(false) // empty box
  })

  it('a control word space alone does not build – like Word you need another key', () => {
    expect(isDone(typeAll('z=(x-\\mu)/\\sigma '), 'z=(x-\\mu)/\\sigma')).toBe(false)
    expect(isDone(typeAll('z=(x-\\mu)/\\sigma  '), 'z=(x-\\mu)/\\sigma')).toBe(true)
  })

  it('Enter builds everything up at once', () => {
    expect(isDone(buildAll(typeAll('z=(x-\\mu)/\\sigma')), 'z=(x-\\mu)/\\sigma')).toBe(true)
    expect(isDone(buildAll(typeAll('1/n')), '1/n')).toBe(true)
  })

  it('things with nothing to build are done right away', () => {
    expect(isDone(typeAll('P(A)+P(B)'), 'P(A)+P(B)')).toBe(true)
  })
})

describe('race helpers', () => {
  it('partialMatch grows as more of the formula is right', () => {
    const t = 'x\\bar=1/n \\sum_(i=1)^n x_i'
    const a = partialMatch(typeAll('x\\bar='), t)
    const b = partialMatch(typeAll('x\\bar=1/n '), t)
    const c = partialMatch(typeAll('x\\bar=1/n \\sum_(i=1)^n '), t)
    expect(a).toBeGreaterThan(0)
    expect(b).toBeGreaterThan(a)
    expect(c).toBeGreaterThan(b)
    expect(c).toBeLessThan(1)
    expect(partialMatch(buildAll(typeAll(t)), t)).toBe(1)
    expect(partialMatch(typeAll('q'), t)).toBe(0)
  })
})

describe('\\times is * too', () => {
  it('accepts \\times and × as *', () => {
    expect(matches(typeAll('Y_t=T_t\\times S_t\\times I_t'), 'Y_t=T_t*S_t*I_t')).toBe(true)
    expect(matches(typeAll('Y_t=T_t×S_t×I_t'), 'Y_t=T_t*S_t*I_t')).toBe(true)
  })
})

describe('accents build like Word (x\\bar)', () => {
  it('puts the bar over its letter only on the second space', () => {
    // first space: \bar becomes the bar, but it is not over the x yet
    expect(live('x\\bar ')).toBe('xL̅')
    expect(isDone(typeAll('x\\bar '), 'x\\bar')).toBe(false)
    // second space: built, and that space is eaten
    expect(live('x\\bar  ')).toBe(live('x\\bar=').replace('=', ''))
    expect(isDone(typeAll('x\\bar  '), 'x\\bar')).toBe(true)
  })

  it('also builds on an operator, a closing bracket or Enter', () => {
    expect(isDone(typeAll('x\\bar=1'), 'x\\bar=1')).toBe(true)
    expect(isDone(typeAll('P(A\\bar)'), 'P(A\\bar)')).toBe(true)
    expect(isDone(buildAll(typeAll('x\\bar ')), 'x\\bar')).toBe(true)
  })

  it('takes a built accent away like any object: select, then delete', () => {
    const s = typeAll('x\\bar  ')
    const sel = backspace({ s, p: s.length })!
    expect([sel.a, sel.p]).toEqual([0, s.length])
    expect(del(s, sel.a!, sel.p)).toBe('')
  })

  it('keeps the letter under the bar in a box: delete it and ⬚ stays under the bar', () => {
    const s = typeAll('x\\bar  ')
    const inBox = s.indexOf('x') + 1
    const e = applyInput({ s, p: inBox }, s.slice(0, inBox - 1) + s.slice(inBox), inBox - 1)
    expect(seqLive(e.s)).toBe('C{□}{̅}')
    // type a new letter in the box: the bar is over it
    const f = typeChar(e, 'y')
    expect(seqLive(f.s)).toBe('C{y}{̅}')
    expect(isDone(f.s, 'y\\bar')).toBe(true)
  })
})

describe('deleting like Word: an object is selected first, then deleted; ⬚ stays', () => {
  // type something, then put the caret at a spot (marker: the n-th char c)
  const at = (s: string, ch: string, after = true, nth = 0) => {
    let k = -1
    for (let i = 0; i <= nth; i++) k = s.indexOf(ch, k + 1)
    return after ? k + 1 : k
  }
  const bs = (e: Edit): Edit => {
    const r = backspace(e)
    if (r?.a !== undefined) return r
    return r ?? applyInput(e, e.s.slice(0, e.p - 1) + e.s.slice(e.p), e.p - 1)
  }

  it('Backspace right after a fraction selects it, the second Backspace deletes it', () => {
    const s = typeAll('a+1/n ')
    const r = backspace({ s, p: s.length })!
    expect(r.s).toBe(s) // nothing deleted yet
    expect([r.a, r.p]).toEqual([2, s.length]) // the whole fraction is selected
    expect(seqLive(del(s, r.a!, r.p))).toBe('a+')
  })

  it('every kind of object: script, root, accent, n-ary, built brackets', () => {
    for (const [typed, left] of [['a+x_i ', 'a+'], ['a+x^2 ', 'a+'], ['a+x_i^2 ', 'a+'], ['a+\\sqrt(x) ', 'a+'], ['a+x\\bar  ', 'a+'], ['a+\\sum_(i=1)^n ', 'a+'], ['a+(b+c) ', 'a+']] as const) {
      const s = typeAll(typed)
      const r = backspace({ s, p: s.length })
      expect(r?.a, typed).toBeDefined()
      expect(seqLive(del(s, r!.a!, r!.p)), typed).toBe(left)
    }
  })

  it('Delete right before an object selects it too', () => {
    const s = typeAll('1/n ')
    const r = deleteForward({ s, p: 0 })!
    expect([r.a, r.p]).toEqual([0, s.length])
  })

  it('emptying a denominator leaves ⬚, and Backspace in ⬚ selects the fraction instead of deleting ⬚', () => {
    let e: Edit = { s: typeAll('1/n '), p: 0 }
    e.p = at(e.s, 'n') // after n, in the denominator
    e = bs(e)
    expect(seqLive(e.s)).toBe('F{1}{□}')
    const r = bs(e)
    expect(r.s).toBe(e.s) // ⬚ is still there
    expect([r.a, r.p]).toEqual([0, e.s.length]) // the fraction is selected
  })

  it('the same in a numerator, a subscript, a superscript, a root and n-ary limits', () => {
    for (const [typed, ch, empty] of [
      ['1/n ', '1', 'F{□}{n}'],
      ['x_i ', 'i', 'S{x}{□}{}'],
      ['x^2 ', '2', 'S{x}{}{□}'],
      ['\\sqrt(x) ', 'x', 'R√{□}'],
      ['\\sum_(i=1)^n ', 'n', 'N∑{i=1}{□}'],
    ] as const) {
      let e: Edit = { s: typeAll(typed), p: 0 }
      e.p = at(e.s, ch)
      e = bs(e)
      expect(seqLive(e.s), typed).toBe(empty)
      const r = bs(e)
      expect(r.s, typed).toBe(e.s)
      expect(r.a, typed).toBeDefined()
    }
  })

  it('Delete at the end of a box (or in ⬚) selects the object', () => {
    const s = typeAll('1/n ')
    const r = deleteForward({ s, p: at(s, '1') })! // end of the numerator
    expect([r.a, r.p]).toEqual([0, s.length])
  })

  it('Backspace at the start of a non-empty box selects the object (it would hit its delimiter)', () => {
    const s = typeAll('a+1/n ')
    const r = backspace({ s, p: at(s, 'n', false) })! // before n
    expect([r.a, r.p]).toEqual([2, s.length])
  })

  it('deleting the base of a script leaves ⬚ as the base', () => {
    let e: Edit = { s: typeAll('x_i '), p: 1 }
    e = bs(e)
    expect(seqLive(e.s)).toBe('S{□}{i}{}')
    e = typeChar(e, 'y')
    expect(seqLive(e.s)).toBe('S{y}{i}{}')
  })

  it('a deleted object can be typed again and the answer is done', () => {
    const s = typeAll('x\\bar=1/n ')
    const r = backspace({ s, p: s.length })!
    let e: Edit = { s: del(s, r.a!, r.p), p: Math.min(r.a!, r.p) }
    for (const ch of '1/n ') e = typeChar(e, ch)
    expect(isDone(e.s, 'x\\bar=1/n')).toBe(true)
  })
})

describe('selecting like Word: crossing a delimiter selects the whole object', () => {
  it('Shift+← at the end of a fraction selects all of it, Shift+→ takes it off again', () => {
    const s = typeAll('a+1/n ')
    const end = s.length
    let [a, c] = extendSelection(s, end, moveCaret(s, end, -1), -1)
    expect([a, c]).toEqual([end, 2])
    ;[a, c] = extendSelection(s, a, moveCaret(s, c, 1), 1)
    expect(a).toBe(c) // nothing selected
  })

  it('from the numerator into the denominator selects the fraction', () => {
    const s = typeAll('1/n ')
    const [a, c] = extendSelection(s, 1, s.indexOf('n') + 1)
    expect([Math.min(a, c), Math.max(a, c)]).toEqual([0, s.length])
  })

  it('inside one box it is an ordinary selection', () => {
    const s = typeAll('1/(n-1) ')
    const k = s.indexOf('n')
    expect(extendSelection(s, k, k + 2)).toEqual([k, k + 2])
  })
})

describe('spaces and numbers, like Word', () => {
  it('drops a typed space around = + − (Word spaces them itself)', () => {
    expect(typeAll('a + b = c')).toBe(typeAll('a+b=c'))
    expect(typeAll('x \\le y')).toBe(typeAll('x\\le y'))
    // more than one space is what you asked for: one stays
    expect(renderLive(typeAll('a  + b'))).toContain('<mspace')
  })

  it('a comma or point between or before digits is part of the number', () => {
    expect(canonical('10,100')).toBe('10,100')
    expect(renderWord('10,100')).toContain('>10,100</mn>')
    expect(renderWord('10, 100')).not.toContain('>10,100</mn>')
    // so K/N,1 has N,1 under the bar, and K/N, 1 does not
    expect(canonical('F(K/N,1)')).toBe('F(F{K}{N,1})')
    expect(canonical('F(K/N, 1)')).toBe('F(F{K}{N},1)')
  })
})

describe('fractions in fractions, typed every way', () => {
  it('builds the same structure as Word', () => {
    expect(canonical('a/b/c')).toBe('F{F{a}{b}}{c}')
    expect(canonical('(a/b)/(c/d)')).toBe('F{F{a}{b}}{F{c}{d}}')
    expect(canonical('1/(1+1/x)')).toBe('F{1}{1+F{1}{x}}')
    expect(canonical('(\\Delta Q/Q)/(\\Delta p/p)')).toBe('F{F{ΔQ}{Q}}{F{Δp}{p}}')
    expect(canonical('p_1/p_2=(1+1/\\varepsilon_2)/(1+1/\\varepsilon_1)')).toBe('F{S{p}{1}{}}{S{p}{2}{}}=F{1+F{1}{S{ε}{2}{}}}{1+F{1}{S{ε}{1}{}}}')
  })

  it('Word E7: 1/ space, ← ← to the numerator, a, ↓ to the ⬚, 1/x space', () => {
    let e: Edit = { s: '', p: 0 }
    for (const ch of '1/ ') e = typeChar(e, ch)
    expect(canonicalText(e.s)).toBe('F{1}{□}')
    e = { s: e.s, p: moveCaret(e.s, e.p, -1) } // into the empty denominator
    e = { s: e.s, p: moveCaret(e.s, e.p, -1) } // end of the numerator
    e = typeChar(e, 'a')
    e = { s: e.s, p: moveVertical(e.s, e.p, 1)! } // down into ⬚
    for (const ch of '1/x ') e = typeChar(e, ch)
    expect(canonicalText(e.s)).toBe('F{1a}{F{1}{x}}')
  })

})

describe('up and down like Word (Microsoft: "use the vertical arrow that corresponds to the script\'s position")', () => {
  it('from the base, ↑ goes into the superscript and ↓ into the subscript; the opposite arrow comes back', () => {
    const s = typeAll('x^2 ')
    const base = s.indexOf('x') + 1
    const up = moveVertical(s, base, -1)!
    expect(s[up - 1]).toBe(SO) // start of the superscript box
    expect(moveVertical(s, base, 1)).toBeNull() // no subscript
    expect(moveVertical(s, up, 1)).toBe(base) // back to the base
    const t = typeAll('x_i ')
    expect(t[moveVertical(t, 1, 1)! - 1]).toBe(SO) // into the subscript
    expect(moveVertical(t, t.indexOf('i'), -1)).toBe(1)
  })

  it('between the limits of a sum', () => {
    const s = typeAll('\\sum_(i=1)^n ')
    const p = moveVertical(s, s.indexOf('i'), -1)!
    expect(s.slice(p, p + 1)).toBe('n')
  })

  it('a fraction inside a superscript: ↓ in its numerator goes to its denominator', () => {
    const s = typeAll('e^(a/b) ')
    const p = moveVertical(s, s.indexOf('a') + 1, 1)!
    expect(s[p - 1]).toBe('b')
  })
})

describe('typed empty brackets are an empty box, like Word', () => {
  it('√(), 1/(), x_() build with ⬚', () => {
    expect(live('\\sqrt() ')).toBe('R√{□}')
    expect(live('1/() ')).toBe('F{1}{□}')
    expect(live('x_() ')).toBe('S{x}{□}{}')
    expect(live('f() ')).toBe('f()') // a function call keeps its brackets
  })
})

describe('the root sign is never lower than a bracket (like Word)', () => {
  it('has a strut', () => {
    expect(renderWord('\\sqrt(n)')).toContain('<mphantom>')
  })
})

describe('things that look the same count as the same', () => {
  it('a decimal comma is a decimal point (Danish Word)', () => {
    expect(matches(typeAll('n=0,25z^2'), 'n=0.25z^2')).toBe(true)
    expect(isDone(typeAll('n=0,25z^2 '), 'n=0.25z^2')).toBe(true)
  })

  it('∆ (increment) is Δ, µ (micro) is μ', () => {
    expect(matches(typeAll('∆Q'), '\\Delta Q')).toBe(true)
    expect(matches(typeAll('µ'), '\\mu')).toBe(true)
  })

  it("f^' is f′", () => {
    expect(canonical("f^'(x)")).toBe(canonical("f'(x)"))
  })

  it('\\overline x is x̄, like Word (the overline goes before)', () => {
    expect(isDone(typeAll('\\overline x '), 'x\\bar')).toBe(true)
    expect(matches(typeAll('y=\\overline x+1'), 'y=x\\bar+1')).toBe(true)
  })

  it('/= is ≠ (Word negates an operator after /)', () => {
    expect(typeAll('a/=b')).toBe(typeAll('a\\ne b'))
  })
})

// Observed in Word for Windows (Microsoft 365, UnicodeMath), 2026-12-01 – the
// test report from Gregers' PC. The case names (A2, B1 …) are the report's.
describe("Word test report: typing, deleting and moving like Word", () => {
  const typed = (t: string): Edit => {
    let e: Edit = { s: '', p: 0 }
    for (const ch of t) e = typeChar(e, ch)
    return e
  }
  const left = (e: Edit, n = 1): Edit => {
    for (let k = 0; k < n; k++) e = { s: e.s, p: moveCaret(e.s, e.p, -1) }
    return e
  }
  // Backspace as the field does it: select an object, else delete a character / the selection
  const bs = (e: Edit): Edit => {
    if (e.a !== undefined && e.a !== e.p) return { ...applyInput({ s: e.s, p: Math.max(e.a, e.p) }, e.s.slice(0, Math.min(e.a, e.p)) + e.s.slice(Math.max(e.a, e.p)), Math.min(e.a, e.p)), a: undefined }
    return backspace(e) ?? applyInput(e, e.s.slice(0, e.p - 1) + e.s.slice(e.p), e.p - 1)
  }
  const sel = (e: Edit) => e.a !== undefined && e.a !== e.p

  it('A1–A4: 1/n stays text; a space builds it and is eaten; a second space stays; an operator is kept', () => {
    expect(live('1/n')).toBe('1L/n')
    expect(typed('1/n ').p).toBe(typed('1/n ').s.length)
    expect(seqLive(typed('1/n ').s)).toBe('F{1}{n}')
    expect(renderLive(typed('1/n  ').s)).toContain('<mspace')
    expect(live('1/n+')).toBe('F{1}{n}+')
  })

  it('A5–A7: scripts, control words, accents need two spaces', () => {
    expect(live('x_i')).toBe('xL_i')
    expect(live('x_i^2 ')).toBe(live('x^2_i '))
    expect(live('\\alpha ')).toBe('α')
    expect(live('x\\bar ')).toBe('xL̅') // a loose bar, not an accent
    expect(live('x\\bar  ')).toBe('C{x}{̅}')
    expect(live('x\\bar=')).toBe('C{x}{̅}=')
  })

  it('A8, A9, A11, A13: accent with a script, roots, brackets Word keeps or drops', () => {
    expect(live('\\beta\\hat_1 ')).toBe('S{C{β}{̂}}{1}{}')
    expect(live('\\sqrt(x)')).toBe('L√(x)') // not built
    expect(live('\\sqrt(x) ')).toBe('R√{x}')
    expect(live('(a+b)/(c+d) ')).toBe('F{a+b}{c+d}')
    expect(live('(a+b) c/d ')).toBe('F{(a+b)c}{d}')
    expect(live('e^(-\\lambda x) ')).toBe('S{e}{}{−λx}')
  })

  it('B1–B5: emptying a box leaves ⬚ with the caret in it; then Backspace selects the object, then deletes it', () => {
    for (const [t, lefts, empty] of [
      ['1/n ', 1, 'F{1}{□}'],
      ['1/n ', 3, 'F{□}{n}'],
      ['x_i ', 1, 'S{x}{□}{}'],
      ['x^2 ', 1, 'S{x}{}{□}'],
      ['\\sqrt(x) ', 1, 'R√{□}'],
    ] as const) {
      let e = bs(left(typed(t), lefts))
      expect(seqLive(e.s), t).toBe(empty)
      expect(e.s[e.p - 1], t).toBe(SO) // the caret is in the box
      e = bs(e)
      expect(sel(e), t).toBe(true) // whole object selected, nothing deleted
      expect(seqLive(e.s), t).toBe(empty)
      e = bs(e)
      expect(e.s, t).toBe('') // deleted, base included
    }
  })

  it('B6: the letter under a bar: ⬚ under the bar, then select, then delete', () => {
    let e = bs(left(typed('x\\bar  ')))
    expect(seqLive(e.s)).toBe('C{□}{̅}')
    e = bs(e)
    expect(sel(e)).toBe(true)
    expect(bs(e).s).toBe('')
  })

  it('B8: (a+b)/(c+d), Backspace in the denominator deletes d, +, c one by one, then selects', () => {
    let e = left(typed('(a+b)/(c+d) '))
    for (let k = 0; k < 3; k++) e = bs(e)
    expect(seqLive(e.s)).toBe('F{a+b}{□}')
    expect(sel(bs(e))).toBe(true)
  })

  it('C1–C4, C6: Backspace right after an object selects it (never unbuilds), the second deletes it', () => {
    for (const t of ['1/n ', 'x_i ', 'x\\bar  ', '\\sqrt(x) ', '(a+b) ']) {
      const e = bs(typed(t))
      expect(sel(e), t).toBe(true)
      expect(bs(e).s, t).toBe('')
    }
    // C1b: with something before it, only the fraction
    const e = bs(typed('a+1/n '))
    expect(seqLive(bs(e).s)).toBe('a+')
  })

  it('C7, C8: Delete before a fraction, Backspace at the start of its denominator: select, not merge', () => {
    const s = typed('1/n ').s
    const d = deleteForward({ s, p: 0 })!
    expect([d.a, d.p]).toEqual([0, s.length])
    const b = bs(left(typed('1/n '), 2)) // start of the denominator
    expect(sel(b)).toBe(true)
    expect(seqLive(b.s)).toBe('F{1}{n}')
  })

  it('D1: ← through a/b: end den, start den, end num, start num, before', () => {
    const s = typed('a/b ').s
    const stops: number[] = []
    for (let p = s.length; p > 0; ) stops.push((p = moveCaret(s, p, -1)))
    expect(stops.map((p) => s.slice(0, p).replace(/[-]/g, (c) => (c === SO ? '[' : c === SC ? ']' : '')))).toEqual(['[a]/[b', '[a]/[', '[a', '[', ''])
  })

  it('D3: ↓/↑ between numerator and denominator keep the place', () => {
    const s = typed('(a+b)/(c+d) ').s
    const p = s.indexOf('b') // between + and b
    const q = moveVertical(s, p, 1)!
    expect(s[q]).toBe('d')
    expect(moveVertical(s, q, -1)).toBe(p)
  })

  it('E1–E6: fractions in fractions, any depth; a/b/c groups left', () => {
    expect(live('(a/b)/(c/d) ')).toBe('F{F{a}{b}}{F{c}{d}}')
    expect(live('1/(1+1/x) ')).toBe('F{1}{1+F{1}{x}}')
    expect(live('a/b/c ')).toBe('F{F{a}{b}}{c}')
    expect(live('(\\Delta Q/Q)/(\\Delta p/p) ')).toBe('F{F{ΔQ}{Q}}{F{Δp}{p}}')
    expect(live('(1/(1+1/x))/(2/(3+1/y)) ')).toBe('F{F{1}{1+F{1}{x}}}{F{2}{3+F{1}{y}}}')
  })

  it('F2, F6, F7: spaces around operators go; a typo fixed; a deleted operator leaves the fraction built', () => {
    expect(typeAll('a + b = c ')).toBe(typeAll('a+b=c '))
    let e = bs(typed('x_j'))
    for (const ch of 'i ') e = typeChar(e, ch)
    expect(e.s).toBe(typed('x_i ').s)
    e = bs(typed('1/n+'))
    e = typeChar(e, ' ')
    expect(seqLive(e.s)).toBe('F{1}{n}')
    expect(renderLive(e.s)).toContain('<mspace') // the space is kept
  })
})

describe('epsilon and varepsilon are different symbols', () => {
  it('needs the one that is shown, both ways', () => {
    expect(matches(typeAll('\\varepsilon  '), '\\varepsilon')).toBe(true)
    expect(matches(typeAll('\\epsilon  '), '\\epsilon')).toBe(true)
    expect(matches(typeAll('\\epsilon  '), '\\varepsilon')).toBe(false)
    expect(matches(typeAll('\\varepsilon  '), '\\epsilon')).toBe(false)
    expect(isDone(typeAll('y=\\epsilon '), 'y=\\varepsilon')).toBe(false)
    expect(isDone(typeAll('y=\\varepsilon '), 'y=\\varepsilon')).toBe(true)
  })

  it('still lets \\phi and \\varphi count as the same', () => {
    expect(matches(typeAll('\\phi  '), '\\varphi')).toBe(true)
  })
})

describe('Word parity: accent without a letter, empty n-ary operand, box focus (Word, 2026-12-01)', () => {
  it('\\bar + two spaces builds a bar over an empty box, like Word', () => {
    // first space: \bar becomes the bar; second space: built, the letter's place is an empty box
    expect(typeAll('\\bar ')).toBe('̅')
    expect(typeAll('\\bar  ')).toBe(SO + SC + '̅' + ''.replace('', typeAll('x\\bar  ').slice(-1)))
    expect(seqLive(typeAll('\\bar  '))).toBe('C{□}{̅}')
    // not a literal space after the bar
    expect(typeAll('\\bar  ')).not.toContain(' ')
  })

  it('a letter typed into that box ends up under the bar', () => {
    let e: Edit = { s: '', p: 0 }
    for (const ch of '\\bar  ') e = typeChar(e, ch)
    // ← steps into the empty box
    e = { s: e.s, p: moveCaret(e.s, e.p, -1) }
    e = typeChar(e, 'x')
    expect(seqLive(e.s)).toBe(seqLive(typeAll('x\\bar  ')))
  })

  it('x\\bar still needs two spaces and still works', () => {
    expect(isDone(typeAll('x\\bar  '), 'x\\bar')).toBe(true)
    expect(isDone(typeAll('x\\bar '), 'x\\bar')).toBe(false)
  })
})

describe('Word parity: typing without brackets (UnicodeMath is flexible)', () => {
  it('\\sqrt x + space builds a root over x', () => {
    expect(isDone(typeAll('\\sqrt x '), '\\sqrt(x)')).toBe(true)
    expect(isDone(typeAll('\\sqrt x+1 '), '\\sqrt(x)+1')).toBe(true)
  })
  it('x_i+1 and ∑ with limits without brackets', () => {
    expect(isDone(typeAll('x_i+1 '), 'x_i+1')).toBe(true)
    expect(matches(typeAll('\\sum _i=1^n x_i '), '\\sum_(i=1)^n x_i')).toBe(false) // i=1 needs brackets: = ends the subscript, like Word
  })
  it('fractions in fractions with and without brackets', () => {
    expect(matches(typeAll('a/b/c '), '(a/b)/c')).toBe(true)
    expect(matches(typeAll('a/(b/c) '), 'a/(b/c)')).toBe(true)
  })
})

describe('Word parity: the empty operand after a n-ary operator', () => {
  it('∑_i=1^n shows ∑, an empty box, then =1^n', () => {
    const html = renderLive(typeAll('\\sum _i=1^n '))
    expect(html).toMatch(/<munder><mo[^>]*>∑<\/mo>.*<\/munder><mi class="ph">⬚<\/mi><mo[^>]*>=<\/mo>/)
  })
  it('no box when the sum has its operand', () => {
    expect(renderLive(typeAll('\\sum _(i=1)^n x_i '))).not.toContain('class="ph"')
  })
})

describe('the empty base of a script has a place of its own', () => {
  it('draws the ⬚ of _ and ^ without a base with its text position, so the caret can sit in it', () => {
    for (const typed of ['_ ', '^ ']) {
      const html = renderLive(typeAll(typed))
      expect(html).toMatch(/<mi class="ph" data-a="0" data-b="0">/) // the base, at the start of the object
      expect(html).toMatch(/<mi class="ph" data-a="2" data-b="2">/) // the sub/superscript box
    }
    // a base that is there keeps working
    expect(renderLive(typeAll('x_ '))).not.toMatch(/data-a="0" data-b="0">⬚/)
  })
})

describe('an accent after a script goes on the base: β_0\\hat = β\\hat_0', () => {
  it('builds to the same thing whichever way round it is typed', () => {
    for (const [a, b] of [['\\beta_0\\hat  ', '\\beta\\hat_0 '], ['x_i\\bar  ', 'x\\bar_i '], ['\\beta^2\\hat  ', '\\beta\\hat^2 ']] as const) {
      expect(live(a)).toBe(live(b))
    }
    expect(canonical('\\beta_0\\hat')).toBe(canonical('\\beta\\hat_0'))
    expect(isDone(typeAll('\\beta_0\\hat  '), '\\beta\\hat_0')).toBe(true)
    expect(isDone(typeAll('\\beta\\hat_0 '), '\\beta\\hat_0')).toBe(true)
  })

  it('an accent inside brackets still sits on the subscript, and f′ keeps its accent over all of it', () => {
    expect(canonical('\\sigma_(x\\bar)')).not.toBe(canonical('\\sigma\\bar_x'))
    expect(canonical("f'\\hat")).toBe(canonical("f'\\hat")) // unchanged path, must not throw
  })
})
