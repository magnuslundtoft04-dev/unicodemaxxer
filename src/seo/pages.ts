// Static pages for search engines, in Danish (at the root) and English (/en/):
//
//   /formler/<navn>/     /en/formulas/<name>/    one per formula
//   /statistik/ …        /en/statistics/ …       one per subject
//   /tegn/<navn>/        /en/symbols/<name>/     one per symbol (x-bar, sigma …)
//
// Each shows the formula as Word builds it and exactly what you type for it in
// Word and in LaTeX – what a student searching "hvordan skriver man
// stikprøvevarians i Word" is looking for – with buttons to copy it.
//
// Six more addresses are the app itself (src/lib/site.ts): the front page, the
// two how-to-type tables and the converter, in both languages. They get plain
// HTML inside #root, which the app replaces when it loads.
//
// All written after `vite build` by scripts/seo-pages.mjs, from the built
// index.html (same head, same CSS, same header and footer as the site – no
// React on the static ones). The sitemap is written here too.

import { CHEATSHEET, LATEXSHEET, type CheatRow } from '../data/cheatsheet'
import { FORMULAS, LEVELS, SUBJECTS, type Formula, type Subject } from '../data/formulas'
import { legendOf } from '../data/legend'
import { SYMBOLS, type SymbolRow } from '../data/symbols'
import { LANGS, STRINGS, type Lang } from '../lib/i18n'
import { APP_PATHS, formulaPaths, lastPart, pageName, SITE, slug, SUBJECT_PATHS, SYMBOL_PATHS, type AppPage } from '../lib/site'
import { isDone, latexOf, renderLatex, renderWord } from '../umath/compare'
import { fromWord } from '../umath/convert'
import { typeAll } from '../umath/word'
import { TEXT } from './text'

export interface Page {
  path: string // 'statistik/' …
  lang: Lang
  alt: string // the same page in the other language
  title: string
  description: string
  body: string // what goes in <main>
  crumbs: [string, string][] // [name, path] for the breadcrumb data
  subject?: Subject // which bank file the page comes from (for the sitemap's lastmod)
  image?: string // its own link-preview picture (made by scripts/formula-images.mjs)
  app?: AppPage // the app runs on this address
}

const other = (l: Lang): Lang => (l === 'da' ? 'en' : 'da')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** The way back to the site's root from a page. */
const upFrom = (path: string) => '../'.repeat(path.split('/').filter(Boolean).length)
/** href="./" and not href="" for the root itself. */
const href = (up: string, path: string) => esc(up + path || './')
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

const word = (src: string) => `<span class="math">${renderWord(src)}</span>`
const copy = (text: string, l: Lang) => `<button type="button" class="copy" data-copy="${esc(text)}" data-done="${esc(TEXT[l].copied)}">${esc(TEXT[l].copy)}</button>`

// the copy buttons, and nothing else: these pages have no app
const COPY_SCRIPT = `<script>document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.copy');if(!b)return;var t=b.textContent;navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent=b.dataset.done;setTimeout(function(){b.textContent=t},1500)})})</script>`

/** What to type, in both formats, each with a copy button – and the equation itself for Word. */
function sources(src: string, l: Lang, extra = ''): string {
  const t = TEXT[l]
  const made = fromWord(src)
  const row = (name: string, code: string, text: string, note = '') =>
    `<tr><th>${esc(name)}</th><td>${code ? `<code>${esc(code)}</code>` : ''}${note ? ` <span class="hint">${esc(note)}</span>` : ''}</td><td>${copy(text, l)}</td></tr>`
  return `<table class="sources"><tbody>${row(t.inWord, src, src, extra)}${row(t.inLatex, latexOf(src), latexOf(src))}${row(t.asEquation, '', made.mathml, t.asEquationNote)}</tbody></table>`
}

function sheet(rows: CheatRow[], l: Lang, tex: boolean): string {
  if (!rows.length) return ''
  return `<section class="help-level"><table class="cheat${tex ? ' tex' : ''}"><tbody>${rows
    .map((r) => `<tr><td class="mono src">${esc(r.src)}</td><td class="res"><span class="math">${tex ? renderLatex(r.src) : renderWord(r.src)}</span></td><td class="hint">${esc(r[l])}</td></tr>`)
    .join('')}</tbody></table></section>`
}

