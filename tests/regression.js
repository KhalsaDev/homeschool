// regression: every older part on Monday and Tuesday still runs end to end, and the timed warm-up still works
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; const ctx = await b.newContext({ viewport: { width: 390, height: 760 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto((process.env.APP_URL || 'file://' + require('path').resolve(__dirname, '../public/index.html'))); await p.waitForTimeout(400);
  const cur = () => p.evaluate(() => window.__school.cur());
  const type = async (vals) => { for (let s = 0; s < vals.length; s++) { if (s) await p.click('#keyTab'); for (const ch of String(vals[s])) await p.click(`#pad [data-k="${ch}"]`); } };
  const walk = async (D, secId, max) => { let steps = 0; for (let g = 0; g < (max || 900); g++) {
      if (await p.isHidden('#vRun')) return steps; steps++; const c0 = await cur(); if (!c0) return steps;
      const info = await p.evaluate(([d, id, i]) => { const c = window.__school.secs(d).find(s => s.id === id).cards[i]; const o = { k: c.k, n: c.n, correct: c.correct, items: c.items, need: c.need, ticked: document.getElementById('tick').classList.contains('on') };
        if (c.k === 'num') { let a = null; if (c.n === 1) { for (let x = 0; x < 1000 && a === null; x++) if (c.ok([x])) a = [x]; } else { for (let x = 0; x < 60 && a === null; x++) for (let y = 1; y < 60; y++) if (c.ok([x, y])) { a = [x, y]; break; } } o.a = a; } return o; }, [D, secId, c0.i]);
      if (c0.locked) { if (info.k === 'note' && !info.ticked) await p.click('#tick'); await p.click('#btnNext'); await p.waitForTimeout(12); continue; }
      if (info.k === 'num') { await type(info.a); await p.click('#btnMain'); }
      else if (info.k === 'shade') { for (let k = 0; k < info.need; k++) await p.click(`#stage svg.tap .w[data-s="${k}"]`, { force: true }); await p.click('#btnMain'); }
      else if (info.k === 'choice') await p.click(`#opts button:nth-child(${info.correct + 1})`);
      else if (info.k === 'order' || info.k === 'spell') { for (const it of info.items) { for (const bt of await p.$$('#pool .chipb')) { if ((await bt.textContent()) === it) { await bt.click(); break; } } } await p.click('#btnMain'); }
      else { console.log('UNHANDLED kind', info.k, secId, c0.i); return -1; }
      await p.waitForTimeout(12);
    } return steps; };
  for (const D of [0, 1]) {
    await p.click(`#dayRows .rowbtn:nth-child(${D + 1})`); await p.waitForTimeout(100);
    const secs = await p.evaluate(d => window.__school.secs(d).map(s => ({ id: s.id, skip: !!(s.timed || s.place || s.rung) })), D);
    for (let n = 0; n < secs.length; n++) { if (secs[n].skip) continue;
      await p.click(`#secRows .rowbtn:nth-child(${n + 1})`); await p.waitForTimeout(80);
      const steps = await walk(D, secs[n].id); const ended = await p.isVisible('#vEnd');
      console.log(D ? 'TUE' : 'MON', secs[n].id, 'steps', steps, ended ? '→ ' + (await p.textContent('#endTitle')) + ' | ' + (await p.textContent('#endTiles')).replace(/\s+/g, ' ') : 'DID NOT FINISH');
      if (ended) await p.click('#endBack'); else if (await p.isVisible('#vRun')) await p.click('#runBack'); await p.waitForTimeout(60); }
    await p.click('#dayBack'); await p.waitForTimeout(60);
  }
  // timed warm-up on Wednesday: start, answer five, let the clock run out
  await p.evaluate(() => window.__school.setWarmMs(4000));
  await p.click('#dayRows .rowbtn:nth-child(3)'); await p.waitForTimeout(80); await p.click('#secRows .rowbtn:nth-child(1)'); await p.waitForTimeout(80); await p.click('#btnStartWarm'); await p.waitForTimeout(80);
  await walk(2, 'warm', 5); await p.waitForTimeout(4500);
  console.log('WARM', await p.isVisible('#vEnd') ? (await p.textContent('#endTitle')) + ' | ' + (await p.textContent('#endLead')) : 'no end screen');
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
