import { Fragment, useEffect, useState } from 'react'
import { Practice } from './pages/Practice'
import { Race } from './pages/Race'
import { CheatSheet } from './pages/CheatSheet'
import { Bests } from './pages/Bests'
import { Convert } from './pages/Convert'
import { Flags } from './components/Flags'
import { ThemeToggle } from './components/ThemeToggle'
import { Guard } from './components/Guard'
import { LangContext, LANGS, STRINGS, type Lang } from './lib/i18n'
import { APP_PATHS, SUBJECT_PATHS, SYMBOL_PATHS, whereAmI } from './lib/site'
import { store } from './lib/util'
import { SUBJECTS } from './data/formulas'

const PAGES = {
  practice: <Practice />,
  race: <Race />,
  bests: <Bests />,
  help: <CheatSheet />,
  convert: <Convert />,
}
type PageId = keyof typeof PAGES
// the converter is not in the menu: it has its own address, linked from "how to type"
const MENU: Exclude<PageId, 'convert'>[] = ['practice', 'race', 'bests', 'help']

// the address says which page and language to open (/saadan-skriver-du/, /en/ …)
const HERE = whereAmI(location.pathname)

function pageFromHash(): PageId {
  // #practice/makro: the part after the slash picks the subject (see Practice)
  const h = location.hash.slice(1).split('/')[0]
  // own keys only: #toString or #constructor must not count as a page
  if (Object.prototype.hasOwnProperty.call(PAGES, h)) return h as PageId
  return h || HERE.page === 'home' ? 'practice' : HERE.page === 'convert' ? 'convert' : 'help'
}

// Danish, or English on an address under /en/, unless you picked one with the
// flags. Only a click on a flag is saved ('language'); the old 'lang' key was saved on every visit, so it says
// nothing about a choice and is ignored.
function savedLang(): Lang {
  const l = store.get<string>('language', HERE.lang)
  return (LANGS as string[]).includes(l) ? (l as Lang) : HERE.lang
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
            {MENU.map((id) =>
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
          <p className="more">
            {t.formulas}:{' '}
            {SUBJECTS.map((s) => (
              <Fragment key={s}>
                <a href={HERE.root + SUBJECT_PATHS[lang][s]}>{t.subjectShort[s]}</a> ·{' '}
              </Fragment>
            ))}
            <a href={HERE.root + SYMBOL_PATHS[lang]}>{t.symbols}</a> · <a href={HERE.root + APP_PATHS[lang].convert}>{t.convertTitle}</a>
          </p>
        </footer>
      </div>
    </LangContext.Provider>
  )
}
