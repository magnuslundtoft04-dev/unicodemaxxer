import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The site's other addresses (/saadan-skriver-du/, /en/ …) are written after
// the build by scripts/seo-pages.mjs.
// https://vite.dev/config/
export default defineConfig({
  base: './', // works on GitHub Pages under /unicodemaxxer/ and on a custom domain
  plugins: [react()],
})
