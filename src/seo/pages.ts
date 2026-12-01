// Static pages for search engines: one page per formula (/formler/<navn>/) and
// one per subject (/statistik/ …), in Danish. Each shows the formula as Word
// builds it and exactly what you type in Word – real content a student
// searching "hvordan skriver man stikprøvevarians i Word" is looking for.
//
// They are written after `vite build` by scripts/seo-pages.mjs, from the built
// index.html (same head, same CSS, same header and footer as the site – no
// React, the content is right there in the HTML). The site itself is not
// changed. The sitemap is written here too.

import { CHEATSHEET } from '../data/cheatsheet'
import { FORMULAS, LEVELS, SUBJECTS, type Formula, type Subject } from '../data/formulas'
import { STRINGS } from '../lib/i18n'
import { renderWord } from '../umath/compare'

const SITE = 'https://unicodemaxxer.com/'
const t = STRINGS.da

export const SUBJECT_DIR: Record<Subject, string> = { stats: 'statistik', micro: 'mikrooekonomi', macro: 'makrooekonomi' }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** "Stikprøvens varians" → "stikproevens-varians" */
export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Address of every formula page, unique. */
/** A Danish name used by more than one formula (middelværdi in stats and micro …). */
function shared(f: Formula) {
  return FORMULAS.filter((g) => g.da === f.da).length > 1
}

/** The page's heading/title name: with the subject when the name alone is not unique. */
function pageName(f: Formula) {
  return shared(f) ? `${f.da} (${t.subjectLong[f.subject]})` : f.da
}

export function formulaPaths(): Map<Formula, string> {
  const used = new Set<string>()
  const out = new Map<Formula, string>()
  for (const f of FORMULAS) {
    const base = slug(pageName(f)) || 'formel'
    let s = base
    for (let k = 2; used.has(s); k++) s = `${base}-${k}`
    used.add(s)
    out.set(f, `formler/${s}/`)
  }
  return out
}

export interface Page {
  path: string // '' for the home page, else 'statistik/' …
  title: string
  description: string
  body: string // what goes in <main>
  crumbs: [string, string][] // [name, path] for the breadcrumb data
}

const level = (l: number) => t.levels[l as 1 | 2 | 3]

/** Notations from the how-to-type table that this formula uses. */
function notations(f: Formula) {
  return CHEATSHEET.filter((r) => r.when.test(f.src))
}

function formulaPage(f: Formula, path: string, paths: Map<Formula, string>): Page {
  const up = '../../'
  const subj = t.subjectLong[f.subject]
  const rows = notations(f)
  const others = FORMULAS.filter((g) => g.subject === f.subject && g !== f && g.level === f.level).slice(0, 8)
  const body = `
      <div class="page help">
        <p class="hint"><a href="${up}${SUBJECT_DIR[f.subject]}/">${esc(subj)}</a> · ${esc(level(f.level))}</p>
        <h2>${esc(pageName(f))}</h2>
        <div class="target"><span class="math">${renderWord(f.src)}</span></div>
        <h3>sådan skriver du den i word</h3>
        <p><code>${esc(f.src)}</code></p>
        <p class="hint">${esc(t.helpLead)}</p>
        ${
          rows.length
            ? `<section class="help-level"><table class="cheat"><tbody>${rows
                .map((r) => `<tr><td class="mono src">${esc(r.src)}</td><td class="res"><span class="math">${renderWord(r.src)}</span></td><td class="hint">${esc(r.da)}</td></tr>`)
                .join('')}</tbody></table></section>`
            : ''
        }
        <p><a href="${up}#practice">øv dig i at skrive den</a> – ${esc(t.tagline)}.</p>
        ${
          others.length
            ? `<h3>flere formler fra ${esc(subj)}</h3><p>${others
                .map((g) => `<a href="${up}${paths.get(g)}">${esc(g.da)}</a>`)
                .join(' · ')}</p>`
            : ''
        }
      </div>`
  return {
    path,
    title: `${pageName(f)} i Word – sådan skriver du formlen | unicodemaxxer`,
    description: `Sådan skriver du ${f.da.toLowerCase()} som ligning i Word: ${f.src} – formel fra ${subj}, med Words genveje forklaret. Øv dig i at skrive den hurtigt.`,
    body,
    crumbs: [['unicodemaxxer', ''], [subj, `${SUBJECT_DIR[f.subject]}/`], [pageName(f), path]],
  }
}

