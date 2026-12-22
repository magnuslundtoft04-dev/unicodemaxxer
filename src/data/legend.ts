// What the letters stand for, per subject – shown on a formula's own page. Only
// letters that mean the same all through the subject's formulas are here: a
// letter that is one thing in one formula and another in the next (b, F, P …)
// is left out rather than explained wrong.

import type { Formula, Subject } from './formulas'

interface Meaning { when: RegExp; show: string; da: string; en: string }
const m = (when: RegExp, show: string, da: string, en: string): Meaning => ({ when, show, da, en })

const LEGEND: Record<Subject, Meaning[]> = {
  stats: [
    m(/x\\bar/, 'x\\bar', 'gennemsnittet af x', 'the mean of x'),
    m(/y\\bar/, 'y\\bar', 'gennemsnittet af y', 'the mean of y'),
    m(/p\\hat/, 'p\\hat', 'andelen i stikprøven', 'the sample proportion'),
    m(/y\\hat/, 'y\\hat', 'den forudsagte værdi af y', 'the predicted value of y'),
    m(/Y\\hat/, 'Y\\hat', 'prognosen', 'the forecast'),
    m(/\\beta\\hat/, '\\beta\\hat', 'den estimerede koefficient', 'the estimated coefficient'),
    m(/\\varepsilon/, '\\varepsilon', 'fejlleddet', 'the error term'),
    m(/\\chi/, '\\chi^2', 'chi-i-anden', 'chi-square'),
    m(/H_0/, 'H_0', 'nulhypotesen', 'the null hypothesis'),
    m(/H_1/, 'H_1', 'alternativhypotesen', 'the alternative hypothesis'),
    m(/SST/, 'SST', 'den totale kvadratsum', 'the total sum of squares'),
    m(/SSR/, 'SSR', 'kvadratsummen, som regressionen forklarer', 'the sum of squares explained by the regression'),
    m(/SSE/, 'SSE', 'residualernes kvadratsum', 'the sum of squared errors'),
    m(/R\^2|R\\bar\^2/, 'R^2', 'forklaringsgraden', 'the coefficient of determination'),
    m(/Var/, 'Var', 'variansen', 'the variance'),
    m(/Cov/, 'Cov', 'kovariansen', 'the covariance'),
    m(/\bSE\b/, 'SE', 'standardfejlen', 'the standard error'),
    m(/\bME\b/, 'ME', 'fejlmarginen', 'the margin of error'),
  ],
  micro: [
    m(/\bMC\b/, 'MC', 'marginalomkostningen', 'marginal cost'),
    m(/\bMR(_|\b)/, 'MR', 'marginalomsætningen', 'marginal revenue'),
    m(/\bMP_/, 'MP', 'marginalproduktet', 'the marginal product'),
    m(/\bAP_/, 'AP', 'gennemsnitsproduktet', 'the average product'),
    m(/\bMRS\b/, 'MRS', 'den marginale substitutionsrate', 'the marginal rate of substitution'),
    m(/\bMRT\b/, 'MRT', 'den marginale transformationsrate', 'the marginal rate of transformation'),
    m(/\bMRTS\b/, 'MRTS', 'den marginale tekniske substitutionsrate', 'the marginal rate of technical substitution'),
    m(/\bMU_/, 'MU', 'marginalnytten', 'marginal utility'),
    m(/\bAC\b/, 'AC', 'gennemsnitsomkostningen', 'average cost'),
    m(/\bAVC\b/, 'AVC', 'de gennemsnitlige variable omkostninger', 'average variable cost'),
    m(/\bAFC\b/, 'AFC', 'de gennemsnitlige faste omkostninger', 'average fixed cost'),
    m(/\bEU\b/, 'EU', 'den forventede nytte', 'expected utility'),
    m(/\bEV\b/, 'EV', 'den forventede værdi', 'the expected value'),
    m(/\bPV\b/, 'PV', 'nutidsværdien', 'the present value'),
    m(/\bNPV\b/, 'NPV', 'nettonutidsværdien', 'the net present value'),
    m(/\bCS\b/, 'CS', 'forbrugeroverskuddet', 'consumer surplus'),
    m(/\bDWL\b/, 'DWL', 'dødvægtstabet', 'the deadweight loss'),
  ],
  macro: [
    m(/\\pi/, '\\pi', 'inflationen', 'inflation'),
    m(/u_n/, 'u_n', 'den naturlige arbejdsløshed', 'the natural rate of unemployment'),
    m(/\bY_n/, 'Y_n', 'det naturlige produktionsniveau', 'the natural level of output'),
    m(/Y_D/, 'Y_D', 'den disponible indkomst', 'disposable income'),
    m(/r_n/, 'r_n', 'den naturlige realrente', 'the natural real interest rate'),
    m(/\bNX\b/, 'NX', 'nettoeksporten', 'net exports'),
    m(/\bIM\b/, 'IM', 'importen', 'imports'),
    m(/\\delta/, '\\delta', 'afskrivningsraten', 'the depreciation rate'),
    m(/G\\bar/, 'G\\bar', 'det offentlige forbrug (givet)', 'government spending (given)'),
    m(/c_1/, 'c_1', 'den marginale forbrugstilbøjelighed', 'the propensity to consume'),
    m(/\bg_A/, 'g_A', 'den teknologiske vækst', 'the rate of technological progress'),
    m(/\bg_N/, 'g_N', 'befolkningsvæksten', 'population growth'),
  ],
}

/** The letters in this formula we can explain, as Word source and in words. */
export function legendOf(f: Formula): Meaning[] {
  return LEGEND[f.subject].filter((x) => x.when.test(f.src))
}
