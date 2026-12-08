// The same page also runs as a Claude artifact, where it saves to the artifact's database.
// This fakes that database in the page and checks the save, the first sync, papá's live view and the reset still work through it.
const { chromium } = require('playwright'); const path = require('path');
const ok = (name, cond, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : '')); if (!cond) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(); const errs = []; const ctx = await b.newContext({ viewport: { width: 390, height: 760 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => {
    const docs = {}, subs = [];
    const snap = () => ({ docs: Object.keys(docs).map(id => ({ id, data: () => JSON.parse(JSON.stringify(docs[id])) })), metadata: { fromCache: false } });
    const fire = () => subs.forEach(f => f(snap()));
    const db = { collection: () => ({ get: () => Promise.resolve(snap()), onSnapshot: (next) => { subs.push(next); setTimeout(() => next(snap()), 20); return () => { const i = subs.indexOf(next); if (i >= 0) subs.splice(i, 1); }; } }),
      doc: (pth) => ({ set: (body) => { docs[pth.split('/')[1]] = JSON.parse(JSON.stringify(body)); fire(); return Promise.resolve(); }, delete: () => { delete docs[pth.split('/')[1]]; fire(); return Promise.resolve(); } }) };
    window.__fake = { docs, subs }; window.claude = { use: (name) => Promise.resolve(name === 'db' ? db : null) };
  });
  await p.goto('file://' + path.resolve(__dirname, '../public/index.html')); await p.waitForTimeout(400);
  ok('no code screen inside an artifact', await p.isVisible('#vHome'), await p.textContent('#syncNote'));
  await p.click('#dayRows .rowbtn:nth-child(2)'); await p.waitForTimeout(80); await p.click('#secRows .rowbtn:nth-child(2)'); await p.waitForTimeout(80); await p.click('#btnNext'); await p.waitForTimeout(60);
  for (let i = 0; i < 2; i++) { const c = await p.evaluate(() => window.__school.secs(1)[1].cards[window.__school.cur().i].correct); await p.click(`#opts button:nth-child(${c + 1})`); await p.waitForTimeout(60); await p.click('#btnNext'); await p.waitForTimeout(60); }
  await p.waitForTimeout(1600);
  ok('her work reaches the artifact database', await p.evaluate(() => Object.keys((window.__fake.docs['w2026-12-07_tue'] || { cards: {} }).cards).length) === 3);
  await p.click('#runBack'); await p.click('#dayBack'); await p.click('#btnPapa'); await p.waitForTimeout(300);
  ok('papá view opens without a code and is live', await p.isVisible('#vPapa') && /Live/.test(await p.textContent('#papaNote')) && /Remember Monday\?\s*3 of 14 cards/.test(await p.textContent('#papaRows')));
  const tue = '#papaRows .panel:has(h2:text-is("Tuesday")) .wide.warn'; await p.click(tue); await p.waitForTimeout(80); await p.click(tue); await p.waitForTimeout(300);
  const d = await p.evaluate(() => window.__fake.docs['w2026-12-07_tue']); ok('reset saves an empty, newer day', !!d && Object.keys(d.cards).length === 0 && d.reset === true && d.updated > 0);
  await p.click('#papaBack'); ok('leaving papá view stops the live watch', await p.evaluate(() => window.__fake.subs.length) === 0);
  ok('no page errors', errs.length === 0, JSON.stringify(errs)); await b.close();
})();
