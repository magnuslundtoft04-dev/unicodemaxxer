// Light / dark switch. Without a choice the site follows the system setting;
// once you click, your choice is kept (localStorage) and set on <html> as
// data-theme, which styles.css reads. index.html sets it before the first
// paint, so there is no flash.

import { useEffect, useState } from 'react'
import { useT } from '../lib/i18n'
import { store } from '../lib/util'

type Theme = 'light' | 'dark'

function systemTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeToggle() {
  const t = useT()
  const [theme, setTheme] = useState<Theme>(() => store.get<Theme | null>('theme', null) ?? systemTheme())

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function flip() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    store.set('theme', next)
    setTheme(next)
  }

  const label = theme === 'dark' ? t.toLight : t.toDark
  return (
    <button type="button" className="theme" onClick={flip} aria-label={label} title={label}>
      {theme === 'dark' ? (
        // sun
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="10" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M10 1.8v2.4M10 15.8v2.4M1.8 10h2.4M15.8 10h2.4M4.2 4.2l1.7 1.7M14.1 14.1l1.7 1.7M4.2 15.8l1.7-1.7M14.1 5.9l1.7-1.7"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        // moon
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M15.5 12.6A6.5 6.5 0 0 1 7.4 4.5a6.5 6.5 0 1 0 8.1 8.1z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}
