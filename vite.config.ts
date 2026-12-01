import react from '@vitejs/plugin-react'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

// The "how to type it" page also gets a real address, /saadan-skriver-du/, so
// search engines can find it (they ignore everything after #). It is the same
// app – the built index.html with its own title, description and canonical URL
// – and opens on that page; the site itself is unchanged.
const PAGES = [
  {
    dir: 'saadan-skriver-du',
    title: 'Sådan skriver du ligninger i Word – genveje til brøker, rødder og summer | unicodemaxxer',
    description:
      'Genvejene til ligninger i Word: hvad du skriver for brøker, sænket og hævet skrift, kvadratrødder, summer, streg over (x\\bar) og græske bogstaver – til formlerne i statistik, mikro- og makroøkonomi.',
  },
]

function extraPages(): Plugin {
  return {
    name: 'extra-pages',
    apply: 'build',
    closeBundle() {
      const dist = resolve(__dirname, 'dist')
      const html = readFileSync(resolve(dist, 'index.html'), 'utf8')
      for (const p of PAGES) {
        const url = `https://unicodemaxxer.com/${p.dir}/`
        const page = html
          .replace(/<title>[^<]*<\/title>/, `<title>${p.title}</title>`)
          .replace(/(<meta\s+name="description"\s+content=")[^"]*"/, `$1${p.description}"`)
          .replace(/(<meta\s+property="og:description"\s+content=")[^"]*"/, `$1${p.description}"`)
          .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${p.title}"`)
          .replace(/(<link rel="canonical" href=")[^"]*"/, `$1${url}"`)
          .replace(/(<meta property="og:url" content=")[^"]*"/, `$1${url}"`)
          // one folder down: relative paths go up one level
          .replace(/(src|href)="\.\//g, '$1="../')
        if (page === html) throw new Error('extra-pages: nothing replaced')
        mkdirSync(resolve(dist, p.dir), { recursive: true })
        writeFileSync(resolve(dist, p.dir, 'index.html'), page)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './', // works on GitHub Pages under /unicodemaxxer/ and on a custom domain
  plugins: [react(), extraPages()],
})
