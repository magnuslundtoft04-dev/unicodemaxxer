// The symbols people look up ("x bar in Word", "chi-i-anden tegn"): one static
// page each, in both languages (src/seo/pages.ts). `src` is what you type in a
// Word equation; the LaTeX, the number of spaces and the formulas that use it
// are worked out from it. `when` finds it in the bank.

export interface SymbolRow {
  src: string
  da: string
  en: string
  /** what else people call it */
  daAlso?: string
  enAlso?: string
  /** the character itself, when it is one (to copy into plain text) */
  ch?: string
  when: RegExp
}

const greek = (name: string, ch: string, da: string, en = name, extra: Partial<SymbolRow> = {}): SymbolRow => ({
  src: '\\' + name, ch, da, en, when: new RegExp(`\\\\${name}(?![A-Za-z])`), ...extra,
})

export const SYMBOLS: SymbolRow[] = [
  // accents: the ones Word makes hard
  { src: 'x\\bar', da: 'x-streg', en: 'x-bar', daAlso: 'x med streg over, gennemsnit', enAlso: 'x with a line over it, sample mean', when: /x\\bar/ },
  { src: 'y\\bar', da: 'y-streg', en: 'y-bar', daAlso: 'y med streg over', enAlso: 'y with a line over it', when: /[yY]\\bar/ },
  { src: 'p\\hat', da: 'p-hat', en: 'p-hat', daAlso: 'p med hat over, andel i stikprøven', enAlso: 'p with a hat, sample proportion', when: /p\\hat/ },
  { src: 'y\\hat', da: 'y-hat', en: 'y-hat', daAlso: 'y med hat over, forudsagt værdi', enAlso: 'y with a hat, predicted value', when: /[yY]\\hat/ },
  { src: '\\beta\\hat', da: 'beta-hat', en: 'beta-hat', daAlso: 'beta med hat over, estimeret koefficient', enAlso: 'beta with a hat, estimated coefficient', when: /\\beta\\hat/ },
  { src: '\\mu\\hat', da: 'my-hat', en: 'mu-hat', daAlso: 'my med hat over', enAlso: 'mu with a hat', when: /\\mu\\hat/ },

  // structures
  { src: 'a/b', da: 'brøk', en: 'fraction', daAlso: 'brøkstreg', enAlso: 'fraction bar', when: /\// },
  { src: 'x_i', da: 'sænket skrift', en: 'subscript', daAlso: 'indeks, fodtegn', enAlso: 'index', when: /_/ },
  { src: 'x^2', da: 'hævet skrift', en: 'superscript', daAlso: 'potens, eksponent, i anden', enAlso: 'power, exponent, squared', when: /\^/ },
  { src: 'x_i^2', da: 'sænket og hævet skrift', en: 'subscript and superscript', daAlso: 'indeks og potens på samme bogstav', enAlso: 'both on the same letter', when: /_(\w|\([^)]*\))\^/ },
  { src: '\\sqrt(x)', da: 'kvadratrod', en: 'square root', daAlso: 'rodtegn', enAlso: 'root sign, radical', ch: '√', when: /\\sqrt/ },
  { src: '\\sum_(i=1)^n x_i', da: 'sumtegn', en: 'summation sign', daAlso: 'sum fra i=1 til n, sigma', enAlso: 'sum from i=1 to n, sigma notation', ch: '∑', when: /\\sum/ },
  { src: '\\int_a^b f(x)dx', da: 'integral', en: 'integral', daAlso: 'integraltegn med grænser', enAlso: 'integral sign with limits', ch: '∫', when: /\\int/ },
  { src: '(n\\atop k)', da: 'binomialkoefficient', en: 'binomial coefficient', daAlso: 'n over k', enAlso: 'n choose k', when: /\\atop/ },
  { src: '(a/b)^2', da: 'parentes om en brøk', en: 'brackets around a fraction', daAlso: 'store parenteser', enAlso: 'big parentheses', when: /\([^()]*\/[^()]*\)\^/ },
  { src: '|x|', da: 'numerisk værdi', en: 'absolute value', daAlso: 'absolut værdi, lodrette streger', enAlso: 'vertical bars, modulus', when: /\|[^|]+\|/ },
  { src: "f'(x)", da: 'afledt funktion', en: 'derivative', daAlso: 'f mærke, differentialkvotient', enAlso: 'f prime', when: /'/ },
  { src: '\\partial f/\\partial x', da: 'partielt afledt', en: 'partial derivative', daAlso: 'partiel differentiation, blødt d', enAlso: 'curly d', ch: '∂', when: /\\partial/ },
  { src: 'ln x', da: 'naturlig logaritme', en: 'natural logarithm', daAlso: 'ln', enAlso: 'ln', when: /ln/ },

  // relations and operators
  { src: 'a\\pm b', da: 'plus-minus', en: 'plus-minus', daAlso: 'plus/minus-tegn', enAlso: 'plus or minus sign', ch: '±', when: /\\pm/ },
  { src: 'a\\le b', da: 'mindre end eller lig med', en: 'less than or equal to', ch: '≤', when: /\\le(?![a-z])/ },
  { src: 'a\\ge b', da: 'større end eller lig med', en: 'greater than or equal to', ch: '≥', when: /\\ge(?![a-z])/ },
  { src: 'a\\ne b', da: 'forskellig fra', en: 'not equal to', daAlso: 'ikke lig med', enAlso: 'crossed-out equals sign', ch: '≠', when: /\\ne(?![a-z])/ },
  { src: 'a\\approx b', da: 'cirka lig med', en: 'approximately equal to', daAlso: 'omtrent lig med', enAlso: 'almost equal, wavy equals sign', ch: '≈', when: /\\approx/ },
  { src: 'a\\equiv b', da: 'defineret som', en: 'identical to', daAlso: 'identisk med, tre streger', enAlso: 'defined as, three-line equals sign', ch: '≡', when: /\\equiv/ },
  { src: 'X\\sim N(0;1)', da: 'fordelt som', en: 'distributed as', daAlso: 'tilde, følger en fordeling', enAlso: 'tilde, follows a distribution', ch: '∼', when: /\\sim/ },
  { src: 'A\\cup B', da: 'foreningsmængde', en: 'union', daAlso: 'A eller B', enAlso: 'A or B', ch: '∪', when: /\\cup/ },
  { src: 'A\\cap B', da: 'fællesmængde', en: 'intersection', daAlso: 'A og B, snitmængde', enAlso: 'A and B', ch: '∩', when: /\\cap/ },
  { src: '\\emptyset', da: 'tom mængde', en: 'empty set', daAlso: 'nul med streg igennem', enAlso: 'zero with a slash', ch: '∅', when: /\\emptyset/ },
  { src: 'A\\Rightarrow B', da: 'medfører', en: 'implies', daAlso: 'dobbeltpil til højre', enAlso: 'double right arrow', ch: '⇒', when: /\\Rightarrow/ },
  { src: 'A\\Leftrightarrow B', da: 'hvis og kun hvis', en: 'if and only if', daAlso: 'biimplikation, dobbeltpil', enAlso: 'double arrow both ways, iff', ch: '⇔', when: /\\Leftrightarrow/ },
  { src: 'x_1+\\cdots+x_n', da: 'prikker', en: 'dots', daAlso: 'tre prikker midt på linjen', enAlso: 'centred ellipsis', ch: '⋯', when: /\\cdots/ },

  // greek
  greek('alpha', 'α', 'alfa'),
  greek('beta', 'β', 'beta'),
  greek('gamma', 'γ', 'gamma'),
  greek('delta', 'δ', 'lille delta', 'lowercase delta'),
  greek('Delta', 'Δ', 'store delta', 'capital delta', { daAlso: 'ændring, trekant', enAlso: 'change, triangle' }),
  greek('varepsilon', 'ε', 'epsilon', 'epsilon', { daAlso: 'fejlled, elasticitet', enAlso: 'error term, elasticity' }),
  greek('eta', 'η', 'eta'),
  greek('theta', 'θ', 'theta'),
  greek('lambda', 'λ', 'lambda'),
  greek('mu', 'μ', 'my', 'mu', { daAlso: 'middelværdi, mu', enAlso: 'population mean' }),
  greek('nu', 'ν', 'ny', 'nu', { daAlso: 'frihedsgrader, nu', enAlso: 'degrees of freedom' }),
  greek('xi', 'ξ', 'ksi', 'xi', { daAlso: 'xi, indkomstelasticitet', enAlso: 'income elasticity' }),
  greek('pi', 'π', 'pi', 'pi', { daAlso: 'profit, inflation', enAlso: 'profit, inflation' }),
  greek('rho', 'ρ', 'rho', 'rho', { daAlso: 'korrelation', enAlso: 'correlation' }),
  greek('sigma', 'σ', 'sigma', 'sigma', { daAlso: 'standardafvigelse', enAlso: 'standard deviation' }),
  { src: '\\sigma^2', da: 'sigma i anden', en: 'sigma squared', daAlso: 'varians', enAlso: 'variance', ch: 'σ²', when: /\\sigma(_\w+|_\([^)]*\))?\^2/ },
  greek('tau', 'τ', 'tau'),
  greek('phi', 'ϕ', 'phi', 'phi', { daAlso: 'fi', enAlso: 'autoregressive coefficient' }),
  { src: '\\chi^2', da: 'chi-i-anden', en: 'chi-square', daAlso: 'khi i anden, chi²-test', enAlso: 'chi-squared test', ch: 'χ²', when: /\\chi/ },
  greek('omega', 'ω', 'omega'),
]
