# unicodemaxxer – notes for Claude

Read this first. Both Magnus and Grzegorz work on this repo with their own Claude
Code. This file is how your two Claudes stay on the same page.

## What it is

A typing-practice site for **Word's equation format** (UnicodeMath / "linear
format"): you see a rendered formula, you type it the way you'd type it in Word
(`x\bar=1/n \sum_(i=1)^n x_i`), it checks the result and moves on. Word's format
("unicode") is the default; the last setting, format, switches to **LaTeX**.
Built for HA students at CBS: only formulas from **statistics, microeconomics
and macroeconomics**, each in three levels (basic / mid / maxx).

The humans speak Danish. Answer them in Danish; code, comments and commit
messages in English.

## Non-negotiables

1. **It must not look AI-made.** No gradients, glassmorphism, rounded cards,
   drop shadows, emoji, icon packs (lucide etc.), Tailwind default look, Inter,
   purple, "hero sections", or marketing copy. The look is "a Word document":
   off-white page (#f8f6f1; always starts light, dark only if picked with the moon/sun switch – remembered in umx:theme; the system setting is not followed), Source Serif 4
   (Cambria as fallback; self-hosted, `src/fonts.css`), lowercase. Centred and widening down the page:
   title, menu, settings, formula, answer line widest. The only colours are
   link blue and the levels: basic green, mid yellow, maxx red. If unsure,
   make it plainer.
2. **Simple.** One thing on screen at a time. Don't add features nobody asked for.
3. **Own thing.** Inspired by typing sites, but not a copy of any of them.
4. **Formulas stay on-syllabus.** No random proofs or matrices nobody uses.
5. **Accept what Word accepts.** If it builds up correctly in Word, it should
   count as correct here.

## Stack

- Vite + React + TypeScript, plain CSS (`src/styles.css`). No UI library.
- Our own UnicodeMath parser in `src/umath/` – renders to native MathML.
- Race messages go through a free public MQTT broker over a secure websocket
  (`src/lib/room.ts`, broker list with fallbacks). No backend of our own.
- `index.html` has a Content-Security-Policy: only our own scripts, Google
  Fonts, and connections to the three brokers. **Adding a broker or any other
  outside host means adding it there too.** `public/404.html` sends unknown
  addresses back to the start page.
- Hosted on GitHub Pages, deployed automatically on every push to `main`
  (`.github/workflows/deploy.yml`). The site lives at **unicodemaxxer.com**
  (`public/CNAME`; DNS A/AAAA records for the apex and a CNAME for `www` point
  at GitHub Pages; the domain is also set under Settings → Pages). It still
  answers on magnuslundtoft04-dev.github.io/unicodemaxxer until the domain is
  connected – asset paths are relative (`base: './'`), so both work.

```
npm install
npm run dev      # local dev server
npm test         # parser + formula bank tests – must pass before pushing
npm run build    # type-check + production build
npm run images   # a picture of every formula in dist/billeder/ (CI runs it before every deploy)
npm run e2e      # browser smoke test on dist/ (every page, both languages,
                 # three formulas typed) – CI runs it before every deploy
```

## Map

| path | what |
|---|---|
| `src/umath/parse.ts` | Word linear format → tree. Tolerant of half-typed input. |
| `src/umath/render.ts` | tree → MathML. Roots are not `<msqrt>`: the sign is a stretched SVG background and the bar a border (`.rt` in styles.css), because the browser's own radical glitched with Cambria Math. An invisible zero-width `(` inside keeps √n as tall as a bracket, like Word's sign. |
| `src/umath/word.ts` | replays typing key by key like Word (autobuildup) – what the field shows, and the final equation |
| `src/umath/compare.ts` | canonical form + `matches()` – decides right/wrong |
| `src/umath/latex.ts` | LaTeX source → the same tree (`parseLatex`), what LaTeX would complain about, and tree → LaTeX (`toLatex`) |
| `src/umath/texRender.ts` | tree → MathML set the way TeX sets it (its spacing table, Latin Modern Math) |
| `src/umath/convert.ts` | tree → Word's format, and LaTeX ↔ Word for the converter page |
| `src/lib/format.ts` | `Format = 'word' \| 'latex'`, and which text, target and check go with it |
| `src/components/TexField.tsx` | the answer field for LaTeX: a plain text box with the result under it |
| `src/umath/controlWords.ts` | `\alpha` → α etc. Add control words here. |
| `src/data/bank/*.txt` | **the formula bank** – one text file per subject, `name: formula` per line. Add formulas here. |
| `src/data/bank/da.txt` | Danish name for every formula (`english name: dansk navn`) |
| `src/data/formulas.ts` | reads the bank files, sets levels automatically |
| `src/data/cheatsheet.ts` | the "how to type" table: what you type, a note (en/da) and `when`, a pattern that finds it in the bank. The page shows a subject's notations under basic / mid / maxx, at the first level a formula needs them. A test rejects rows no formula uses. |
| `src/lib/i18n.tsx` | **every text on the site**, in English and Danish. Add new text here, never inline. |
| `src/components/Run.tsx` | one round of typing (used by practice and race) |
| `src/lib/track.ts` | anonymous usage events to GoatCounter (round start/finish per subject/level/time, skipped formulas, race create/join/start, returning players). No cookies, no IDs; only `umx:lastPlayed` (a date) stays in the browser. Dashboard: magnuslundtoft.goatcounter.com → events. |
| `src/components/Ruler.tsx` | race view: the Word ruler −3 → 12 with a figure per player |
| `src/components/Ladder.tsx` | the figures (`Person`, `Standing`, outfits), the spring (`useGlide`) and the podium |
| `src/pages/*` | practice, race, how-to-type, your bests |
| `index.html` head, `public/robots.txt`, `public/og.png` | search engines and link previews: Danish description, canonical, Open Graph, JSON-LD. Nothing on the page itself. |
| `src/lib/site.ts` | **every address of the site**, da at the root and en under `/en/`, and the links `#practice/<subject or formula>/<format>` |
| `src/data/symbols.ts`, `src/data/legend.ts` | the symbols with their own page (x-bar, sigma …), and what the letters in a formula stand for |
| `src/seo/pages.ts` + `src/seo/text.ts` + `scripts/seo-pages.mjs` | after `vite build`: static pages for search engines, in Danish and English – one per formula, subject and symbol, with what you type in Word and LaTeX and copy buttons – and `sitemap.xml` with `lastmod` from git (so the deploy checks out the whole history). The app's own addresses (`/`, `/saadan-skriver-du/`, `/latex/`, `/latex-til-word/` and the same under `/en/`) get plain HTML inside `#root`, hidden while the app loads and replaced by it. New bank formulas get pages and a picture automatically; a test checks that every link leads somewhere. `public/llms.txt` describes the site for AI search. |
| `src/pages/Convert.tsx` | LaTeX ↔ Word converter, at `/latex-til-word/`; not in the menu, only in the footer |
| `scripts/formula-images.mjs` | the picture of each formula that link previews show |
| `scripts/indexnow.mjs` | after a deploy: tells Bing and the others in IndexNow which pages changed (key file in `public/`) |

## How matching works

The answer field behaves like a Word equation. `src/umath/word.ts` handles
each keystroke with Word's autobuildup rules (written up at the top of the
file): `1/n` stays as typed until space or an operator (`= + − )` …),
`\sqrt` stays text until it's finished, the space that builds something is
eaten. An accent needs two spaces, like Word: `x\bar` + space turns into the
bar beside the x (not built, not done), the second space (or an operator,
a closing bracket, Enter) puts it over the x; a built accent is marked by `BB`
and its letter sits in a box (`SO x SC ̄ BB`). Word drops a typed space
next to `= + − < …` (it spaces them itself): `a + b` ends up as `a+b`; a
second space stays. `,` or `.` between or before digits is part of the
number (`10,100` is one number, so `K/N,1` has `N,1` under the bar – write
`K/N, 1`).

