import { useEffect, useState } from 'react'
import { Practice } from './pages/Practice'
import { Race } from './pages/Race'
import { CheatSheet } from './pages/CheatSheet'
import { Bests } from './pages/Bests'
import { Flags } from './components/Flags'
import { ThemeToggle } from './components/ThemeToggle'
import { Guard } from './components/Guard'
import { LangContext, LANGS, STRINGS, type Lang } from './lib/i18n'
import { store } from './lib/util'

const PAGES = {
  practice: <Practice />,
  race: <Race />,
  bests: <Bests />,
  help: <CheatSheet />,
}
type PageId = keyof typeof PAGES

function pageFromHash(): PageId {
  // #practice/makro: the part after the slash picks the subject (see Practice)
  const h = location.hash.slice(1).split('/')[0]
  // own keys only: #toString or #constructor must not count as a page
  if (Object.prototype.hasOwnProperty.call(PAGES, h)) return h as PageId
  // /saadan-skriver-du/ (the address search engines know the help page by, see vite.config.ts)
  return !h && /\/saadan-skriver-du\/?$/.test(location.pathname) ? 'help' : 'practice'
}

// Danish unless you picked English with the flag. Only a click on a flag is
// saved ('language'); the old 'lang' key was saved on every visit, so it says
// nothing about a choice and is ignored.
function savedLang(): Lang {
  const l = store.get<string>('language', 'da')
  return (LANGS as string[]).includes(l) ? (l as Lang) : 'da'
}

function pickLang(l: Lang, set: (l: Lang) => void) {
  store.set('language', l)
  set(l)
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
            <Flags lang={lang} onChange={(l) => pickLang(l, setLang)} />
          </div>
          <h1>
            <a href="#practice">unicodemaxxer</a>
          </h1>
          <p className="tagline">{t.tagline}</p>
          {/* phones: Word's equation editor is a pc thing, so say so (shown by CSS on touch screens only) */}
          <p className="phone-notice">{t.phoneNotice}</p>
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

        <main>
          <Guard page={page} message={t.crashed} reload={t.reload}>
            {PAGES[page]}
          </Guard>
        </main>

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