const nameOf = (f: Formula, l: Lang) => (l === 'da' ? f.da : f.name)

/** The symbols of the symbol pages that a formula uses. */
const symbolsIn = (src: string) => SYMBOLS.filter((s) => s.when.test(src))

export function symbolPaths(l: Lang): Map<SymbolRow, string> {
  return new Map(SYMBOLS.map((s) => [s, `${SYMBOL_PATHS[l]}${slug(s[l])}/`]))
}

// ---- one formula ---------------------------------------------------------------

function formulaPage(f: Formula, l: Lang, paths: Record<Lang, Map<Formula, string>>): Page {
  const t = TEXT[l]
  const s = STRINGS[l]
  const path = paths[l].get(f)!
  const up = upFrom(path)
  const subj = s.subjectLong[f.subject]
  const name = pageName(f, l)
  const tex = latexOf(f.src)
  const legend = legendOf(f)
  const pool = FORMULAS.filter((g) => g.subject === f.subject && g !== f)
  // the neighbours in the bank: they are about the same thing (it is sorted by topic, as the books are)
  const at = FORMULAS.indexOf(f)
  const others = pool.sort((a, b) => Math.abs(FORMULAS.indexOf(a) - at) - Math.abs(FORMULAS.indexOf(b) - at)).slice(0, 8)
  const practice = `${href(up, APP_PATHS[l].home)}#practice/${lastPart(path)}`
  const image = `billeder/${lastPart(paths.da.get(f)!)}.png`
  const body = `
      <div class="page help">
        <p class="hint"><a href="${href(up, SUBJECT_PATHS[l][f.subject])}">${esc(subj)}</a> · ${esc(s.levels[f.level])}</p>
        <h1>${esc(name)}</h1>
        <div class="target">${word(f.src)}</div>
        ${sources(f.src, l)}
        ${legend.length ? `<p class="legend">${esc(t.where)} ${legend.map((x) => `${word(x.show)} ${esc(l === 'da' ? 'er' : 'is')} ${esc(x[l])}`).join(', ')}</p>` : ''}
        <p>${esc(t.practise)}: <a href="${practice}">word</a> ${esc(t.or)} <a href="${practice}/latex">latex</a> · <a href="${href(up, image)}">${esc(t.image)}</a></p>
        <h2>${esc(t.howWord)}</h2>
        <p class="hint">${esc(s.helpLead.word)}</p>
        ${sheet(CHEATSHEET.filter((r) => r.when.test(f.src)), l, false)}
        <h2>${esc(t.howLatex)}</h2>
        <p class="hint">${esc(s.helpLead.latex)}</p>
        ${sheet(LATEXSHEET.filter((r) => r.when.test(tex)), l, true)}
        <h2>${esc(t.symbols)}</h2>
        <p>${symbolsIn(f.src).map((x) => `<a href="${href(up, symbolPaths(l).get(x)!)}">${esc(x[l])}</a>`).join(' · ')}</p>
        <h2>${esc(t.more(subj))}</h2>
        <p>${others.map((g) => `<a href="${href(up, paths[l].get(g)!)}">${esc(nameOf(g, l))}</a>`).join(' · ')}</p>
      </div>`
  return {
    path, lang: l, alt: paths[other(l)].get(f)!, body, image,
    title: `${t.t.formula(cap(name))} | ${t.brand}`,
    description: t.d.formula(name, subj, f.src, tex),
    crumbs: [[t.brand, APP_PATHS[l].home], [subj, SUBJECT_PATHS[l][f.subject]], [name, path]],
    subject: f.subject,
  }
}

// ---- one subject ---------------------------------------------------------------

