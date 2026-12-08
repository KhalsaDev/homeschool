# Homeschool: Ravi's School Days

Ravi's daily lessons as a small website: a timed warm-up, a memory quiz on yesterday, the fractions ladder, the day's other parts, and a live view for papá. It runs at **https://homeschool.khalsa.dev**.

No accounts. She types the **family code** once per device. Papá's view asks for **papá's code**.

## One-time setup

1. **Hosting.** Create the subdomain `homeschool.khalsa.dev` on any PHP host (PHP 7.4 or newer). Note the folder it serves from.
2. **Repository secrets** (GitHub → this repo → Settings → Secrets and variables → Actions):

   | Secret | What it is |
   |---|---|
   | `DEPLOY_HOST` | SFTP host name |
   | `DEPLOY_USER` | SFTP user |
   | `DEPLOY_PASSWORD` | SFTP password (leave out if you use a key) |
   | `DEPLOY_SSH_KEY` | Private key, instead of a password |
   | `DEPLOY_PORT` | Only if it is not 22 |
   | `DEPLOY_PATH` | The folder the subdomain serves from, for example `/home/you/homeschool.khalsa.dev` |
   | `FAMILY_CODE` | What Ravi types. Something she can remember, eight characters or more |
   | `PAPA_CODE` | What papá types. Different from the family code |

3. **Deploy.** Actions → Deploy → Run workflow. After that, every push to `main` that changes `public/` deploys by itself.
4. **Her phone.** Open the site, type the family code, then add it to the home screen.

If the host offers FTPS but not SFTP, change `sftp://` to `ftps://` in `.github/workflows/deploy.yml`.

## Publishing a day's lessons

```
edit src/app.html
python3 tools/build.py      # writes public/index.html and public/version.json
git commit -am "Wednesday" && git push
```

Open pages check `version.json` and reload themselves when a new build is live, so nobody has to clear a cache.

## What is where

| Path | What |
|---|---|
| `src/app.html` | The whole app in one file: styles, markup, lesson content and the engine |
| `tools/build.py` | Wraps `src/app.html` into `public/index.html` and stamps the build |
| `public/` | Exactly what is on the server |
| `public/api.php` | Saves and loads one JSON document per school day |
| `public/data/days/` | Her saved work. Exists only on the server |
| `tests/` | Playwright walk-throughs of the lessons, and an end-to-end test of the site |

`src/app.html` also runs unchanged as a Claude artifact; there it saves to the artifact's own database instead of `api.php`.

## Saved work and privacy

- Each day is one file, `data/days/w<monday's date>_<day>.json.php`. It holds her answers and the time of each one. Nothing else.
- Every saved file starts with `<?php exit; ?>`, so fetching it by address returns nothing, on any server. `config.php` returns nothing either.
- The deploy never deletes anything on the server and skips `data/days/`.
- Pages are marked `noindex`, and `robots.txt` asks crawlers to stay away.
- Reset in papá's view saves an empty, newer copy of that day, so her device adopts it the next time she opens the app.
- "Copy this week's results for Claude" in papá's view puts the week's records on the clipboard, to paste into the chat when the next day's lessons are built.

## Tests

```
npm i playwright && npx playwright install chromium
node tests/regression.js     # every older part of Monday and Tuesday, and the timed warm-up
node tests/ladder.js         # the fractions check and all six steps, four different paths through them
node tests/artifact.js       # the same page running as a Claude artifact, against a faked database
# end to end, against the real endpoint:
printf "<?php\nreturn ['family' => 'fam-test', 'papa' => 'papa-test'];\n" > public/config.php
php -S 127.0.0.1:8123 -t public &
node tests/site.js
```
