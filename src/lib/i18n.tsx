// English and Danish. Every string the site shows lives here, so both
// languages always have the same things. Add a key to `en` and TypeScript
// will make you add it to `da` too.
//
// Formula names are not here: the Danish ones are in src/data/bank/da.txt.

import { createContext, useContext } from 'react'
import type { Formula, Level, Subject } from '../data/formulas'

export type Lang = 'en' | 'da'
export const LANGS: Lang[] = ['en', 'da']

const en = {
  langName: 'English',
  tagline: 'get fast at typing equations in word',
  nav: { practice: 'practice', race: 'race', help: 'how to type', bests: 'your bests' },
  footer: 'made by magnus & grzegorz between lectures',
  source: 'source',

  // settings
  subject: 'subject',
  level: 'level',
  time: 'time',
  subjectShort: { stats: 'stats', micro: 'micro', macro: 'macro' } as Record<Subject, string>,
  subjectLong: { stats: 'statistics', micro: 'microeconomics', macro: 'macroeconomics' } as Record<Subject, string>,
  levels: { 1: 'basic', 2: 'mid', 3: 'exam' } as Record<Level, string>,
  seconds: (s: number) => `${s}s`,
  zen: 'zen',

  // one round
  left: 'left',
  solved: 'solved',
  pts: 'pts',
  placeholder: 'type it like you would in word …',
  yourAnswer: 'your answer',
  stuck: 'stuck? the hard part is typed',
  noPoints: '(no points for this one)',
  skip: 'skip',
  showAnswer: 'show answer',
  restart: 'restart',
  stop: 'stop',

  // practice result
  newBest: 'new best',
  resultLine: (solved: number, skipped: number, cpm: number) => `${solved} solved · ${skipped} skipped · ${cpm} chars/min`,
  again: 'again',

  // how to type
  helpTitle: 'how to type it in word',
  helpLead: 'In Word, Alt+= starts an equation. Type the left column; Word builds it up when you press space.',

  // your bests
  bestsTitle: 'your bests',
  bestsHint: 'Saved in this browser only. Beat your own numbers.',
  bestsNone: 'Nothing yet. Go play a round.',
  bestTitle: (solved: number, cpm: number, date: string) => `${solved} solved, ${cpm} chars/min, ${date}`,

  // race
  raceTitle: 'race',
  raceIntro: (max: number) =>
    `2 to ${max} players, same formulas, same clock. Climb from −3 to 12 – every bit you get right takes you up. First to 12 wins; otherwise the highest when time runs out. Make a room and send the code to your friends.`,
  yourName: 'your name',
  makeRoom: 'make a room',
  or: 'or',
  code: 'CODE',
  join: 'join',
  connecting: 'connecting…',
  room: 'room',
  sendCode: 'send this code to the others',
  inTheRoom: 'in the room',
  waitingJoin: 'waiting for someone to join…',
  start: 'start',
  waitingStart: (host: string) => `waiting for ${host} to start…`,
  leave: 'leave',
  theHost: 'the host',
  youWon: 'congrats, you won.',
  congrats: (name: string) => `congrats, ${name}.`,
  reachedTop: (name: string) => `${name} reached 12 first.`,
  timeRanOut: 'time ran out – highest on the ladder wins.',
  newGame: 'new game',
  waitingNewGame: (host: string) => `waiting for ${host} to start a new game…`,
  waitingResult: 'time! waiting for the result…',
  gone: 'left',
  errName: 'pick a name first',
  errCode: 'room codes are 4 letters',
  errServer: "couldn't reach the matchmaking server, check your internet and try again",
  errConnection: (type: string) => `connection problem: ${type}`,
  errFull: (code: string, max: number) => `room ${code} is full (${max} players)`,
  errBusy: (code: string) => `room ${code} is racing right now – join when they're done`,
  errNoRoom: (code: string) => `no room called ${code}`,
  errHostLeft: 'the host left the room',
  errLost: 'lost the connection to the host',
}

export type Strings = typeof en

