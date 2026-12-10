# Working notes for Claude

Read `README.md` first: it explains the site, the two branches and the Hostinger setup. This file holds what is not obvious from the code.

## Publishing

- Work on **`source`** only. Never push to `main`: the Publish workflow owns it, and Hostinger deploys `main` into khalsa.dev's main `public_html`. The site must stay inside `homeschool/` there.
- `python3 tools/build.py` before every commit, then `git push origin source`. Check `https://homeschool.khalsa.dev/version.json` shows the new build.
- Open pages reload themselves on a new build, so lessons can be added while she is working. Adding a new section or appending cards is safe mid-day.
- This repository is **public**. No codes, no records, nothing personal beyond what the site already shows.

## Reading her results

```
HS_READER='<reader code>' tools/records.sh          # papá's view as text
HS_READER='<reader code>' tools/records.sh --json   # raw records
```

The reader code is read-only and comes from Ramkrishan. If you do not have it, ask him; do not guess, and do not ask for the family or papá's code instead. Without it you cannot see her work: say so plainly instead of assuming how a day went.

## Rules the records depend on

- A record is keyed by **section id + card index** inside one day's document. Once a day has records, never reorder, insert or remove cards in its sections and never change a section id. New material goes in new sections or at the end.
- `WEEK` in `src/app.html` names the week (`w<Monday's date>`). A new week needs a new value; the old week's records stay on the server under the old name.
- Fractions: each step has three sets of numbers (`fractionSecs(0|1|2)`: Tuesday, Wednesday, Thursday) and the quick checks have two (Wednesday, Thursday). A later day must use a set she has not seen, so a fourth day needs a fourth set. The ladder reads earlier days of the same week (`ladder(d)`); see the comment above it.

## Rules the lessons follow (from Ramkrishan)

- Everything in English, with one Español part every day.
- No decimals yet: he teaches those himself. Fractions stay visual (bars, pizzas, number lines) until he says they have landed.
- Writing goes in her **notebook**: a `note` card with a tick box and a "come back later" box. No long typed answers.
- Every day starts with the 5-minute timed warm-up behind a Start button.
- Next checks the answer; after three failed tries she may move on, and the miss is recorded.
- He must be able to see her answers from his own device (papá's view).
- Do not run ahead of her understanding: new steps open only when the proof questions say she is ready.
- Facts in the lessons must be right. Check anything you are not sure of before it goes in front of her.

## Tests

`tests/regression.js`, `tests/ladder.js`, `tests/wednesday.js`, `tests/thursday.js`, `tests/artifact.js`, and `tests/site.js` (needs `php -S`, see README). Run them before pushing engine changes. Write test output to a file; piping to `head` kills the run.