function subjectPage(sub: Subject, l: Lang, paths: Record<Lang, Map<Formula, string>>): Page {
  const t = TEXT[l]
  const s = STRINGS[l]
  const path = SUBJECT_PATHS[l][sub]
  const up = upFrom(path)
  const subj = s.subjectLong[sub]
  const levels = LEVELS.map(
    (lv) => `
        <section class="help-level">
          <h2 class="lv${lv}">${esc(s.levels[lv])}</h2>
          ${FORMULAS.filter((f) => f.subject === sub && f.level === lv)
            // one formula a block: name, the formula as Word builds it, what you type
            .map(
              (f) => `<div class="formula-row">
            <a href="${href(up, paths[l].get(f)!)}">${esc(nameOf(f, l))}</a>
            <div class="res">${word(f.src)}</div>
            <code>${esc(f.src)}</code>
            <code class="hint">${esc(latexOf(f.src))}</code>
          </div>`,
            )
            .join('\n          ')}
        </section>`,
  ).join('')
  const also = [
    ...SUBJECTS.filter((x) => x !== sub).map((x) => [SUBJECT_PATHS[l][x], s.subjectLong[x]]),
    [SYMBOL_PATHS[l], t.symbols],
    [APP_PATHS[l].howto, s.helpTitle.word],
  ]
  const body = `
      <div class="page help">
        <h1>${esc(t.formulasIn(subj))}</h1>
        <p class="hint">${esc(t.subjectIntro(subj))} ${esc(s.helpLead.word)}</p>
        <p class="hint">${esc(t.seeAlso)} ${also.map(([p, n]) => `<a href="${href(up, p)}">${esc(n)}</a>`).join(' · ')}</p>
        ${levels}
      </div>`
  return {
    path, lang: l, alt: SUBJECT_PATHS[other(l)][sub], body, subject: sub,
    title: `${t.t.subject(l === 'en' ? cap(subj) : subj)} | ${t.brand}`,
    description: t.d.subject(subj, FORMULAS.filter((f) => f.subject === sub).length),
    crumbs: [[t.brand, APP_PATHS[l].home], [subj, path]],
  }
}

// ---- one symbol ------------------------------------------------------------------

/** How many spaces Word needs before what you typed is all built up. */
export function spacesNeeded(src: string): number {
  for (let n = 0; n < 4; n++) if (isDone(typeAll(src + ' '.repeat(n)), src)) return n
  throw new Error(`${src} never builds up`)
}

function symbolPage(x: SymbolRow, l: Lang, paths: Map<Formula, string>): Page {
  const t = TEXT[l]
  const s = STRINGS[l]
  const path = symbolPaths(l).get(x)!
  const up = upFrom(path)
  const also = (l === 'da' ? x.daAlso : x.enAlso) ?? ''
  const users = FORMULAS.filter((f) => x.when.test(f.src)).sort((a, b) => a.level - b.level)
  // a few from every subject, the easiest first
  const shown = SUBJECTS.flatMap((sub) => users.filter((f) => f.subject === sub).slice(0, 6))
  const at = SYMBOLS.indexOf(x)
  const near = SYMBOLS.filter((y) => y !== x).sort((a, b) => Math.abs(SYMBOLS.indexOf(a) - at) - Math.abs(SYMBOLS.indexOf(b) - at)).slice(0, 8)
  const point = x.ch && Array.from(x.ch).length === 1 ? ` U+${x.ch.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}` : ''
  const body = `
      <div class="page help">
        <p class="hint"><a href="${href(up, SYMBOL_PATHS[l])}">${esc(t.allSymbols)}</a></p>
        <h1>${esc(t.t.symbol(x[l], '').split(' – ')[0])}</h1>
        ${also ? `<p class="hint">${esc(also)}</p>` : ''}
        <div class="target">${word(x.src)}</div>
        ${sources(x.src, l, t.spaces(spacesNeeded(x.src)))}
        ${x.ch ? `<p>${esc(t.character)}: ${esc(x.ch)} ${copy(x.ch, l)}<span class="hint">${point}</span></p>` : ''}
        <p class="hint">${esc(s.helpLead.word)}</p>
        ${
          shown.length
            ? `<h2>${esc(t.usedIn)}</h2>${shown
                .map((f) => `<div class="formula-row"><a href="${href(up, paths.get(f)!)}">${esc(nameOf(f, l))}</a><div class="res">${word(f.src)}</div><code>${esc(f.src)}</code></div>`)
                .join('')}`
            : ''
        }
        <h2>${esc(t.symbols)}</h2>
        <p>${near.map((y) => `<a href="${href(up, symbolPaths(l).get(y)!)}">${esc(y[l])}</a>`).join(' · ')}</p>
      </div>`
  return {
    path, lang: l, alt: symbolPaths(other(l)).get(x)!, body,
    title: `${t.t.symbol(cap(x[l]), x.ch ? x.ch + ' ' : '')} | ${t.brand}`,
    description: t.d.symbol(x[l], also, x.src, latexOf(x.src)),
    crumbs: [[t.brand, APP_PATHS[l].home], [t.symbols, SYMBOL_PATHS[l]], [x[l], path]],
  }
}

