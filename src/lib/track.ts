// Anonymous usage events, counted by GoatCounter (no cookies, no IDs, nothing
// about the person). Each event is just a path that gets +1 on the dashboard
// at magnuslundtoft.goatcounter.com, under "events".
//
//   round-start/<subject>/<level>/<time>    someone started typing in practice
//   round-finish/<subject>/<level>/<time>   …and played the round to the end
//                                           (/latex at the end of any of these: typed as LaTeX)
//   skip/<subject>/<formula name>           a formula was skipped (too hard or wrong?)
//   race-create, race-join                  a race room was made / joined
//   race-start/<subject>/<level>            the host started a race
//   return/within-7-days, return/later      a player came back on another day
//
// GoatCounter ignores localhost, so nothing is counted while developing.

import type { Formula, Level, Subject } from '../data/formulas'
import type { Format } from './format'
import { store } from './util'

declare global {
  interface Window {
    goatcounter?: { count?: (o: { path: string; title?: string; event?: boolean }) => void }
  }
}

export function track(path: string, title = '') {
  try {
    window.goatcounter?.count?.({ path, title: title || path, event: true })
  } catch {
    /* analytics must never break the game */
  }
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9æøå]+/g, '-').replace(/^-|-$/g, '')

const suffix = (format: Format) => (format === 'latex' ? '/latex' : '')

export function roundKey(subject: Subject, level: Level, duration: number, format: Format = 'word') {
  return `${subject}/${level}/${duration || 'zen'}` + suffix(format)
}

export function trackSkip(f: Formula, format: Format = 'word') {
  track(`skip/${f.subject}/${slug(f.name)}${suffix(format)}`, `${f.name}: ${f.src}`)
}

/**
 * Once per day, when someone starts playing: did they play before, and how
 * long ago? Only the date of the last day played is kept in this browser
 * (never sent anywhere); the event itself carries nothing but "came back".
 */
export function trackReturn(now = new Date()) {
  const today = now.toISOString().slice(0, 10)
  const last = store.get<string>('lastPlayed', '')
  if (last === today) return
  store.set('lastPlayed', today)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(last)) return
  const days = (Date.parse(today) - Date.parse(last)) / 86_400_000
  if (days > 0) track(days <= 7 ? 'return/within-7-days' : 'return/later')
}