Once something is built, its parts are **boxes** (numerator, denominator,
subscript, root, the letter under an accent …) that you can click or arrow
into, and what you type stays in the box – like Word. The boxes live in the
field's text as two invisible characters, `SO`/`SC` in `parse.ts`. A
`/ _ ^ √` followed by a box is built; without one it is still the character
you typed. Every rendered symbol carries `data-a`/`data-b` (its position in
that text), which `src/components/caret.ts` uses to draw the caret and turn
clicks into a position.

Deleting works like Word (Murray Sargent: "The math object is also selected
if you type Delete at the start of the object or Backspace at the end the
object. A second Delete or Backspace then deletes the object."): Backspace
right after a built object (fraction, script, root, accent, n-ary, built
brackets) or Delete right before it **selects** the whole object; the next
press deletes it. The same at the edge of a box (Backspace at its start,
Delete at its end), since the key would hit the object's delimiter. An
emptied box shows ⬚, and ⬚ can't be deleted on its own – only with its
object. `objectSpans()` in `word.ts` finds the objects. A selection that
crosses an object's delimiter (Shift+arrows, dragging) grows to the whole
object (`extendSelection()`); Shift+→ back takes it off again.
↑/↓ (`moveVertical()`): numerator ↔ denominator (keeping the place), lower ↔
upper limit, and in a script from the base ↑ into the superscript / ↓ into
the subscript; ↑ from the subscript and ↓ from the superscript go to the end
of the base, also in x_i^2. `1/ `, `x_ `, `x^ `, `√ ` build at once with ⬚
and the caret AFTER the object (← steps into the box), so `a / b` is not a
over b in Word. Typed empty brackets are an empty box: `\sqrt() `, `1/() `
build with ⬚.
Right after a built object (x_1, a fraction …) the caret is drawn after all
of it, as tall as the base – a normal caret on the line, not a small one in
the subscript – and a click to the right of an object puts it there
(`caret.ts`); otherwise `b_1` + `-\beta_1` would end up in the subscript.
A third marker, `BB`, goes after a closing bracket once Word has built it, so
only the first space after `)` is eaten. Spaces Word keeps are shown (thin
space, like Word) and can be selected and deleted. Selection works with the
mouse, Shift+arrows, Ctrl+A and double-click (a word or number). Ctrl+Z /
Ctrl+Y undo and redo; the first Ctrl+Z after a build-up gives back the
typed text, like Word.

Multiplication is written `*` in the formula bank (shown as ∗, like Word);
`\cdot` and `·` are accepted as the same when you type.

**Word is the reference, nothing extra.** Rules come from Word's math engine
(Murray Sargent's UnicodeMathML grammar and its reference tests). The
"Word's own reference cases" block in `umath.test.ts` is taken from those
tests – if you change behaviour, check it against that, not against taste.
The "Word test report" block is what Word itself did, key by key, on
Gregers' PC (Microsoft 365, 2026-12-01; the report is `word-report.md` in
his Documents) – it wins over everything else.
Deliberately NOT like Word: \cdot / * / \times and \phi / \varphi count as
the same (Word stores different characters): a tiny difference in a glyph
should not fail an answer. (\epsilon and \varepsilon do NOT count as the
same – Magnus wants the one the formula shows.)

**An answer counts only when it is done:** the field must look exactly like
the target, all built up (`isDone()` in `compare.ts`). `1/n` still as text, an
unfinished `\mu` or an empty box is not done. Space/operators build like in
Word; **Enter** builds everything at once, like leaving the equation in Word.
\phi/\varphi, | and \mid count as the same (same symbol on the syllabus), and
\cdot counts as *. Look-alikes count as the same too: ∆/Δ, µ/μ, a decimal
comma and point (0,25 = 0.25), f^' and f', \overline x and x\bar (Word's
\overline goes before the letter); `/=` is ≠ like in Word. Spaces never matter
for right/wrong. \epsilon (ϵ) and \varepsilon (ε) are **different**: you type
the one the formula shows.

`canonical()` takes the finished equation (as if you pressed Enter at the end)
and turns it into a structure string (fractions, scripts, accents, roots,
n-ary). Two inputs match if their structures match – so `x_i^2` equals `x^2_i`,
`▒` after `\sum` is optional. When you change the parser, add a test in
`src/umath/umath.test.ts`; `src/data/typing.test.ts` types every formula in
the bank several ways (extra spaces, a wrong letter or operator fixed with
Backspace at every position, every box emptied and retyped, arrows through
every box, Backspace/Delete at every caret stop).

## LaTeX

The bank is written once, in Word's format; the LaTeX is made from it
(`latexOf()` in `compare.ts`). In LaTeX mode the field is plain source, as in
any editor: nothing builds up, no key is special (Enter does nothing). **LaTeX
is the reference:** an answer counts when real LaTeX (amsmath, amssymb) would
compile it *and* it comes out as the target – `isDoneLatex()`. So `x_10` is not
`x_{10}`, `\frac12` is ½, a missing `}` or an unknown command is not done, and
`\bar x`, `\overline{x}`, `\left(`, `\dfrac`, `\,` and `{…}` in odd places are
all fine. `src/umath/testdata/pdflatex.txt` holds what pdflatex said about 860
formulas, right and wrong; `latex.test.ts` checks us against it (and against
KaTeX, which is only a dev dependency). If you change the parser and disagree
with that file, the file is right.

Bests and usage events for LaTeX are kept apart (`-latex`, `/latex`). In a race
the host picks the format for everyone; progress is still measured in Word's
length (`ladderTotal`), so −3 to 12 is about the same amount of typing.

## The race

2–10 players. Messages go through a public MQTT broker (`src/lib/room.ts`),
not browser-to-browser: peer-to-peer (we used PeerJS before) got stuck on
"connecting…" between different networks (4G vs. wifi). A websocket to a
broker works wherever the site works. The broker's "last will" tells the
others at once when someone's connection dies. The host's browser is in charge: it keeps
everyone's place, ends the race and relays scores. Settings: subject, level,
60 s, 120 s or "first to 12" (no clock: the race only ends when someone
reaches 12; duration 0, the same value as flow-state in practice). Times everywhere are 60 s, 120 s and (practice
only) flow-state (untimed, called zen in the code) – 30 s is gone.

- The race is a **ruler** like the one above a Word page (`Ruler.tsx`): the
  grades −3 · 00 · 02 · 4 · 7 · 10 · 12 with a dot between each, above the
  formula. Each player is a small figure standing on it, so a figure's place
  is its grade. The figure is a flat pictogram seen from behind, everything in
  the player's colour (10 distinct colours, `COLORS` in `Ladder.tsx`), with the
  initial on the back. Outfits (`LOOKS`) are handed out at random as players
  join; the host always wears the **suit** (the classic – chalk-stripe suit in
  a deep shade of the colour, tie thrown over the shoulder, briefcase for the
  winner), hoodie with headset, climber, turtleneck. Clothes colours that
  aren't the player's are CSS variables (`--suit-tone`, `--gear` …) so both
  themes work. The figure slides right with a critically damped spring
  (`useGlide`): quick, eased, never a jump. **A solved formula is a leap**
  (`useLeap`, `hops` goes up); a leap that lands on a grade higher than any
  before is bigger. Your own stretch is drawn as ink in your colour; names sit
  on up to three rows under the ruler. On the start line everyone is fanned out
  a little so no figure hides another; in the lobby they wait spread along the
  ruler and line up at −3 when the race starts. Reaching 12: the podium shows
  at once, builds up from the floor, and the winner throws its arms up.
  Motion is quick and punchy (heartbeat, not slow motion): ease-out, respects reduced motion.
- **The reward** (`Run.tsx`, `.target-in`/`.ink`/`.pop` in styles.css): a
  solved formula settles (a small nudge), an ink line is drawn under it and a
  text floats up from its right end – `+points` in practice. In a race every
  solve gets the nudge and the line, but the pop is **`op til 7`, only when
  the formula took you to a higher grade than you were ever celebrated for**
  (`celebrated`/`gradeUp` in `Race.tsx`; the figure's big leap on the ruler
  uses the same rule). The short green flash (`.ok`: formula, root sign and
  answer line turn green for 0.34 s) comes with it, on every solve.
- Progress = weight of solved formulas (`formulaWeight` = typed length) + the
  part of the current one that's right (`partialMatch`, symbols in reading
  order) via `climbPosition()` – every right symbol moves you a little, but
  only up to 55 % of the formula's weight (`partialWeight()`); finishing it
  gives the rest as one clear leap. Typing alone never takes you over the
  next rung (just short of it, `RUNG_GAP`): a new grade is only reached by
  finishing a formula, so it always comes with the leap and the pop-up.
  Reaching 12 takes `ladderTotal()` – about
  4 / 3 / 2.5 average formulas (basic / mid / maxx) ÷ 0.7 in 60 s, ×1.75 in
  120 s. From 10 upwards the climb slows, and **12 is only reached by
  finishing a formula** – half a formula never wins.
