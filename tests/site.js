// End to end against the real PHP endpoint. Start it first:
//   printf "<?php\nreturn ['family' => 'fam-test', 'papa' => 'papa-test', 'reader' => 'reader-test-0123456789'];\n" > public/config.php
//   php -S 127.0.0.1:8123 -t public        (then)  node tests/site.js
// To test the private-folder layout instead, serve a copy of public/ from a folder that has homeschool-private/config.php above it,
// and pass DATA_DIR (that folder's days/) and VERSION_FILE (the served version.json).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = process.env.APP_URL || 'http://127.0.0.1:8123/'; const DATA = process.env.DATA_DIR || path.resolve(__dirname, '../public/data/days');
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : '')); if (!cond) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const device = async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 760 }, permissions: ['clipboard-read', 'clipboard-write'] }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(URL); await p.waitForTimeout(500); return p; };
  const post = async (p, body) => p.evaluate(async (bd) => { const r = await fetch('api.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(bd) }); return { status: r.status, json: await r.json() }; }, body);

  // ---- her phone
  const kid = await device();
  ok('code screen shows first', await kid.isVisible('#vGate') && (await kid.textContent('#gateTitle')) === 'Family code');
  await kid.fill('#gateIn', 'nope'); await kid.click('#gateGo'); await kid.waitForTimeout(1500);
  ok('wrong code is refused', await kid.isVisible('#vGate'), await kid.textContent('#gateMsg'));
  await kid.fill('#gateIn', 'fam-test'); await kid.press('#gateIn', 'Enter'); await kid.waitForTimeout(700);
  ok('family code opens the days', await kid.isVisible('#vHome'), await kid.textContent('#syncNote'));
  await kid.click('#dayRows .rowbtn:nth-child(2)'); await kid.waitForTimeout(100); await kid.click('#secRows .rowbtn:nth-child(2)'); await kid.waitForTimeout(100);
  await kid.click('#btnNext'); await kid.waitForTimeout(60);                                  // intro card
  for (let i = 0; i < 3; i++) { const c = await kid.evaluate(() => { const R = window.__school.cur(); return window.__school.secs(1)[1].cards[R.i].correct; }); await kid.click(`#opts button:nth-child(${c + 1})`); await kid.waitForTimeout(60); await kid.click('#btnNext'); await kid.waitForTimeout(60); }
  await kid.waitForTimeout(2200);
  const file = path.join(DATA, 'w2026-12-07_tue.json.php');
  ok('her work is saved on the server', fs.existsSync(file), fs.existsSync(file) ? fs.readFileSync(file, 'utf8').slice(0, 60).replace(/\n/g, ' ⏎ ') : '');
  const direct = await kid.evaluate(async () => { const r = await fetch('data/days/w2026-12-07_tue.json.php'); return { status: r.status, len: (await r.text()).length }; });
  ok('the saved file shows nothing when fetched directly', direct.len === 0 || direct.status >= 400, JSON.stringify(direct));
  const cfg = await kid.evaluate(async () => { const r = await fetch('config.php'); return { status: r.status, len: (await r.text()).length }; });
  ok('config.php gives nothing away when fetched directly', cfg.len === 0 || cfg.status === 404, JSON.stringify(cfg));
  const get = await kid.evaluate(async () => { const r = await fetch('api.php'); return r.status; }); ok('api refuses GET', get === 405);
  ok('api refuses a bad code', (await post(kid, { action: 'list', code: 'x' })).status === 401);
  ok('family code cannot delete', (await post(kid, { action: 'delete', code: 'fam-test', id: 'w2026-12-07_tue' })).status === 403);
  ok('api refuses a made-up file name', (await post(kid, { action: 'save', code: 'fam-test', id: '../../x', data: { cards: {} } })).status === 400);
  const empty = await post(kid, { action: 'save', code: 'fam-test', id: 'w2026-12-07_fri', data: { cards: {}, warm: null, updated: 5 } });
  const back = (await post(kid, { action: 'list', code: 'fam-test' })).json.docs.find(d => d.id === 'w2026-12-07_fri');
  ok('an empty day keeps its shape ({} stays an object)', empty.status === 200 && back && !Array.isArray(back.data.cards) && typeof back.data.cards === 'object', JSON.stringify(back && back.data));
  const stale = await post(kid, { action: 'save', code: 'fam-test', id: 'w2026-12-07_fri', data: { cards: { a0: { s: 1 } }, updated: 1 } });
  ok('an older copy does not overwrite a newer one', stale.json.kept === 'server');
  // the read-only code: may look, may not touch, does not open the lessons
  const RD = 'reader-test-0123456789';
  const rc = await post(kid, { action: 'check', code: RD }); ok('reader code is recognised', rc.status === 200 && rc.json.role === 'reader', JSON.stringify(rc.json));
  const rl = await post(kid, { action: 'list', code: RD }); ok('reader code can list her days', rl.status === 200 && rl.json.docs.some(d => d.id === 'w2026-12-07_tue'));
  const rs = await post(kid, { action: 'save', code: RD, id: 'w2026-12-07_thu', data: { cards: { a0: { s: 1 } }, updated: 9 } }); ok('reader code cannot save', rs.status === 403 && rs.json.error === 'read_only', JSON.stringify(rs.json));
  ok('reader code cannot delete', (await post(kid, { action: 'delete', code: RD, id: 'w2026-12-07_tue' })).status === 403);
  ok('nothing was written by the reader', !fs.existsSync(path.join(DATA, 'w2026-12-07_thu.json.php')) && fs.existsSync(file));
  const stranger = await device(); await stranger.fill('#gateIn', RD); await stranger.click('#gateGo'); await stranger.waitForTimeout(900);
  ok('reader code does not open the lessons', await stranger.isVisible('#vGate') && !(await stranger.evaluate(() => localStorage.getItem('hs-code'))), await stranger.textContent('#gateMsg')); await stranger.context().close();

  // ---- papá's phone
  const papa = await device();
  await papa.fill('#gateIn', 'fam-test'); await papa.click('#gateGo'); await papa.waitForTimeout(700);
  await papa.click('#btnPapa'); await papa.waitForTimeout(200);
  ok('papá view asks for its own code', await papa.isVisible('#vGate') && (await papa.textContent('#gateTitle')) === "Papá's code");
  await papa.fill('#gateIn', 'fam-test'); await papa.click('#gateGo'); await papa.waitForTimeout(700);
  ok('family code does not open papá view', await papa.isVisible('#vGate'), await papa.textContent('#gateMsg'));
  await papa.fill('#gateIn', 'papa-test'); await papa.click('#gateGo'); await papa.waitForTimeout(1200);
  let t = await papa.textContent('#papaRows');
  ok('papá sees her Tuesday work', await papa.isVisible('#vPapa') && /Remember Monday\?\s*4 of 14 cards/.test(t), (await papa.textContent('#papaNote')) + ' | ' + (t.match(/Remember Monday\?[^·]*/) || [''])[0].slice(0, 80));
  // she answers one more; his view follows within a poll
  const c = await kid.evaluate(() => { const R = window.__school.cur(); return window.__school.secs(1)[1].cards[R.i].correct; });
  await kid.click(`#opts button:nth-child(${c + 1})`); await kid.waitForTimeout(60); await papa.waitForTimeout(11000);
  t = await papa.textContent('#papaRows'); ok('his view follows while she works', /Remember Monday\?\s*5 of 14 cards/.test(t));
  await papa.click('#papaRows .wide.ghost'); await papa.waitForTimeout(300);
  const clip = await papa.evaluate(() => navigator.clipboard.readText()); let exp = null; try { exp = JSON.parse(clip); } catch (e) {}
  ok('copy-for-Claude gives the week as JSON', !!exp && exp.week === 'w2026-12-07' && !!exp.days.tue && Object.keys(exp.days.tue.cards).length === 5, clip.slice(0, 90));
  // reset Tuesday from his phone; her phone picks it up when she opens the app again
  const tueReset = '#papaRows .panel:has(h2:text-is("Tuesday")) .wide.warn'; await papa.click(tueReset); await papa.waitForTimeout(100); await papa.click(tueReset); await papa.waitForTimeout(900);
  const after = (await post(papa, { action: 'list', code: 'papa-test' })).json.docs.find(d => d.id === 'w2026-12-07_tue');
  ok('reset leaves an empty, newer day on the server', after && Object.keys(after.data.cards).length === 0 && after.data.reset === true);
  await kid.reload(); await kid.waitForTimeout(900);
  ok('her phone starts Tuesday clean after the reset', (await kid.textContent('#dayRows .rowbtn:nth-child(2) .s')) === '', JSON.stringify(await kid.textContent('#dayRows .rowbtn:nth-child(2) .s')));
  ok('she is not asked for the code again', await kid.isVisible('#vHome'));

  // ---- a new build is picked up once, without a reload loop
  const vfile = process.env.VERSION_FILE || path.resolve(__dirname, '../public/version.json'); const keep = fs.readFileSync(vfile, 'utf8'); let loads = 0; kid.on('load', () => loads++);
  fs.writeFileSync(vfile, JSON.stringify({ v: 'next-build' })); await kid.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await kid.waitForTimeout(1500);
  await kid.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await kid.waitForTimeout(1200); fs.writeFileSync(vfile, keep);
  ok('a new build reloads the page once', loads === 1, 'reloads: ' + loads);
  ok('no page errors', errs.length === 0, JSON.stringify(errs)); await b.close();
})();
