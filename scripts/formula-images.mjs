// A picture of every formula, dist/billeder/<name>.png (1200 × 630): what a
// link to a formula's page shows in Messenger, LinkedIn …, and something to
// save. Set in LaTeX's font, which is our own file, so it looks the same on
// every computer. Runs after the build, in CI before the deploy; needs the
// browser that Playwright installs.
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright')
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = resolve(root, 'dist/billeder')
mkdirSync(out, { recursive: true })
const font = (file) => `url(data:font/woff2;base64,${readFileSync(resolve(root, 'src/assets/fonts', file)).toString('base64')}) format('woff2')`

const server = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom' })
let browser
try {
  const { FORMULAS } = await server.ssrLoadModule('/src/data/formulas.ts')
  const { formulaPaths, lastPart } = await server.ssrLoadModule('/src/lib/site.ts')
  const { latexOf, renderLatex } = await server.ssrLoadModule('/src/umath/compare.ts')
  const paths = formulaPaths('da')
  const jobs = FORMULAS.map((f) => ({ name: lastPart(paths.get(f)), math: renderLatex(latexOf(f.src)) }))

  const html = `<!doctype html><html lang="da"><style>
    @font-face { font-family: 'LM Math'; src: ${font('latin-modern-math-subset.woff2')}; }
    @font-face { font-family: 'Source Serif 4'; src: ${font('source-serif-4-normal-latin.woff2')}; font-weight: 200 900; }
    :root { --bg: #f8f6f1; --fg: #111; --muted: #666; --bad: #b00; --mono: monospace }
    body { margin: 0; width: 1200px; height: 630px; background: var(--bg); color: var(--fg); position: relative }
    #m { position: absolute; inset: 40px 60px 110px; display: flex; align-items: center; justify-content: center; font-size: 76px }
    math { font-family: 'LM Math', math }
    .prime { font-size: 1.35em }
    p { position: absolute; bottom: 34px; width: 100%; margin: 0; text-align: center; font: 600 34px 'Source Serif 4', serif }
  </style><body><div id="m"></div><p>unicodemaxxer.com</p></body></html>`

  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  const worker = async () => {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
    await page.setContent(html)
    for (let job; (job = jobs.pop()); ) {
      const width = await page.evaluate(async (math) => {
        const m = document.getElementById('m')
        m.style.fontSize = ''
        m.innerHTML = math
        await document.fonts.ready
        const w = m.firstElementChild.getBoundingClientRect()
        const k = Math.min(1, 1080 / w.width, 470 / w.height)
        if (k < 1) m.style.fontSize = 76 * k * 0.98 + 'px'
        return m.firstElementChild.getBoundingClientRect().width
      }, job.math)
      if (!(width > 10 && width <= 1100)) throw new Error(`${job.name}: ${width}px wide`)
      await page.screenshot({ path: resolve(out, `${job.name}.png`) })
    }
    await page.close()
  }
  const total = jobs.length
  await Promise.all([worker(), worker(), worker()])
  console.log(`formula images: ${total}`)
} finally {
  await browser?.close()
  await server.close()
}
