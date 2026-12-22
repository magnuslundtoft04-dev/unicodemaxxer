// The site's addresses (src/seo/pages.ts, src/lib/site.ts): the static formula,
// subject and symbol pages and the app's own, in both languages.
import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import { FORMULAS } from '../data/formulas'
import { legendOf } from '../data/legend'
import { SYMBOLS } from '../data/symbols'
import { LANGS } from '../lib/i18n'
import { formulaPaths, lastPart, practiceLink, SITE, slug, whereAmI } from '../lib/site'
import { subjectFromHash } from '../lib/util'
import { canonical, canonicalLatex, isDone, isDoneLatex, latexOf } from '../umath/compare'
import { typeAll } from '../umath/word'
import { appPages, pageHtml, seoPages, sitemap, spacesNeeded } from './pages'
import { TEXT } from './text'

// as `vite build` leaves it
const TEMPLATE = indexHtml
  .replace('./src/main.tsx', '')
  .replace(/<script type="module" src="\/src\/main.tsx"><\/script>/, '')
  .replace('</head>', '<script type="module" crossorigin src="./assets/index.js"></script>\n<link rel="stylesheet" crossorigin href="./assets/index.css">\n</head>')

const ALL = [...appPages(), ...seoPages()]
const HTML = new Map(ALL.map((p) => [p.path, pageHtml(TEMPLATE, p)]))

describe('addresses', () => {
  it('every formula has its own in both languages, and no two are the same', () => {
    for (const l of LANGS) {
      const paths = [...formulaPaths(l).values()]
      expect(new Set(paths).size).toBe(FORMULAS.length)
      for (const p of paths) expect(p).toMatch(l === 'da' ? /^formler\/[a-z0-9-]+\/$/ : /^en\/formulas\/[a-z0-9-]+\/$/)
    }
    expect(new Set(ALL.map((p) => p.path)).size).toBe(ALL.length)
  })

  it('makes Danish letters readable in addresses', () => {
    expect(slug('Stikprøvens varians')).toBe('stikproevens-varians')
    expect(slug('Ændring i gælden (år)')).toBe('aendring-i-gaelden-aar')
  })

  it('knows which page, language and root an address is', () => {
    expect(whereAmI('/')).toEqual({ lang: 'da', page: 'home', root: '/' })
    expect(whereAmI('/index.html')).toEqual({ lang: 'da', page: 'home', root: '/' })
    expect(whereAmI('/en/')).toEqual({ lang: 'en', page: 'home', root: '/' })
    expect(whereAmI('/en/index.html')).toEqual({ lang: 'en', page: 'home', root: '/' })
    expect(whereAmI('/latex/')).toEqual({ lang: 'da', page: 'latex', root: '/' })
    expect(whereAmI('/en/latex')).toEqual({ lang: 'en', page: 'latex', root: '/' })
    expect(whereAmI('/en/how-to-type/')).toEqual({ lang: 'en', page: 'howto', root: '/' })
    expect(whereAmI('/saadan-skriver-du/')).toEqual({ lang: 'da', page: 'howto', root: '/' })
    expect(whereAmI('/unicodemaxxer/')).toEqual({ lang: 'da', page: 'home', root: '/unicodemaxxer/' })
    expect(whereAmI('/unicodemaxxer/latex-til-word/')).toEqual({ lang: 'da', page: 'convert', root: '/unicodemaxxer/' })
    for (const p of appPages()) expect(whereAmI('/' + p.path)).toMatchObject({ lang: p.lang, page: p.app, root: '/' })
  })

  it('a practice link opens on its formula, in either language and format', () => {
    for (const l of LANGS) {
      for (const [f, path] of formulaPaths(l)) {
        const got = practiceLink('#practice/' + lastPart(path)).formula!
        // the same formula, or one with the same name in the other language (z-score …)
        expect(got).toBeTruthy()
        if (got !== f) expect([got.da, got.name].map(slug)).toContain(lastPart(path))
      }
    }
    expect(practiceLink('#practice/stikproevevarians/latex')).toMatchObject({ formula: { da: 'stikprøvevarians' }, format: 'latex' })
    for (const h of ['', '#practice', '#race/1234', '#practice/nothing', '#practice/makro', '#practice/%E0%A4%A']) {
      expect(practiceLink(h)).toEqual({ formula: null, format: null })
    }
    expect(subjectFromHash('#practice/makro')).toBe('macro')
  })
})

