import { useEffect, useState } from 'react'
import { Practice } from './pages/Practice'
import { Race } from './pages/Race'
import { CheatSheet } from './pages/CheatSheet'
import { Bests } from './pages/Bests'
import { Flags } from './components/Flags'
import { ThemeToggle } from './components/ThemeToggle'
import { LangContext, LANGS, STRINGS, type Lang } from './lib/i18n'
import { store } from './lib/util'

const PAGES = {
  practice: <Practice />,
  race: <Race />,
  help: <CheatSheet />,
  bests: <Bests />,
}
type PageId = keyof typeof PAGES

function pageFromHash(): PageId {
  const h = location.hash.slice(1)
  return h in PAGES ? (h as PageId) : 'practice'
}

function savedLang(): Lang {
  const l = store.get<string>('lang', 'en')
  return (LANGS as string[]).includes(l) ? (l as Lang) : 'en'
}

export default function App() {
  const [page, setPage] = useState<PageId>(pageFromHash)
  const [lang, setLang] = useState<Lang>(savedLang)
  const t = STRINGS[lang]

  useEffect(() => {
    const onHash = () => setPage(pageFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    store.set('lang', lang)
    document.documentElement.lang = lang
  }, [lang])

  return (
    <LangContext.Provider value={lang}>
      {/* the theme switch sits in the very corner of the window, outside the column */}
      <div className="theme-corner">
        <ThemeToggle />
      </div>
      <div className="wrap">
        <header>
          <div className="corner">
            <Flags lang={lang} onChange={setLang} />
          </div>
          <h1>
            <a href="#practice">unicodemaxxer</a>
          </h1>
          <p className="tagline">{t.tagline}</p>
          <nav>
            {(Object.keys(PAGES) as PageId[]).map((id) =>
              id === page ? (
                <b key={id}>{t.nav[id]}</b>
              ) : (
                <a key={id} href={'#' + id}>
                  {t.nav[id]}
                </a>
              ),
            )}
          </nav>
        </header>

        <main>{PAGES[page]}</main>

        <footer>
          {t.madeBy}{' '}
          <a href="https://www.linkedin.com/in/magnus-lundtoft-jensen/" target="_blank" rel="noopener noreferrer">
            magnus
          </a>{' '}
          &amp;{' '}
          <a href="https://www.linkedin.com/in/grzegorz-robaczyk/" target="_blank" rel="noopener noreferrer">
            grzegorz
          </a>{' '}
          {t.betweenLectures}
        </footer>
      </div>
    </LangContext.Provider>
  )
}
