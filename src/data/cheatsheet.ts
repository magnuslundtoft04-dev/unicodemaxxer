// The "how to type" table. Each row: what you type, a note in English, a note
// in Danish. The rendered column is drawn from the left column, so it always
// shows what our parser makes of it. `npm test` checks every row parses.

export interface CheatRow {
  src: string
  en: string
  da: string
}

export interface CheatSection {
  en: string
  da: string
  rows: CheatRow[]
}

const r = (src: string, en = '', da = ''): CheatRow => ({ src, en, da })

export const CHEATSHEET: CheatSection[] = [
  {
    en: 'scripts and fractions',
    da: 'indeks og brøker',
    rows: [
      r('x_i', 'subscript', 'sænket skrift'),
      r('x^2', 'superscript', 'hævet skrift'),
      r('x_i^2', 'both, in either order', 'begge, i vilkårlig rækkefølge'),
      r('x_(i+1)', 'brackets group the script, then disappear', 'parenteser samler indekset og forsvinder'),
      r('Y_(t-1)', 'a lag', 'en tidsforskydning'),
      r('x_ij', 'two letters in one subscript', 'to bogstaver i ét indeks'),
      r('e^(-\\lambda x)', 'longer exponent', 'længere eksponent'),
      r('a/b', 'fraction', 'brøk'),
      r('(a+b)/(c-d)', 'brackets around top and bottom disappear too', 'parenteser om tæller og nævner forsvinder også'),
      r('1/n x', 'a space ends the fraction', 'et mellemrum afslutter brøken'),
      r('1/(1+r)^t', 'brackets stay when a script follows', 'parenteser bliver, når der følger et indeks'),
      r('(a/b)/c', 'fraction inside a fraction', 'brøk i en brøk'),
      r('z_(\\alpha/2)', 'fraction inside a subscript', 'brøk i et indeks'),
    ],
  },
  {
    en: 'greek letters',
    da: 'græske bogstaver',
    rows: [
      r('\\alpha \\beta \\gamma \\delta', 'any greek letter by name', 'ethvert græsk bogstav ved navn'),
      r('\\mu \\sigma \\rho \\tau', '', ''),
      r('\\lambda \\pi \\theta \\phi', '', ''),
      r('\\epsilon \\varepsilon', 'two kinds of epsilon', 'to slags epsilon'),
      r('\\chi^2', 'chi-square', 'chi-i-anden'),
      r('\\Delta \\Sigma \\Pi \\Omega', 'capital first letter = capital letter', 'stort forbogstav = stort bogstav'),
      r('x^\\alpha  y', 'two spaces: Word eats the one after a control word', 'to mellemrum: Word sluger det efter et kontrolord'),
    ],
  },
  {
    en: 'operators and relations',
    da: 'operatorer og relationer',
    rows: [
      r('a*b', 'times – we use *', 'gange – vi bruger *'),
      r('a\\cdot b', 'centred dot, also accepted as *', 'midterprik, accepteres også som *'),
      r('a\\times b', 'cross, also accepted as *', 'kryds, accepteres også som *'),
      r('a\\div b', '', ''),
      r('a\\pm b', 'plus-minus (also +-)', 'plus-minus (også +-)'),
      r('a\\le b \\ge c', 'also <= and >=', 'også <= og >='),
      r('a\\ne b', 'not equal', 'forskellig fra'),
      r('a\\approx b', 'approximately', 'cirka lig med'),
      r('a\\propto b', 'proportional to', 'proportional med'),
      r('X\\sim N(\\mu,\\sigma^2)', 'distributed as', 'fordelt som'),
      r('n\\to\\infty', 'tends to, infinity', 'går mod, uendelig'),
      r('A\\Rightarrow B', 'implies', 'medfører'),
      r('x\\in A', 'element of', 'element i'),
      r('A\\cup B, A\\cap B', 'union, intersection', 'foreningsmængde, fællesmængde'),
      r('P(A|B)', 'given', 'givet'),
      r('|X-\\mu|', 'absolute value', 'numerisk værdi'),
      r('n!', 'factorial', 'fakultet'),
      r('x_1+\\cdots+x_n', 'dots', 'prikker'),
      r('100%', '', ''),
    ],
  },
  {
    en: 'accents and primes – they go after the letter',
    da: 'accenter og mærker – de kommer efter bogstavet',
    rows: [
      r('x\\bar', 'mean', 'gennemsnit'),
      r('A\\bar', 'complement', 'komplement'),
      r('\\beta\\hat', 'estimate', 'estimat'),
      r('\\beta\\hat_1', 'accent, then subscript', 'accent, derefter indeks'),
      r('\\sigma_(x\\bar)', 'accent inside a subscript', 'accent i et indeks'),
      r('y\\tilde', 'tilde', 'tilde'),
      r('k\\dot', 'change over time', 'ændring over tid'),
      r('x^*', 'optimum, steady state', 'optimum, steady state'),
      r("f'(x)", 'derivative', 'afledt'),
      r("f''(x)", 'second derivative', 'anden afledte'),
    ],
  },
  {
    en: 'functions',
    da: 'funktioner',
    rows: [
      r('ln x', 'Word sets ln, log, exp, max, min upright', 'Word skriver ln, log, exp, max, min opret'),
      r('ln(1+r)', '', ''),
      r('log_10 x', 'log with a base', 'log med grundtal'),
      r('e^x=exp(x)', '', ''),
      r('max_x f(x)', 'with a subscript', 'med indeks'),
      r('lim_(n\\to\\infty) x_n', 'limit', 'grænseværdi'),
      r('\\partial f/\\partial x', 'partial derivative', 'partielt afledte'),
      r('dy/dx', 'derivative', 'afledt'),
    ],
  },
  {
    en: 'sums, integrals, roots',
    da: 'summer, integraler, rødder',
    rows: [
      r('\\sum_(i=1)^n x_i', 'sum', 'sum'),
      r('\\sum_x x P(x)', 'sum with only a subscript', 'sum med kun et indeks'),
      r('\\sum_(i=1)^n \\sum_(j=1)^m x_ij', 'double sum', 'dobbeltsum'),
      r('\\sum_(t=0)^\\infty  \\beta^t u_t', 'to infinity – two spaces after \\infty', 'til uendelig – to mellemrum efter \\infty'),
      r('\\prod_(i=1)^n f(x_i)', 'product', 'produkt'),
      r('\\int_0^1 f(x) dx', 'integral', 'integral'),
      r('\\int_0^\\infty  e^(-rt) dt', 'two spaces after \\infty here too', 'også her to mellemrum efter \\infty'),
      r('\\sqrt(n)', 'square root', 'kvadratrod'),
      r('\\sqrt(x^2+y^2)', 'brackets disappear here too', 'også her forsvinder parenteserne'),
      r('\\cbrt(x)', 'cube root', 'kubikrod'),
    ],
  },
  {
    en: 'statistics, often seen',
    da: 'statistik, ofte set',
    rows: [
      r('H_0: \\mu=\\mu_0', 'hypotheses', 'hypoteser'),
      r('(n\\atop k)', 'binomial coefficient', 'binomialkoefficient'),
      r('C_k^n=n!/(k!(n-k)!)', 'combinations', 'kombinationer'),
      r('x\\bar\\pm z_(\\alpha/2) \\sigma/\\sqrt(n)', 'confidence interval', 'konfidensinterval'),
      r('t_(\\alpha/2,n-1)', 'two things in a subscript', 'to ting i et indeks'),
      r('s^2=1/(n-1) \\sum_(i=1)^n (x_i-x\\bar)^2', 'sample variance', 'stikprøvevarians'),
      r('y\\hat=b_0+b_1 x', 'fitted line', 'estimeret linje'),
      r('R^2=SSR/SST', '', ''),
    ],
  },
]