function symbolList(l: Lang): Page {
  const t = TEXT[l]
  const path = SYMBOL_PATHS[l]
  const up = upFrom(path)
  const rows = [...symbolPaths(l)]
    .map(([x, p]) => `<tr><td><a href="${href(up, p)}">${esc(x[l])}</a></td><td class="res">${word(x.src)}</td><td class="mono">${esc(x.src)}</td><td class="mono">${esc(latexOf(x.src))}</td></tr>`)
    .join('')
  const body = `
      <div class="page help">
        <h1>${esc(t.symbolsTitle)}</h1>
        <p class="hint">${esc(t.symbolsIntro)}</p>
        <section class="help-level"><table class="cheat symbols"><thead><tr><th></th><th></th><th>${t.inWord}</th><th>${t.inLatex}</th></tr></thead><tbody>${rows}</tbody></table></section>
        <p class="hint">${esc(t.where2)} ${SUBJECTS.map((s) => `<a href="${href(up, SUBJECT_PATHS[l][s])}">${esc(STRINGS[l].subjectLong[s])}</a>`).join(' · ')}</p>
      </div>`
  return {
    path, lang: l, alt: SYMBOL_PATHS[other(l)], body,
    title: `${t.t.symbols} | ${t.brand}`,
    description: t.d.symbols(SYMBOLS.length),
    crumbs: [[t.brand, APP_PATHS[l].home], [t.symbols, path]],
  }
}

// ---- the app's own addresses --------------------------------------------------------

function appPage(page: AppPage, l: Lang): Page {
  const t = TEXT[l]
  const s = STRINGS[l]
  const path = APP_PATHS[l][page]
  const up = upFrom(path)
  const subjects = SUBJECTS.map((x) => `<a href="${href(up, SUBJECT_PATHS[l][x])}">${esc(s.subjectLong[x])}</a>`).join(' · ')
  const base = { path, lang: l, alt: APP_PATHS[other(l)][page], app: page }
  if (page === 'home') {
    const count = (x: Subject) => FORMULAS.filter((f) => f.subject === x).length
    const h = t.home
    return {
      ...base, title: h.title, description: h.description, crumbs: [[t.brand, path]],
      body: `
      <div class="page help">
        <h1>${esc(h.h1)}</h1>
        <p>${esc(h.intro)}</p>
        <h2>${esc(h.formulas)}</h2>
        <ul>${SUBJECTS.map((x) => `<li><a href="${href(up, SUBJECT_PATHS[l][x])}">${esc(s.subjectLong[x])}</a> – ${esc(h.count(count(x)))}</li>`).join('')}</ul>
        <h2>${esc(h.levels)}</h2>
        <p>${esc(h.levelsText)}</p>
        <h2>${esc(h.howto)}</h2>
        <p>${esc(h.howtoText)} <a href="${href(up, APP_PATHS[l].howto)}">${esc(s.helpTitle.word)}</a> · <a href="${href(up, APP_PATHS[l].latex)}">${esc(s.helpTitle.latex)}</a> · <a href="${href(up, SYMBOL_PATHS[l])}">${esc(t.symbolsTitle.toLowerCase())}</a> · <a href="${href(up, APP_PATHS[l].convert)}">${esc(t.convert)}</a></p>
        <h2>${esc(h.race)}</h2>
        <p>${esc(h.raceText)}</p>
        <p><a href="${href(up, path)}#practice">${esc(h.start)}</a></p>
      </div>`,
    }
  }
  if (page === 'convert') {
    const c = t.convert2
    const example = '\\bar{x}=\\frac{1}{n}\\sum_{i=1}^n x_i'
    return {
      ...base, title: `${c.title} | ${t.brand}`, description: c.description, crumbs: [[t.brand, APP_PATHS[l].home], [t.convert, path]],
      body: `
      <div class="page help">
        <h1>${esc(c.h1)}</h1>
        <p>${esc(c.text)}</p>
        <h2>${esc(c.example)}</h2>
        <div class="target">${word('x\\bar=1/n \\sum_(i=1)^n x_i')}</div>
        <table class="sources"><tbody><tr><th>${t.inLatex}</th><td><code>${esc(example)}</code></td></tr><tr><th>${t.inWord}</th><td><code>x\\bar=1/n \\sum_(i=1)^n x_i</code></td></tr></tbody></table>
        <p class="hint">${esc(t.where2)} ${subjects}</p>
      </div>`,
    }
  }
  const tex = page === 'latex'
  const h = tex ? t.latex : t.howto
  return {
    ...base, title: `${h.title} | ${t.brand}`, description: h.description, crumbs: [[t.brand, APP_PATHS[l].home], [s.nav.help, path]],
    body: `
      <div class="page help">
        <h1>${esc(h.h1)}</h1>
        <p class="hint">${esc(s.helpLead[tex ? 'latex' : 'word'])}</p>
        ${sheet(tex ? LATEXSHEET : CHEATSHEET, l, tex)}
        <p class="hint">${esc(t.where2)} ${subjects} · <a href="${href(up, SYMBOL_PATHS[l])}">${esc(t.symbols)}</a> · <a href="${href(up, APP_PATHS[l][tex ? 'howto' : 'latex'])}">${esc(s.helpTitle[tex ? 'word' : 'latex'])}</a></p>
      </div>`,
  }
}

