// Browser smoke test, run in CI before every deploy (npm run e2e).
// Builds nothing itself: it starts `vite preview` on the built dist/, opens
// every page in both languages, solves a few practice formulas by typing them
// key by key – as in Word, then as LaTeX – and fails on any console error or uncaught exception.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const PORT = 4179
const BASE = `http://127.0.0.1:${PORT}/`

// formula name → what you type, from the bank (English names)
const bank = {}
for (const f of ['stats', 'micro', 'macro']) {
  for (const line of readFileSync(new URL(`../src/data/bank/${f}.txt`, import.meta.url), 'utf8').split('\n')) {
    const i = line.indexOf(': ')
    if (i > 0 && !line.startsWith('#')) bank[line.slice(0, i).trim()] = line.slice(i + 2).trim()
  }
}

// own process group, so stopping it also stops the vite process npx starts
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true })
const problems = []

/** What "show answer" says for the formula on screen. */
const shownAnswer = async (page) => {
  await page.click('.controls button:text-is("show answer")')
  return (await page.locator('.peek').innerText()).replace(/\s*\(no points.*$/s, '')
}
let browser
try {
  let up = false
  for (let i = 0; i < 100 && !up; i++) {
    try { up = (await fetch(BASE)).ok } catch { /* not up yet */ }
    if (!up) await new Promise((r) => setTimeout(r, 200))
  }
  if (!up) throw new Error('vite preview did not start')
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  for (const lang of ['da', 'en']) {
    const ctx = await browser.newContext()
    // Cloudflare's beacon would send test traffic from this origin, so stub it out
    await ctx.route('https://gc.zgo.at/count.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
    await ctx.route('https://static.cloudflareinsights.com/beacon.min.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }))
    await ctx.addInitScript((l) => localStorage.setItem('umx:language', JSON.stringify(l)), lang)
    const page = await ctx.newPage()
    page.on('pageerror', (e) => problems.push(`${lang}: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`${lang}: ${m.text()}`) })
    for (const p of ['practice', 'race', 'bests', 'help']) {
      await page.goto(BASE + '#' + p)
      await page.locator('main').waitFor()
      if (!(await page.locator('main').innerText()).trim()) problems.push(`${lang}: #${p} is empty`)
    }
    if (lang === 'en') {
      // solve three formulas in flow-state (no clock), typed key by key
      await page.goto(BASE + '#practice')
      await page.click('.pick a:text-is("flow-state")')
      for (let k = 0; k < 3; k++) {
        const name = await page.locator('.formula-name').innerText()
        const src = bank[name]
        if (!src) { problems.push(`no bank entry for "${name}"`); break }
        await page.locator('.answer input').pressSequentially(src, { delay: 5 })
        await page.keyboard.press('Enter')
        await page.waitForTimeout(500)
      }
      const solved = await page.locator('span', { hasText: 'solved' }).last().innerText().catch(() => '')
      if (!/3\s*solved/.test(solved)) problems.push(`practice: expected 3 solved, saw "${solved.replace(/\s+/g, ' ')}"`)

      // the same in LaTeX, with the answer the site itself shows
      await page.click('.pick a:text-is("latex")')
      for (let k = 0; k < 3; k++) {
        const tex = await shownAnswer(page)
        await page.locator('.answer textarea').pressSequentially(tex, { delay: 5 })
        await page.waitForTimeout(500)
      }
      const latex = await page.locator('span', { hasText: 'solved' }).last().innerText().catch(() => '')
      if (!/3\s*solved/.test(latex)) problems.push(`latex: expected 3 solved, saw "${latex.replace(/\s+/g, ' ')}"`)
    }
    await ctx.close()
  }
} catch (e) {
  problems.push(String(e))
} finally {
  await browser?.close()
  try { process.kill(-server.pid) } catch { server.kill() }
}
if (problems.length) {
  console.error('smoke test failed:\n- ' + problems.join('\n- '))
  process.exit(1)
}
console.log('smoke test passed')
