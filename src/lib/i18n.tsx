// English and Danish. Every string the site shows lives here, so both
// languages always have the same things. Add a key to `en` and TypeScript
// will make you add it to `da` too.
//
// Formula names are not here: the Danish ones are in src/data/bank/da.txt.

import { createContext, useContext } from 'react'
import type { Formula, Level, Subject } from '../data/formulas'
import type { Format } from './format'

export type Lang = 'en' | 'da'
export const LANGS: Lang[] = ['en', 'da']

const en = {
  langName: 'English',
  tagline: 'get fast at typing equations in word and latex',
  phoneNotice: 'made for a computer with a keyboard – open it on a pc to practise',
  toDark: 'dark theme',
  toLight: 'light theme',
  crashed: 'something went wrong on this page.',
  reload: 'reload',
  nav: { practice: 'practice', race: 'race', help: 'how to type', bests: 'your bests' },
  // footer: "made by magnus & grzegorz between lectures", the names link to LinkedIn
  madeBy: 'made by',
  betweenLectures: 'between lectures',

  // settings
  subject: 'subject',
  level: 'level',
  time: 'time',
  subjectShort: { stats: 'stats', micro: 'micro', macro: 'macro' } as Record<Subject, string>,
  subjectLong: { stats: 'statistics', micro: 'microeconomics', macro: 'macroeconomics' } as Record<Subject, string>,
  levels: { 1: 'basic', 2: 'mid', 3: 'maxx' } as Record<Level, string>,
  format: 'format',
  formats: { word: 'unicode', latex: 'latex' } as Record<Format, string>,
  seconds: (s: number) => `${s}s`,
  zen: 'flow-state',
  firstTo12: 'first to 12', // the untimed race
  gradeUp: (g: string) => `up to ${g}`, // floats up in a race when you reach a higher grade

  // one round
  left: 'left',
  solved: 'solved',
  pts: 'pts',
  placeholder: 'type it like you would in word …',
  placeholderTex: 'type it like you would in latex …',
  // what LaTeX would complain about, under the answer
  texUnknown: (c: string) => `latex knows no ${c}`,
  texMissingArg: (c: string) => `${c} needs { } around what comes next`,
  texMisplaced: (c: string) => (c === '\\over' ? 'only one \\over in each { }' : c === '$' ? 'no $ needed: this is math already' : `${c} needs a backslash: \\${c}`),
  texProblem: {
    doubleSup: 'two ^ on the same base',
    doubleSub: 'two _ on the same base',
    extraBrace: 'one } too many',
    left: '\\left and \\right go in pairs',
  },
  texComment: '% starts a comment – write \\%',
  yourAnswer: 'your answer',
  stuck: 'stuck? the hard part is typed',
  noPoints: '(no points for this one)',
  skip: 'skip',
  showAnswer: 'show answer',
  hideAnswer: 'hide answer',
  restart: 'restart',
  stop: 'stop',

  // practice result
  newBest: 'new best',
  resultLine: (solved: number, skipped: number, perMin: number | null) =>
    `${solved} solved · ${skipped} skipped` + (perMin === null ? '' : ` · ${perMin.toFixed(1)} notations/min`),
  again: 'again',
  copyResult: 'copy result',
  copied: 'copied',
  // what "copy result" puts on the clipboard, for a group chat
  share: (points: number, what: string, time: string, url: string) => `${points} pts on unicodemaxxer (${what}, ${time}) – can you beat it? ${url}`,

  // how to type
  helpTitle: { word: 'how to type it in word', latex: 'how to type it in latex' } as Record<Format, string>,
  helpLead: {
    word: 'In Word, Alt+= starts an equation. Press space to finish a notation.',
    latex: 'In LaTeX, an equation goes between $ and $. Commands start with \\ and take one symbol, or everything in { }.',
  } as Record<Format, string>,
  // latex to word (its own address, linked from "how to type")
  convertTitle: 'latex to word',
  convertLead: 'Paste a formula and get it in the other format. Everything stays in your browser.',
  convertFrom: 'from',
  convertWay: { word: 'word to latex', latex: 'latex to word' } as Record<Format, string>,
  convertPasteTex: 'paste latex here …',
  convertPasteWord: 'paste what you type in word here …',
  copyWord: 'copy for word',
  copyTex: 'copy latex',
  copyEquation: 'copy as a ready-made equation',
  convertHowWord: 'In Word: Alt+=, paste, and choose convert → professional. The ready-made equation is pasted as text only (Ctrl+Shift+V).',
  convertHowEquation: 'The ready-made equation is pasted into Word as text only (Ctrl+Shift+V).',
  formulas: 'formulas',
  symbols: 'symbols',
  nothingNew: 'nothing new here – what you know from the level above is enough',

  // your bests
  bestsTitle: 'your bests',
  bestsHint: 'Saved in this browser only. Beat your own numbers.',
  bestsNone: 'Nothing yet. Go play a round.',
  bestTitle: (solved: number, date: string) => `${solved} solved, ${date}`,

  // race
  raceTitle: 'race',
  raceIntro: (max: number) => `Up to ${max} players. First to 12 wins.`,
  yourName: 'your name',
  makeRoom: 'make a room',
  or: 'or',
  code: '0000',
  join: 'join',
  connecting: 'connecting…',
  room: 'room',
  sendCode: 'send this code to the others, or',
  copyLink: 'copy a link',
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
  errCode: 'room codes are 4 digits',
  errServer: "couldn't reach the race server – check your internet and try again",
  errFull: (code: string, max: number) => `room ${code} is full (${max} players)`,
  errBusy: (code: string) => `room ${code} is racing right now – join when they're done`,
  errNoRoom: (code: string) => `no room called ${code}`,
  errHostLeft: 'the host left the room',
  errLost: 'lost the connection to the host',
}