/** The addresses the app runs on. */
export function appPages(): Page[] {
  return LANGS.flatMap((l) => (['home', 'howto', 'latex', 'convert'] as AppPage[]).map((p) => appPage(p, l)))
}

/** Every static page. */
export function seoPages(): Page[] {
  const paths = { da: formulaPaths('da'), en: formulaPaths('en') }
  return LANGS.slice().sort().flatMap((l) => [
    ...SUBJECTS.map((s) => subjectPage(s, l, paths)),
    symbolList(l),
    ...SYMBOLS.map((x) => symbolPage(x, l, paths[l])),
    ...FORMULAS.map((f) => formulaPage(f, l, paths)),
  ])
}

// ---- a whole HTML page ------------------------------------------------------------------

/**
 * The site's header and footer around some content, written out as plain HTML
 * (no React). The page's own title is the <h1> in `body`; the site name in the
 * header is only a link, so every page has one unique <h1>.
 */
function shellHtml(p: Page): string {
  const t = STRINGS[p.lang]
  const up = upFrom(p.path)
  const home = href(up, APP_PATHS[p.lang].home)
  const nav = (['practice', 'race', 'bests'] as const)
    .map((id) => `<a href="${home}#${id}">${esc(t.nav[id])}</a>`)
    .concat(`<a href="${href(up, APP_PATHS[p.lang].howto)}">${esc(t.nav.help)}</a>`)
    .join('\n          ')
  return `<div class="wrap static">
      <header>
        <div class="corner"><a class="hint" hreflang="${other(p.lang)}" lang="${other(p.lang)}" href="${href(up, p.alt)}">${esc(STRINGS[other(p.lang)].langName.toLowerCase())}</a></div>
        <p class="site"><a href="${home}">unicodemaxxer</a></p>
        <p class="tagline">${esc(t.tagline)}</p>
        <nav>
          ${nav}
        </nav>
      </header>
      <main>${p.body}
      </main>
      <footer>
        ${esc(t.madeBy)} <a href="https://www.linkedin.com/in/magnus-lundtoft-jensen/" target="_blank" rel="noopener noreferrer">magnus</a> &amp; <a href="https://www.linkedin.com/in/grzegorz-robaczyk/" target="_blank" rel="noopener noreferrer">grzegorz</a> ${esc(t.betweenLectures)}
      </footer>
    </div>`
}

/** Data for search engines: where the page sits, and what it teaches. */
function jsonLd(p: Page) {
  const url = SITE + p.path
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: p.crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
      },
      {
        '@type': 'LearningResource',
        '@id': url,
        url,
        name: p.title.replace(/ \| unicodemaxxer$/, ''),
        description: p.description,
        inLanguage: p.lang,
        learningResourceType: 'reference',
        isAccessibleForFree: true,
        ...(p.subject ? { about: STRINGS[p.lang].subjectLong[p.subject] } : {}),
        ...(p.image ? { image: SITE + p.image } : {}),
        isPartOf: { '@id': `${SITE}#website` },
      },
    ],
  }
}