describe('pages', () => {
  it('every page has a unique title and h1, its own address, and a description of a sane length', () => {
    expect(new Set(ALL.map((p) => p.title)).size).toBe(ALL.length)
    const h1s = ALL.map((p) => {
      const html = HTML.get(p.path)!
      const found = html.match(/<h1[^>]*>.*?<\/h1>/g) ?? []
      expect(found.length, p.path).toBe(1)
      expect(html).toContain(`<link rel="canonical" href="${SITE}${p.path}"`)
      expect(html).toContain(`<html lang="${p.lang}">`)
      expect(html.match(/<main/g)?.length).toBe(1)
      expect(p.description.length, p.path).toBeGreaterThan(70)
      return p.lang + found[0]
    })
    expect(new Set(h1s).size).toBe(ALL.length)
  })

  it('every page points at the same page in the other language, and back', () => {
    const by = new Map(ALL.map((p) => [p.path, p]))
    for (const p of ALL) {
      const q = by.get(p.alt)!
      expect(q, p.alt).toBeTruthy()
      expect(q.alt).toBe(p.path)
      expect(q.lang).not.toBe(p.lang)
      expect(HTML.get(p.path)).toContain(`hreflang="${q.lang}" href="${SITE}${q.path}"`)
    }
  })

  it('every link on every page leads somewhere', () => {
    const known = new Set(ALL.map((p) => '/' + p.path))
    const seen = new Set<string>()
    const files = /^\/(billeder\/[a-z0-9-]+\.png|assets\/index\.(css|js)|favicon\.svg)$/
    for (const p of ALL) {
      for (const [, h] of HTML.get(p.path)!.matchAll(/(?:href|src)="([^"]*)"/g)) {
        // the same few hundred links stand on every page of a kind
        const key = p.path.split('/').length + h
        if (seen.has(key)) continue
        seen.add(key)
        const u = new URL(h.replace(/&amp;/g, '&'), SITE + p.path)
        if (u.origin + '/' !== SITE) continue
        expect(known.has(u.pathname) || files.test(u.pathname), `${p.path}: ${h}`).toBe(true)
        if (u.hash.startsWith('#practice/')) expect(practiceLink(u.hash).formula, h).toBeTruthy()
      }
    }
  }, 60_000)

  it('the app runs on its own addresses and nowhere else', () => {
    for (const p of ALL) {
      const html = HTML.get(p.path)!
      expect(html.includes('id="root"')).toBe(!!p.app)
      expect(html.includes('assets/index.js')).toBe(!!p.app)
    }
  })

  it('the data for search engines is valid JSON', () => {
    for (const [path, html] of HTML) {
      for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
        expect(JSON.parse(json)['@context'], path).toBe('https://schema.org')
      }
    }
  })

  it('the front page says the same in index.html as in src/seo/text.ts', () => {
    expect(indexHtml).toContain(`<title>${TEXT.da.home.title}</title>`)
    expect(indexHtml.split(TEXT.da.home.description).length).toBe(3) // description and og:description
  })

  it('the sitemap has every page, and a lastmod only where there is a date', () => {
    const xml = sitemap(ALL, { app: '2026-12-01', pages: '2026-11-01', subject: { stats: '2026-12-02', micro: '2026-10-01' } })
    expect(xml.match(/<url>/g)?.length).toBe(ALL.length)
    const one = (path: string) => xml.split('\n').find((l) => l.includes(`<loc>${SITE}${path}</loc>`))!
    expect(one('')).toContain('<lastmod>2026-12-01</lastmod>')
    expect(one('statistik/')).toContain('<lastmod>2026-12-02</lastmod>')
    expect(one('mikrooekonomi/')).toContain('<lastmod>2026-11-01</lastmod>') // the newest of the two
    expect(sitemap(ALL)).not.toContain('lastmod')
  })
})

describe('symbols', () => {
  it('every symbol builds up in Word and LaTeX as the page says', () => {
    for (const s of SYMBOLS) {
      const n = spacesNeeded(s.src)
      expect(isDone(typeAll(s.src + ' '.repeat(n)), s.src), s.src).toBe(true)
      expect(isDoneLatex(latexOf(s.src), s.src), s.src).toBe(true)
      expect(canonicalLatex(latexOf(s.src)), s.src).not.toBe('')
      expect(canonical(s.src)).not.toContain('□')
    }
    expect(spacesNeeded('x\\bar')).toBe(2) // as in Word
  })

  it('every symbol is used by a formula in the bank', () => {
    for (const s of SYMBOLS) expect(FORMULAS.some((f) => s.when.test(f.src)), s.en).toBe(true)
  })

  it('no letter is explained twice in a formula', () => {
    for (const f of FORMULAS) {
      const shown = legendOf(f).map((x) => x.show)
      expect(new Set(shown).size, f.name).toBe(shown.length)
    }
  })
})