export type Strings = typeof en

const da: Strings = {
  langName: 'Dansk',
  tagline: 'bliv hurtig til at skrive ligninger i word og latex',
  phoneNotice: 'lavet til en computer med tastatur – åbn den på en pc for at øve',
  toDark: 'mørkt tema',
  toLight: 'lyst tema',
  crashed: 'noget gik galt på siden.',
  reload: 'genindlæs',
  nav: { practice: 'øv', race: 'kapløb', help: 'sådan skriver du', bests: 'dine rekorder' },
  madeBy: 'lavet af',
  betweenLectures: 'mellem forelæsningerne',

  subject: 'fag',
  level: 'niveau',
  time: 'tid',
  subjectShort: { stats: 'stat', micro: 'mikro', macro: 'makro' },
  subjectLong: { stats: 'statistik', micro: 'mikroøkonomi', macro: 'makroøkonomi' },
  levels: { 1: 'basic', 2: 'mid', 3: 'maxx' },
  format: 'format',
  formats: { word: 'unicode', latex: 'latex' },
  seconds: (s: number) => `${s}s`,
  zen: 'flow-state',
  firstTo12: 'først til 12',
  gradeUp: (g: string) => `op til ${g}`,

  left: 'tilbage',
  solved: 'løst',
  pts: 'point',
  placeholder: 'skriv den, som du ville i word …',
  placeholderTex: 'skriv den, som du ville i latex …',
  texUnknown: (c) => `latex kender ikke ${c}`,
  texMissingArg: (c) => `${c} skal have { } om det næste`,
  texMisplaced: (c) => (c === '\\over' ? 'kun én \\over i hver { }' : c === '$' ? 'ingen $ her: det er allerede matematik' : `${c} skal have en backslash: \\${c}`),
  texProblem: {
    doubleSup: 'to ^ på det samme',
    doubleSub: 'to _ på det samme',
    extraBrace: 'der er en } for meget',
    left: '\\left og \\right skal følges ad',
  },
  texComment: '% starter en kommentar – skriv \\%',
  yourAnswer: 'dit svar',
  stuck: 'sidder du fast? det svære stykke skrives',
  noPoints: '(ingen point for denne)',
  skip: 'spring over',
  showAnswer: 'vis svar',
  hideAnswer: 'skjul svar',
  restart: 'forfra',
  stop: 'stop',

  newBest: 'ny rekord',
  resultLine: (solved, skipped, perMin) =>
    `${solved} løst · ${skipped} sprunget over` + (perMin === null ? '' : ` · ${perMin.toFixed(1).replace('.', ',')} notationer/min`),
  again: 'igen',
  copyResult: 'kopiér resultat',
  copied: 'kopieret',
  share: (points, what, time, url) => `${points} point på unicodemaxxer (${what}, ${time}) – kan du slå det? ${url}`,

  helpTitle: { word: 'sådan skriver du det i word', latex: 'sådan skriver du det i latex' },
  helpLead: {
    word: 'I Word starter Alt+= en ligning. Tryk mellemrum for at færdiggøre notation.',
    latex: 'I LaTeX står en ligning mellem $ og $. Kommandoer starter med \\ og gælder ét tegn eller alt i { }.',
  },
  convertTitle: 'latex til word',
  convertLead: 'Sæt en formel ind, og få den i det andet format. Alt bliver i din browser.',
  convertFrom: 'fra',
  convertWay: { word: 'word til latex', latex: 'latex til word' },
  convertPasteTex: 'sæt latex ind her …',
  convertPasteWord: 'sæt det, du skriver i word, ind her …',
  copyWord: 'kopiér til word',
  copyTex: 'kopiér latex',
  copyEquation: 'kopiér som færdig ligning',
  convertHowWord: 'I Word: Alt+=, sæt ind, og vælg konvertér → professionel. Den færdige ligning sættes ind som ren tekst (Ctrl+Shift+V).',
  convertHowEquation: 'Den færdige ligning sættes ind i Word som ren tekst (Ctrl+Shift+V).',
  formulas: 'formler',
  symbols: 'tegn',
  nothingNew: 'intet nyt her – det fra niveauet over er nok',

  bestsTitle: 'dine rekorder',
  bestsHint: 'Gemmes kun i denne browser. Slå dine egne tal.',
  bestsNone: 'Ingenting endnu. Tag en runde.',
  bestTitle: (solved, date) => `${solved} løst, ${date}`,

  raceTitle: 'kapløb',
  raceIntro: (max) => `Op til ${max} spillere. Først til 12 vinder.`,
  yourName: 'dit navn',
  makeRoom: 'lav et rum',
  or: 'eller',
  code: '0000',
  join: 'deltag',
  connecting: 'forbinder…',
  room: 'rum',
  sendCode: 'send koden til de andre, eller',
  copyLink: 'kopiér et link',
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
  errCode: 'rumkoder er 4 cifre',
  errServer: 'kunne ikke nå kapløbsserveren – tjek dit internet og prøv igen',
  errFull: (code, max) => `rum ${code} er fuldt (${max} spillere)`,
  errBusy: (code) => `rum ${code} er midt i et kapløb – deltag, når de er færdige`,
  errNoRoom: (code) => `der er intet rum, der hedder ${code}`,
  errHostLeft: 'værten forlod rummet',
  errLost: 'mistede forbindelsen til værten',
}

export const STRINGS: Record<Lang, Strings> = { en, da }

export const LangContext = createContext<Lang>('da')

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