/** Replace, and fail loudly if the template no longer has what we look for. */
function swap(html: string, from: RegExp, to: string): string {
  if (!from.test(html)) throw new Error(`seo pages: nothing matches ${from} in index.html`)
  return html.replace(from, () => to)
}

/**
 * A full page from the built index.html: its head (CSS, fonts, theme script,
 * analytics) with this page's title, description, address and language. On the
 * app's own addresses the content goes inside #root and the app takes over; on
 * the static ones it is all there is.
 */
export function pageHtml(template: string, p: Page): string {
  const url = SITE + p.path
  const up = upFrom(p.path)
  const da = p.lang === 'da' ? p.path : p.alt
  const en = p.lang === 'en' ? p.path : p.alt
  let s = template
  s = swap(s, /<html lang="da">/, `<html lang="${p.lang}">`)
  s = swap(s, /<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`)
  s = swap(s, /<meta\s+name="description"\s+content="[^"]*"/, `<meta name="description" content="${esc(p.description)}"`)
  s = swap(s, /<meta\s+property="og:description"\s+content="[^"]*"/, `<meta property="og:description" content="${esc(p.description)}"`)
  s = swap(s, /<meta property="og:title" content="[^"]*"/, `<meta property="og:title" content="${esc(p.title)}"`)
  s = swap(s, /<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${url}"`)
  s = swap(
    s,
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${url}" />
    <link rel="alternate" hreflang="da" href="${SITE}${da}" />
    <link rel="alternate" hreflang="en" href="${SITE}${en}" />
    <link rel="alternate" hreflang="x-default" href="${SITE}${en}" />`,
  )
  if (p.lang === 'en') {
    s = swap(s, /<meta property="og:locale" content="[^"]*"/, '<meta property="og:locale" content="en_GB"')
    s = swap(s, /<meta property="og:locale:alternate" content="[^"]*"/, '<meta property="og:locale:alternate" content="da_DK"')
  }
  if (p.image) {
    s = swap(s, /<meta property="og:image" content="[^"]*"/, `<meta property="og:image" content="${SITE}${p.image}"`)
    s = swap(s, /<meta property="og:image:alt" content="[^"]*"/, `<meta property="og:image:alt" content="${esc(p.crumbs[p.crumbs.length - 1][0])}"`)
  }
  // the front page keeps the block that describes the app (it is about both languages)
  if (p.app !== 'home') s = swap(s, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(jsonLd(p)).replace(/</g, '\\u003c')}</script>`)
  const shell = shellHtml(p)
  if (p.app) s = swap(s, /<div id="root"><\/div>/, `<div id="root">${shell}</div>`)
  else {
    // no app on these pages: only the copy buttons need a script
    s = swap(s, /<script type="module" crossorigin src="[^"]*"><\/script>\s*/, '')
    s = s.replace(/<link rel="modulepreload"[^>]*>\s*/g, '')
    s = swap(s, /<div id="root"><\/div>/, shell + (p.body.includes('data-copy') ? COPY_SCRIPT : ''))
  }
  // deeper in the site: the template's own relative paths go up
  return up ? s.replace(/(src|href)="\.\/(assets\/|favicon)/g, (_, a, b) => `${a}="${up}${b}`) : s
}

// ---- sitemap ---------------------------------------------------------------------------------

/** Dates (YYYY-MM-DD) of the last real change, from git; any may be missing. */
export interface SitemapDates {
  app?: string
  pages?: string // the static pages' own code and texts
  subject?: Partial<Record<Subject, string>>
}

const newest = (...dates: (string | undefined)[]) => dates.filter(Boolean).sort().pop()

/** sitemap.xml with every address, and for each the one in the other language. */
export function sitemap(pages: Page[], dates: SitemapDates = {}): string {
  const one = (p: Page) => {
    const date = p.app ? dates.app : newest(dates.pages, p.subject && dates.subject?.[p.subject])
    const [da, en] = p.lang === 'da' ? [p.path, p.alt] : [p.alt, p.path]
    return `  <url><loc>${SITE}${p.path}</loc><xhtml:link rel="alternate" hreflang="da" href="${SITE}${da}"/><xhtml:link rel="alternate" hreflang="en" href="${SITE}${en}"/>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pages.map(one).join('\n')}
</urlset>
`
}
