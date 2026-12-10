// After `vite build`: write the static formula and subject pages and the
// sitemap into dist/ (see src/seo/pages.ts). Loads the TypeScript through
// Vite, so the bank files (?raw) work exactly as in the app.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { seoPages, pageHtml, sitemap, homeStatic, howtoStatic } = await server.ssrLoadModule('/src/seo/pages.ts')
  const template = readFileSync(resolve(dist, 'index.html'), 'utf8')
  const pages = seoPages()
  for (const p of pages) {
    const file = resolve(dist, p.path, 'index.html')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, pageHtml(template, p))
  }
  // lastmod from git (the deploy checks out the whole history), so it is true:
  // the last change to what the page is made from. Missing git = no lastmod.
  const gitDate = (...paths) => {
    try {
      return execFileSync('git', ['log', '-1', '--format=%cs', '--', ...paths], { cwd: root, encoding: 'utf8' }).trim() || undefined
    } catch {
      return undefined
    }
  }
  const bank = (f) => gitDate(`src/data/bank/${f}.txt`, 'src/data/bank/da.txt')
  const dates = {
    home: gitDate('src', 'index.html', 'public'),
    howto: gitDate('src/data/cheatsheet.ts', 'src/pages/CheatSheet.tsx', 'src/data/bank'),
    subject: { stats: bank('stats'), micro: bank('micro'), macro: bank('macro') },
  }
  writeFileSync(resolve(dist, 'sitemap.xml'), sitemap(pages, dates))

  // the home page and the how-to page are the app; their HTML gets the page's
  // content inside #root (the app replaces it when it loads)
  const inject = (file, html) => {
    const s = readFileSync(file, 'utf8')
    const out = s.replace('<div id="root"></div>', () => `<div id="root">${html}</div>`)
    if (out === s) throw new Error(`${file}: no empty #root to fill`)
    writeFileSync(file, out)
  }
  inject(resolve(dist, 'index.html'), homeStatic())
  inject(resolve(dist, 'saadan-skriver-du', 'index.html'), howtoStatic('../'))
  console.log(`seo pages: ${pages.length} pages + sitemap${dates.home ? ` (lastmod from git: ${dates.home})` : ' (no git dates)'}`)
} finally {
  await server.close()
}
