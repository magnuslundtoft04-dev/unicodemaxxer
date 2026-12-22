// After `vite build`: write every address of the site into dist/ – the app's
// own (front page, how-to-type, converter, in both languages) and the static
// formula, subject and symbol pages – and the sitemap (see src/seo/pages.ts).
// Loads the TypeScript through Vite, so the bank files (?raw) work exactly as
// in the app.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { appPages, seoPages, pageHtml, sitemap } = await server.ssrLoadModule('/src/seo/pages.ts')
  const template = readFileSync(resolve(dist, 'index.html'), 'utf8')
  const pages = [...appPages(), ...seoPages()]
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
  const bank = (f) => gitDate(`src/data/bank/${f}.txt`)
  const dates = {
    app: gitDate('src', 'index.html', 'public'),
    pages: gitDate('src/seo', 'src/data/symbols.ts', 'src/data/legend.ts', 'src/data/cheatsheet.ts', 'src/data/bank/da.txt', 'index.html'),
    subject: { stats: bank('stats'), micro: bank('micro'), macro: bank('macro') },
  }
  writeFileSync(resolve(dist, 'sitemap.xml'), sitemap(pages, dates))
  console.log(`seo pages: ${pages.length} pages + sitemap${dates.app ? ` (lastmod from git: ${dates.app})` : ' (no git dates)'}`)
} finally {
  await server.close()
}
