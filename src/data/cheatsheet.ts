// The "how to type" table. Each row: what you type, a short note in English
// and Danish, and `when` – a pattern that finds this notation in a formula of
// the bank. The page shows, for the chosen subject, each notation at the first
// level (basic / mid / maxx) where one of that subject's formulas uses it, so
// you only see what you will actually need. `npm test` checks every row parses
// and is used by at least one formula.

import { sourceOf, type Format } from '../lib/format'
import { FORMULAS, LEVELS, type Level, type Subject } from './formulas'

export interface CheatRow {
  src: string
  en: string
  da: string
  when: RegExp
}

const r = (src: string, when: RegExp, en = '', da = ''): CheatRow => ({ src, en, da, when })

export const CHEATSHEET: CheatRow[] = [
  // scripts and fractions
  r('x_i', /_/, 'subscript', 'sænket skrift'),
  r('x^2', /\^/, 'superscript', 'hævet skrift'),
  r('x_i^2', /_(\w|\([^)]*\))\^/, 'both, in either order', 'begge, i vilkårlig rækkefølge'),
  r('x_ij', /_[A-Za-z]{2}/, 'two letters in one subscript', 'to bogstaver i ét indeks'),
  r('Y_(t-1)', /_\(/, 'brackets group the subscript, then disappear', 'parenteser samler indekset og forsvinder'),
  r('e^(-\\lambda x)', /\^\(/, 'brackets group the exponent', 'parenteser samler eksponenten'),
  r('a/b', /\//, 'fraction', 'brøk'),
  r('(a+b)/(c-d)', /\)\//, 'brackets around top and bottom disappear', 'parenteser om tæller og nævner forsvinder'),
  r('1/n x', /\/\w+ [A-Za-z\\]/, 'a space ends the fraction', 'et mellemrum afslutter brøken'),
  r('1/(1+r)^t', /\/\([^)]*\)\^/, 'brackets stay when a script follows', 'parenteser bliver, når der følger et indeks'),
  r('(n\\atop k)', /\\atop/, 'binomial coefficient', 'binomialkoefficient'),
  r('a/(b/c)', /\/\((?:[^()]|\([^()]*\))*\//, 'fraction inside a fraction', 'brøk i en brøk'),
  r('z_(\\alpha/2)', /_\([^)]*\//, 'fraction inside a subscript', 'brøk i et indeks'),
  r('t_(\\alpha/2,n-1)', /_\([^)]*,/, 'two things in a subscript', 'to ting i et indeks'),

  // greek
  r('\\alpha \\beta \\gamma \\delta', /\\(alpha|beta|gamma|delta)(?![a-z])/, 'greek letters by name', 'græske bogstaver ved navn'),
  r('\\mu \\sigma \\rho \\tau', /\\(mu|sigma|rho|tau)(?![a-z])/),
  r('\\lambda \\pi \\theta \\phi', /\\(lambda|pi|theta|phi)(?![a-z])/),
  r('\\epsilon \\varepsilon', /\\(var)?epsilon/, 'two kinds of epsilon: type the one you see', 'to slags epsilon: skriv den, du ser'),
  r('\\chi^2', /\\chi/, 'chi-square', 'chi-i-anden'),
  r('\\Delta \\Sigma \\Omega', /\\(Delta|Sigma|Omega|Gamma|Lambda|Pi)(?![a-z])/, 'capital first letter, capital letter', 'stort forbogstav, stort bogstav'),
  r('x^\\alpha  y', /\\[A-Za-z]+ {2}/, 'two spaces: Word eats the one after a control word', 'to mellemrum: Word sluger det efter et kontrolord'),

  // operators and relations
  r('a*b', /\*/, 'times – written *', 'gange – skrives *'),
  r('a\\pm b', /\\pm/, 'plus-minus', 'plus-minus'),
  r('a\\le b \\ge c', /\\le|\\ge|<=|>=/, 'also <= and >=', 'også <= og >='),
  r('a\\ne b', /\\ne(?![a-z])/, 'not equal', 'forskellig fra'),
  r('a\\approx b', /\\approx/, 'approximately', 'cirka lig med'),
  r('a\\equiv b', /\\equiv/, 'defined as', 'defineret som'),
  r('X\\sim N(0;1)', /\\sim/, 'distributed as', 'fordelt som'),
  r('A\\Rightarrow B', /\\(Right|Leftright)arrow/, 'implies; \\Leftrightarrow: if and only if', 'medfører; \\Leftrightarrow: hvis og kun hvis'),
  r('A\\cap B=\\emptyset', /\\emptyset/, 'empty set', 'tom mængde'),
  r('A\\cup B, A\\cap B', /\\cup|\\cap/, 'union, intersection', 'foreningsmængde, fællesmængde'),
  r('x_1+\\cdots+x_n', /\\cdots|\\ldots|\\dots/, 'dots', 'prikker'),

  // accents and primes
  r('x\\bar', /\\bar/, 'two spaces after: the bar goes up, then over the x', 'to mellemrum efter: stregen kommer op og så over x'),
  r('\\beta\\hat', /\\hat/, 'estimate – two spaces after, like \\bar', 'estimat – to mellemrum efter, som \\bar'),
  r('\\beta\\hat_1', /\\hat_/, 'accent, then subscript (\\beta_1\\hat gives the same)', 'accent, derefter indeks (\\beta_1\\hat giver det samme)'),
  r('\\sigma_(x\\bar)', /_\([^)]*\\bar/, 'accent inside a subscript', 'accent i et indeks'),
  r('x^*', /\^\*/, 'optimum, steady state', 'optimum, steady state'),
  r("f'(x)", /'/, 'derivative', 'afledt'),

  // functions
  r('\\partial f/\\partial x', /\\partial/, 'partial derivative', 'partielt afledte'),
  r('dy/dx', /(^|[^A-Za-z])d[A-Za-z]*(\([^)]*\))?\/d[A-Za-z]/, 'derivative', 'afledt'),

  // sums, integrals, roots
  r('\\sum_(i=1)^n x_i', /\\sum_\(/, 'sum', 'sum'),
  r('\\sum_x x P(x)', /\\sum_\w /, 'sum with only a subscript', 'sum med kun et indeks'),
  r('\\sum_(i=1)^n \\sum_(j=1)^m x_ij', /\\sum.*\\sum/, 'double sum', 'dobbeltsum'),
  r('\\int_0^1 f(x) dx', /\\int/, 'integral', 'integral'),
  r('\\sqrt(n)', /\\sqrt/, 'square root', 'kvadratrod'),
  r('\\sqrt(x^2+y^2)', /\\sqrt\([^)]*[-+*]/, 'brackets disappear here too', 'også her forsvinder parenteserne'),
  r('C_k^n=n!/(k!(n-k)!)', /!\//, 'factorials in a fraction', 'fakulteter i en brøk'),
]

// The same for LaTeX; here `when` looks in the formula as LaTeX.
export const LATEXSHEET: CheatRow[] = [
  // scripts and fractions
  r('x_i', /_[A-Za-z]/, 'subscript', 'sænket skrift'),
  r('x^2', /\^\w/, 'superscript', 'hævet skrift'),
  r('x_i^2', /_(\w|\{[^{}]*\})\^/, 'both, in either order', 'begge, i vilkårlig rækkefølge'),
  r('x_{ij}', /_\{\w\w/, 'more than one symbol: { } around it (x_ij is x_i j)', 'mere end ét tegn: { } om (x_ij er x_i j)'),
  r('Y_{t-1}', /_\{[^{}]*[-+]/, '{ } hold the subscript together and are not shown', '{ } samler indekset og vises ikke'),
  r('e^{-\\lambda x}', /\^\{/, 'the same for an exponent', 'det samme for en eksponent'),
  r('\\frac{a}{b}', /\\frac/, 'fraction: top, then bottom', 'brøk: tæller, så nævner'),
  r('\\frac{1}{(1+r)^t}', /\\frac\{\w+\}\{\(/, 'brackets you type are shown', 'parenteser, du skriver, vises'),
  r('\\left(\\frac{a}{b}\\right)^2', /\\left/, 'brackets as tall as what is in them', 'parenteser lige så høje som indholdet'),
  r('\\binom{n}{k}', /\\binom/, 'binomial coefficient', 'binomialkoefficient'),
  r('\\frac{a}{\\frac{b}{c}}', /\\frac\{\\frac|\\frac\{[^{}]*\}\{\\frac/, 'fraction inside a fraction', 'brøk i en brøk'),
  r('z_{\\alpha/2}', /_\{[^}]*\//, 'a slash in a subscript stays a slash', 'en skråstreg i et indeks forbliver en skråstreg'),
  r('t_{n-1,\\alpha/2}', /_\{[^}]*,/, 'two things in a subscript', 'to ting i et indeks'),

  // greek
  r('\\alpha \\beta \\gamma \\delta', /\\(alpha|beta|gamma|delta)(?![a-z])/, 'greek letters by name', 'græske bogstaver ved navn'),
  r('\\mu \\sigma \\rho \\tau', /\\(mu|sigma|rho|tau)(?![a-z])/),
  r('\\lambda \\pi \\theta \\phi', /\\(lambda|pi|theta|phi)(?![a-z])/),
  r('\\epsilon \\varepsilon', /\\(var)?epsilon/, 'two kinds of epsilon: type the one you see', 'to slags epsilon: skriv den, du ser'),
  r('\\chi^2', /\\chi/, 'chi-square', 'chi-i-anden'),
  r('\\Delta \\Sigma \\Omega', /\\(Delta|Sigma|Omega|Gamma|Lambda|Pi)(?![a-z])/, 'capital first letter, capital letter', 'stort forbogstav, stort bogstav'),
  r('\\beta x', /\\[a-z]+ [A-Za-z]/, 'a space ends the command (\\betax does not exist)', 'et mellemrum afslutter kommandoen (\\betax findes ikke)'),

  // operators and relations
  r('a \\cdot b', /\\cdot(?!s)/, 'times', 'gange'),
  r('a \\pm b', /\\pm/, 'plus-minus', 'plus-minus'),
  r('a \\leq b \\geq c', /\\leq|\\geq/, 'also \\le and \\ge', 'også \\le og \\ge'),
  r('a \\neq b', /\\neq/, 'not equal', 'forskellig fra'),
  r('a \\approx b', /\\approx/, 'approximately', 'cirka lig med'),
  r('a \\equiv b', /\\equiv/, 'defined as', 'defineret som'),
  r('X \\sim N(0;1)', /\\sim/, 'distributed as', 'fordelt som'),
  r('A \\Rightarrow B', /\\(Right|Leftright)arrow/, 'implies; \\Leftrightarrow: if and only if', 'medfører; \\Leftrightarrow: hvis og kun hvis'),
  r('A \\cap B=\\emptyset', /\\emptyset/, 'empty set', 'tom mængde'),
  r('A \\cup B, A \\cap B', /\\cup|\\cap/, 'union, intersection', 'foreningsmængde, fællesmængde'),
  r('x_1+\\cdots+x_n', /\\cdots/, 'dots', 'prikker'),
  r('100\\%', /\\%/, 'a bare % starts a comment', 'et % alene starter en kommentar'),
  r('\\$100', /\\\$/, 'dollar sign', 'dollartegn'),

  // accents and primes
  r('\\bar{x}', /\\bar/, 'the bar comes before the letter', 'stregen kommer før bogstavet'),
  r('\\hat{\\beta}', /\\hat/, 'estimate', 'estimat'),
  r('\\hat{\\beta}_1', /\\hat\{[^{}]*\}_/, 'the subscript goes outside the { }', 'indekset står uden for { }'),
  r('\\sigma_{\\bar{x}}', /_\{\\(bar|hat)/, 'accent inside a subscript', 'accent i et indeks'),
  r('x^*', /\^\*/, 'optimum, steady state', 'optimum, steady state'),
  r("Y'_t", /'/, 'prime', 'mærke'),

  // functions
  r('\\ln x', /\\ln/, 'upright, unlike ln', 'opretstående, modsat ln'),
  r('\\min(x,y)', /\\min/, 'the same', 'det samme'),
  r('\\frac{\\partial f}{\\partial x}', /\\partial/, 'partial derivative', 'partielt afledte'),
  r('\\frac{dy}{dx}', /\\frac\{d[A-Za-z\\]/, 'derivative', 'afledt'),

  // sums, integrals, roots
  r('\\sum_{i=1}^n x_i', /\\sum_\{/, 'sum', 'sum'),
  r('\\sum_x xP(x)', /\\sum_\w /, 'sum with only a subscript', 'sum med kun et indeks'),
  r('\\sum_{i=1}^n \\sum_{j=1}^m x_{ij}', /\\sum.*\\sum/, 'double sum', 'dobbeltsum'),
  r('\\int_0^1 f(x)dx', /\\int/, 'integral', 'integral'),
  r('\\sqrt{n}', /\\sqrt/, 'square root', 'kvadratrod'),
]

/** For one subject: the rows new at each level (where a formula first needs them). */
export function cheatFor(subject: Subject, format: Format = 'word'): Record<Level, CheatRow[]> {
  const out = { 1: [], 2: [], 3: [] } as Record<Level, CheatRow[]>
  const pool = FORMULAS.filter((f) => f.subject === subject)
  for (const row of format === 'latex' ? LATEXSHEET : CHEATSHEET) {
    const level = LEVELS.find((l) => pool.some((f) => f.level === l && row.when.test(sourceOf(f, format))))
    if (level) out[level].push(row)
  }
  return out
}