- First to 12 wins and the race stops for everyone; otherwise the highest when
  time runs out (grade = the last rung reached – standing between 02 and 4 is 02 – and never 12 unless reached). Then a
  podium and "new game".
- The hint shows the hardest part of the formula as typed (`src/lib/hint.ts`)
  after `hintDelay()` (20 s for short formulas, +0.8 s per character over 15)
  **and** only if you haven't got any further in the formula for `HINT_STUCK`
  (8 s): the hint is for being stuck on a notation, not for typing slowly.
  No "show answer" in a race.
- Heartbeat every second both ways: a guest who goes quiet for 6 s is greyed
  out ("left") and doesn't block anything; guests are told if the host goes.
  Nobody can join a full room (10) or a race that's already running.
- Many rooms run at once (one set of topics per code). Making a room listens
  1.3 s on the code first; if a host is already talking there, another code
  is picked (`Room.host` in `room.ts`), so two rooms never share a code.
- The lobby has "copy a link": `#race/1234` opens the race page with the code
  filled in.
- Rooms are public topics on a public broker: only names and ladder places
  are sent. Anyone can publish to a room, so every incoming message goes
  through `cleanMsg()` in `Race.tsx` (types checked, numbers clamped, names cut
  to 20) and guests ignore start/scores/end that don't include them. To test without the internet, run a local MQTT broker on wss and
  point the browser's DNS for broker.emqx.io at it.