function subjectPage(s: Subject, paths: Map<Formula, string>): Page {
  const up = '../'
  const subj = t.subjectLong[s]
  const path = `${SUBJECT_DIR[s]}/`
  const levels = LEVELS.map((l) => {
    const list = FORMULAS.filter((f) => f.subject === s && f.level === l)
    return `
        <section class="help-level">
          <h3 class="lv${l}">${esc(level(l))}</h3>
          ${list
            // one formula a block: name, the formula as Word builds it, what you type
            .map(
              (f) => `<div style="border-bottom: 1px solid var(--rule); padding: 10px 0; text-align: center; overflow-x: auto">
            <a href="${up}${paths.get(f)}">${esc(f.da)}</a>
            <div class="res" style="font-size: 17px; margin: 4px 0"><span class="math">${renderWord(f.src)}</span></div>
            <code>${esc(f.src)}</code>
          </div>`,
            )
            .join('\n          ')}
        </section>`
  }).join('')
  const others = SUBJECTS.filter((x) => x !== s).map((x) => `<a href="${up}${SUBJECT_DIR[x]}/">${esc(t.subjectLong[x])}</a>`).join(' · ')
  const body = `
      <div class="page help">
        <h2>formler i ${esc(subj)}</h2>
        <p class="hint">Alle formlerne fra ${esc(subj)} på HA, og hvad du skriver for hver af dem i en Word-ligning. ${esc(t.helpLead)}</p>
        <p class="hint">Se også ${others} · <a href="${up}saadan-skriver-du/">${esc(t.nav.help)}</a></p>
        ${levels}
      </div>`
  return {
    path,
    title: `Formler i ${subj} – sådan skriver du dem i Word | unicodemaxxer`,
    description: `Alle formler i ${subj} til HA (CBS), vist som i Word og med præcis det, du skriver i Words ligningseditor (UnicodeMath) – fra basic til maxx.`,
    body,
    crumbs: [['unicodemaxxer', ''], [subj, path]],
  }
}

/** Every extra page. */
export function seoPages(): Page[] {
  const paths = formulaPaths()
  return [...SUBJECTS.map((s) => subjectPage(s, paths)), ...FORMULAS.map((f) => formulaPage(f, paths.get(f)!, paths))]
}

/**
 * A full page from the built index.html: its head (CSS, fonts, theme script,
 * analytics) with this page's title, description and address, and the site's
 * header and footer around the content instead of the app.
 */
export function pageHtml(template: string, p: Page): string {
  const depth = p.path.split('/').filter(Boolean).length
  const up = '../'.repeat(depth)
  const url = SITE + p.path
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: p.crumbs.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + path })),
  }
  const nav = (['practice', 'race', 'bests'] as const)
    .map((id) => `<a href="${up}#${id}">${esc(t.nav[id])}</a>`)
    .concat(`<a href="${up}saadan-skriver-du/">${esc(t.nav.help)}</a>`)
    .join('\n          ')
  const shell = `<div class="wrap">
      <header>
        <h1><a href="${up}">unicodemaxxer</a></h1>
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
  const out = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*"/, `$1${esc(p.description)}"`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*"/, `$1${esc(p.description)}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${esc(p.title)}"`)
    .replace(/(<link rel="canonical" href=")[^"]*"/, `$1${url}"`)
    .replace(/(<meta property="og:url" content=")[^"]*"/, `$1${url}"`)
    // the site's own data block describes the app; here: where this page sits
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(crumbs)}</script>`)
    // no app on these pages, so no app script and no noscript note
    .replace(/<script type="module" crossorigin src="[^"]*"><\/script>\s*/, '')
    .replace(/<link rel="modulepreload"[^>]*>\s*/g, '')
    .replace(/<noscript>[\s\S]*?<\/noscript>\s*/, '')
    .replace(/<div id="root"><\/div>/, shell)
    // deeper in the site: relative paths go up
    .replace(/(src|href)="\.\//g, `$1="${up}`)
  if (!out.includes(p.body) || out.includes('id="root"')) throw new Error(`seo page ${p.path}: template did not fit`)
  return out
}

/** sitemap.xml with the home page, the how-to-type page and every page here. */
export function sitemap(pages: Page[]): string {
  const urls = ['', 'saadan-skriver-du/', ...pages.map((p) => p.path)]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}${u}</loc></url>`).join('\n')}
</urlset>
`
}
