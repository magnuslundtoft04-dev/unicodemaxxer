// Language switch: two small flags, drawn as SVG (no emoji, no images).

import { LANGS, STRINGS, type Lang } from '../lib/i18n'

function UnionJack() {
  return (
    <svg viewBox="0 0 60 30" aria-hidden="true">
      <clipPath id="uj-s">
        <rect width="60" height="30" />
      </clipPath>
      <clipPath id="uj-t">
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <g clipPath="url(#uj-s)">
        <rect width="60" height="30" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#uj-t)" stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  )
}

function Dannebrog() {
  return (
    <svg viewBox="0 0 37 28" preserveAspectRatio="none" aria-hidden="true">
      <rect width="37" height="28" fill="#C8102E" />
      <rect x="12" width="4" height="28" fill="#fff" />
      <rect y="12" width="37" height="4" fill="#fff" />
    </svg>
  )
}

const FLAG: Record<Lang, typeof UnionJack> = { en: UnionJack, da: Dannebrog }

export function Flags({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <span className="flags">
      {LANGS.map((l) => {
        const Flag = FLAG[l]
        return (
          <button
            key={l}
            type="button"
            className={'flag' + (l === lang ? ' on' : '')}
            aria-pressed={l === lang}
            aria-label={STRINGS[l].langName}
            title={STRINGS[l].langName}
            lang={l}
            onClick={() => onChange(l)}
          >
            <Flag />
          </button>
        )
      })}
    </span>
  )
}