const da: Strings = {
  langName: 'Dansk',
  tagline: 'bliv hurtig til at skrive ligninger i word',
  nav: { practice: 'øv', race: 'kapløb', help: 'sådan skriver du', bests: 'dine rekorder' },
  footer: 'lavet af magnus & grzegorz mellem forelæsningerne',
  source: 'kildekode',

  subject: 'fag',
  level: 'niveau',
  time: 'tid',
  subjectShort: { stats: 'statistik', micro: 'mikro', macro: 'makro' },
  subjectLong: { stats: 'statistik', micro: 'mikroøkonomi', macro: 'makroøkonomi' },
  levels: { 1: 'basis', 2: 'mellem', 3: 'eksamen' },
  seconds: (s: number) => `${s}s`,
  zen: 'zen',

  left: 'tilbage',
  solved: 'løst',
  pts: 'point',
  placeholder: 'skriv den, som du ville i word …',
  yourAnswer: 'dit svar',
  stuck: 'sidder du fast? det svære stykke skrives',
  noPoints: '(ingen point for denne)',
  skip: 'spring over',
  showAnswer: 'vis svar',
  restart: 'forfra',
  stop: 'stop',

  newBest: 'ny rekord',
  resultLine: (solved, skipped, cpm) => `${solved} løst · ${skipped} sprunget over · ${cpm} tegn/min`,
  again: 'igen',

  helpTitle: 'sådan skriver du det i word',
  helpLead: 'I Word starter Alt+= en ligning. Skriv venstre kolonne; Word bygger den op, når du trykker mellemrum.',

  bestsTitle: 'dine rekorder',
  bestsHint: 'Gemmes kun i denne browser. Slå dine egne tal.',
  bestsNone: 'Ingenting endnu. Tag en runde.',
  bestTitle: (solved, cpm, date) => `${solved} løst, ${cpm} tegn/min, ${date}`,

  raceTitle: 'kapløb',
  raceIntro: (max) =>
    `2 til ${max} spillere, samme formler, samme ur. Klatr fra −3 til 12 – hver bid du skriver rigtigt, bringer dig op. Først til 12 vinder; ellers vinder den højeste, når tiden løber ud. Lav et rum og send koden til dine venner.`,
  yourName: 'dit navn',
  makeRoom: 'lav et rum',
  or: 'eller',
  code: 'KODE',
  join: 'deltag',
  connecting: 'forbinder…',
  room: 'rum',
  sendCode: 'send koden til de andre',
  inTheRoom: 'i rummet',
  waitingJoin: 'venter på, at nogen deltager…',
  start: 'start',
  waitingStart: (host) => `venter på, at ${host} starter…`,
  leave: 'forlad',
  theHost: 'værten',
  youWon: 'tillykke, du vandt.',
  congrats: (name) => `tillykke, ${name}.`,
  reachedTop: (name) => `${name} nåede 12 først.`,
  timeRanOut: 'tiden løb ud – den højeste på stigen vinder.',
  newGame: 'nyt spil',
  waitingNewGame: (host) => `venter på, at ${host} starter et nyt spil…`,
  waitingResult: 'tiden er gået! venter på resultatet…',
  gone: 'gået',
  errName: 'vælg et navn først',
  errCode: 'rumkoder er 4 bogstaver',
  errServer: 'kunne ikke nå forbindelsesserveren – tjek dit internet og prøv igen',
  errConnection: (type) => `forbindelsesproblem: ${type}`,
  errFull: (code, max) => `rum ${code} er fuldt (${max} spillere)`,
  errBusy: (code) => `rum ${code} er midt i et kapløb – deltag, når de er færdige`,
  errNoRoom: (code) => `der er intet rum, der hedder ${code}`,
  errHostLeft: 'værten forlod rummet',
  errLost: 'mistede forbindelsen til værten',
}

export const STRINGS: Record<Lang, Strings> = { en, da }

export const LangContext = createContext<Lang>('en')

/** The strings for the language the visitor picked. */
export function useT(): Strings {
  return STRINGS[useContext(LangContext)]
}

export function useLang(): Lang {
  return useContext(LangContext)
}

export function formulaName(f: Formula, lang: Lang) {
  return lang === 'da' ? f.da : f.name
}