## Working together without stepping on each other

- **Never commit straight to `main`.** Make a branch (`magnus/…` or
  `grzegorz/…`), open a pull request, merge when `npm test` and `npm run build`
  pass. Merging to `main` = it goes live.
- Pull `main` before starting anything.
- Keep pull requests small and about one thing.
- Areas (agreed split – change it here if you change it):
  - **Magnus:** formula bank (`src/data/`), how-to-type page, overall look.
  - **Grzegorz:** race / multiplayer (`src/pages/Race.tsx`), leaderboards.
  - **Shared, ask first:** `src/umath/` (the parser), `src/components/Run.tsx`,
    `src/styles.css`.

## The formula bank

- Only formulas from the syllabus books: Newbold (stats 1), Hanke & Wichern +
  Hair (stats 2), Perloff (micro), Blanchard (macro). Use the book's notation.
- Every formula must train something: `npm test` rejects anything with fewer
  than two "Word tricks" (fraction, script, root, sum, accent, `\greek` …), so
  `Y=C+I+G+NX` can't sneak in.
- Levels are automatic: each subject is sorted by how hard it is to type and
  split in three. Don't write levels by hand. Sums/integrals, roots and
  fractions inside fractions are never basic (`notBasic()`). In statistics
  two more rules: everything after the line `#! second semester` in
  `stats.txt` (Hanke & Wichern / Hair) and anything with `\lambda` start at mid.
  The marker sits after multiple regression and the model checks (DW, Jarque-Bera,
  White): they are on the 1st-semester formula sheet. Chi-square/ANOVA, the
  forecasting chapters and logistic regression are treated as 2nd semester
  because the sheet doesn't have them.
- Every formula needs a Danish name in `src/data/bank/da.txt`. `npm test`
  fails if one is missing (or left over after a formula is removed).
- Watch out for Word's build-up: a space after `)` is eaten, so
  `(a+b) c/d` becomes one fraction `((a+b)c)/d`. Write `(a+b)(c/d)` if you
  mean the product.

## Ideas parked for later

- Global leaderboard (needs a small backend, e.g. Supabase free tier)
- More subjects (finansiering, økonomistyring) once the first three feel right
- Word-style autocorrect inside the input box (show α as soon as you type `\alpha `)
