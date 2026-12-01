// The static search-engine pages (src/seo/pages.ts): one per formula and per
// subject, each with its own address, title and the formula in it.
import { describe, expect, it } from 'vitest'
import { FORMULAS } from '../data/formulas'
import { formulaPaths, pageHtml, seoPages, sitemap, slug } from './pages'

const TEMPLATE = `<!doctype html><html lang="da"><head>
<meta name="description" content="x" /><link rel="canonical" href="https://unicodemaxxer.com/" />
<meta property="og:url" content="https://unicodemaxxer.com/" /><meta property="og:title" content="x" />
<meta property="og:description" content="x" /><title>unicodemaxxer</title>
<link rel="stylesheet" crossorigin href="./assets/index.css">
<script type="module" crossorigin src="./assets/index.js"></script>
<script type="application/ld+json">{}</script></head>
<body><div id="root"></div><noscript>x</noscript></body></html>`

describe('search-engine pages', () => {
  it('every formula has its own address, and no two are the same', () => {
    const paths = formulaPaths()
    expect(paths.size).toBe(FORMULAS.length)
    expect(new Set(paths.values()).size).toBe(FORMULAS.length)
    for (const p of paths.values()) expect(p).toMatch(/^formler\/[a-z0-9-]+\/$/)
  })

  it('makes Danish letters readable in addresses', () => {
    expect(slug('Stikprøvens varians')).toBe('stikproevens-varians')
    expect(slug('Ændring i gælden (år)')).toBe('aendring-i-gaelden-aar')
  })

  it('every page has a unique title, the formula as MathML, and the right canonical', () => {
    const pages = seoPages()
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length)
    for (const p of pages) {
      const html = pageHtml(TEMPLATE, p)
      expect(html).toContain('<math')
      expect(html).toContain(`<link rel="canonical" href="https://unicodemaxxer.com/${p.path}"`)
      expect(html).not.toContain('id="root"') // no app on these pages
      expect(html).not.toContain('index.js')
      expect(html).toContain(`href="${'../'.repeat(p.path.split('/').filter(Boolean).length)}assets/index.css"`)
    }
  })

  it('the sitemap lists the home page, the how-to-type page and every page here', () => {
    const pages = seoPages()
    const xml = sitemap(pages)
    expect(xml.match(/<url>/g)?.length).toBe(pages.length + 2)
    expect(xml).toContain('<loc>https://unicodemaxxer.com/saadan-skriver-du/</loc>')
  })
})
