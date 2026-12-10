# Homeschool: Ravi's School Days

Ravi's daily lessons as a small website: a timed warm-up, a memory quiz on yesterday, the fractions ladder, the day's other parts, and a live view for papá. It runs at **https://homeschool.khalsa.dev**.

No accounts. She types the **family code** once per device. Papá's view asks for **papá's code**.

## How it gets online

```
push to source  ->  the Publish workflow copies public/ to main  ->  Hostinger pulls main into the subdomain's folder
```

Two branches, two jobs:

- **`source`** is the project: the app, the tools, the tests, this file. All work happens here.
- **`main`** is what Hostinger deploys, and only the workflow writes to it. It holds exactly one folder, `homeschool/`, with the site's files inside.

**Why the folder matters.** Hostinger's Git connection deploys `main` into the main site's `public_html` (khalsa.dev). The subdomain is served from `public_html/homeschool`. Anything at the top level of `main` would land on the khalsa.dev home page; inside `homeschool/` it lands in the subdomain's folder and nowhere else. If the Hostinger deploy directory is ever changed to the subdomain's own folder, change `SITE_DIR` handling in the workflow in the same step, so the files move back to the top level of `main`.

Nothing has to be built on the server and no secrets are stored in GitHub.

## One-time setup (Hostinger)

1. **Subdomain.** Create `homeschool.khalsa.dev`.
2. **Private folder.** In File Manager, go to the folder that contains the `public_html` the subdomain lives in (for example `domains/khalsa.dev/`). Create a folder there named `homeschool-private`, and inside it a file `config.php`:

   ```php
   <?php
   return ['family' => 'the code Ravi types', 'papa' => 'the code papá types'];
   ```

   The two codes must be different. Her saved work will appear in `homeschool-private/days/`.

   Optional third line, `'reader' => 'a long random code'` (16 characters or more): a **read-only** code. It can list her saved work and nothing else: it cannot save, reset or open the lessons. It exists so that Claude can read her results when building the next day (`tools/records.sh`).
3. **Git.** hPanel's Git integration on khalsa.dev is connected to `KhalsaDev/homeschool`, branch `main`, deploy directory `public_html`. See "Why the folder matters" above.
4. **Her phone.** Open the site, type the family code, then add it to the home screen.

Why the private folder: Hostinger replaces the files in the deploy directory on each deploy. The codes and her saved work sit outside that directory, and outside the website, so a deploy cannot touch them and a browser cannot reach them.

`api.php` looks for a folder named `homeschool-private` in each folder above its own, up to six levels. If there is none, it falls back to `config.php` and `data/days/` beside itself, which suits a plain upload of `public/` by SFTP.

## Publishing a day's lessons

```
edit src/app.html
python3 tools/build.py      # writes public/index.html and public/version.json
git commit -am "Wednesday" && git push origin source
```

Open pages check `version.json` and reload themselves when a new build is live, so nobody has to clear a cache.

## What is where

| Path | What |
|---|---|
| `src/app.html` | The whole app in one file: styles, markup, lesson content and the engine |
| `tools/build.py` | Wraps `src/app.html` into `public/index.html` and stamps the build |
| `public/` | Exactly what goes on the server |
| `public/api.php` | Saves and loads one JSON document per school day |
| `.github/workflows/publish.yml` | Copies `public/` into `homeschool/` on `main` |
| `tests/` | Playwright walk-throughs of the lessons, and an end-to-end test of the site |
| `tools/records.sh` | Reads her saved work from the live site with the read-only code |
| `CLAUDE.md` | Working notes for Claude: the rules the lessons follow and how to publish |

`src/app.html` also runs unchanged as a Claude artifact; there it saves to the artifact's own database instead of `api.php`.

## Saved work and privacy

- Each day is one file, `days/w<monday's date>_<day>.json.php`. It holds her answers and the time of each one. Nothing else.
- Every saved file starts with `<?php exit; ?>`, so even inside a website folder, fetching it by address returns nothing.
- Pages are marked `noindex`, and `robots.txt` asks crawlers to stay away.
- Reset in papá's view saves an empty, newer copy of that day, so her device adopts it the next time she opens the app.
- "Copy this week's results for Claude" in papá's view puts the week's records on the clipboard, to paste into the chat when the next day's lessons are built.
- With a reader code set (see setup), `HS_READER='the code' tools/records.sh` prints what papá's view shows, straight from the site. The code is passed in the environment and is never written to a file. This repository is public: no code belongs in it.

## Tests

```
npm i playwright && npx playwright install chromium
node tests/regression.js     # every older part of Monday and Tuesday, and the timed warm-up
node tests/ladder.js         # the fractions check and all six steps, four different paths through them
node tests/wednesday.js      # the ladder carrying on from Tuesday's record: quick checks, hidden parts, five Tuesday outcomes
node tests/thursday.js       # the third day: the third set of numbers, second quick checks, six earlier-day outcomes
node tests/artifact.js       # the same page running as a Claude artifact, against a faked database
# end to end, against the real endpoint:
printf "<?php\nreturn ['family' => 'fam-test', 'papa' => 'papa-test', 'reader' => 'reader-test-0123456789'];\n" > public/config.php
php -S 127.0.0.1:8123 -t public &
node tests/site.js
```
