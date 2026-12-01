// After `vite build`: write the static formula and subject pages and the
// sitemap into dist/ (see src/seo/pages.ts). Loads the TypeScript through
// Vite, so the bank files (?raw) work exactly as in the app.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist')
const server = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { seoPages, pageHtml, sitemap } = await server.ssrLoadModule('/src/seo/pages.ts')
  const template = readFileSync(resolve(dist, 'index.html'), 'utf8')
  const pages = seoPages()
  for (const p of pages) {
    const file = resolve(dist, p.path, 'index.html')
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, pageHtml(template, p))
  }
  writeFileSync(resolve(dist, 'sitemap.xml'), sitemap(pages))
  console.log(`seo pages: ${pages.length} pages + sitemap`)
} finally {
  await server.close()
}
