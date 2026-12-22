# unicodemaxxer

Get fast at typing equations in Word and LaTeX.

**Play: [unicodemaxxer.com](https://unicodemaxxer.com/en/)** (in Danish at
[unicodemaxxer.com](https://unicodemaxxer.com/)) – free, no login.

![A formula from statistics, and the field where you type it as you would in Word](public/og.png)

You see a formula, you type it the way you would in a Word equation
(`x\bar=1/n \sum_(i=1)^n x_i`, the linear format or UnicodeMath) or in LaTeX
(`\bar{x}=\frac{1}{n}\sum_{i=1}^n x_i`), and the next one comes up. 408
formulas from statistics, microeconomics and macroeconomics, three levels each,
60 or 120 seconds or flow-state (untimed). Make a room and race up to nine
friends up the grade ladder, −3 to 12.

Also there:

- [How to type equations in Word](https://unicodemaxxer.com/en/how-to-type/) and [in LaTeX](https://unicodemaxxer.com/en/latex/), in one table each
- [LaTeX to Word converter](https://unicodemaxxer.com/en/latex-to-word/), and back
- [Math symbols](https://unicodemaxxer.com/en/symbols/): what to type for x̄, p̂, σ, ≤, ∑, √ …
- every formula in [statistics](https://unicodemaxxer.com/en/statistics/), [microeconomics](https://unicodemaxxer.com/en/microeconomics/) and [macroeconomics](https://unicodemaxxer.com/en/macroeconomics/), ready to copy

Made by Magnus and Grzegorz at Copenhagen Business School.

## How it works

No backend and no maths library. The field behaves like a Word equation key by
key (`src/umath/word.ts`), and both formats are read into the same tree, which
is drawn as MathML. The Word rules come from Murray Sargent's UnicodeMath
grammar and from Word itself; what counts in LaTeX is checked against pdflatex.

## Run it locally

```
npm install
npm run dev
npm test
```

## Add a formula

Open the subject's file in `src/data/bank/` (`stats.txt`, `micro.txt`,
`macro.txt`) and add a line `name: formula`, written the way you'd type it in
Word. Add its Danish name to `src/data/bank/da.txt` (`english name: dansk
navn`). Run `npm test`. The level, the LaTeX and the formula's own page come by
themselves.
