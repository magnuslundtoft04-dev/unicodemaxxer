# unicodemaxxer

Get fast at typing equations in Word.

You see a formula, you type it the way you would in a Word equation
(`x\bar=1/n \sum_(i=1)^n x_i`), and the next one comes up. Statistics,
microeconomics and macroeconomics, three levels each, 60 or 120 seconds or flow-state (untimed).
Make a room and race up to four friends up the grade ladder, −3 to 12.

**Play:** https://magnuslundtoft04-dev.github.io/unicodemaxxer/

Made by Magnus and Grzegorz at CBS.

## Run it locally

```
npm install
npm run dev
```

## Add a formula

Open the subject's file in `src/data/bank/` (`stats.txt`, `micro.txt`,
`macro.txt`) and add a line `name: formula`, written the way you'd type it in
Word. Add its Danish name to `src/data/bank/da.txt` (`english name: dansk
navn`). Run `npm test`. The level is set automatically.
