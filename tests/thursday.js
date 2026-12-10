// Thursday: the ladder after two earlier days. Each scenario does Tuesday and/or Wednesday first (in the page), then opens Thursday.
const { chromium } = require('playwright');
const W = +(process.env.W || 390), H = +(process.env.H || 760), SHOTS = process.env.SHOTS === '1';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const mk = async () => { const ctx = await b.newContext({ viewport: { width: W, height: H } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); await p.goto((process.env.APP_URL || 'file://' + require('path').resolve(__dirname, '../public/index.html'))); await p.waitForTimeout(400); return p; };
  let p = await mk();
  // ---------- content check, Thursday
  const cc = await p.evaluate(() => { const S = window.__school.secs(3); const bad = []; const sum = S.map(s => {
      let g = 0; s.cards.forEach((c, i) => { if (c.g) g++;
        if (c.k === 'num') { let hit = 0; if (c.n === 1) { for (let a = 0; a < 1000; a++) if (c.ok([a])) hit++; if (hit !== 1) bad.push(s.id + i + ' num1 hits ' + hit); } else { let any = false; for (let x = 0; x < 60 && !any; x++) for (let y = 1; y < 60; y++) if (c.ok([x, y])) { any = true; break; } if (!any) bad.push(s.id + i + ' num2 no solution'); } }
        if (c.k === 'choice' && !(c.correct >= 0 && c.correct < c.options.length)) bad.push(s.id + i + ' choice');
        if (c.k === 'build') { const f = c.fig; const S0 = { k: f.t === 'cut' ? [f.sol[0], f.sol[1] || 1] : [1, 1] };
          if (f.t === 'cut' && f.B && f.A[1] * S0.k[0] !== f.B[1] * S0.k[1]) bad.push(s.id + i + ' cut sol mismatch');
          const list = typeof c.write === 'function' ? c.write(S0) : c.write; const wv = [];
          list.forEach((w, j) => { const v = typeof w.sol === 'function' ? w.sol(wv) : w.sol; const ok = w.ok ? w.ok(v, wv) : true; if (!ok || !v || v.some(x => !Number.isInteger(x) || x < 0)) bad.push(s.id + i + ' phase ' + j + ' sol ' + JSON.stringify(v)); const d = w.done(v, wv); if (!d) bad.push(s.id + i + ' done'); const sm = typeof w.sum === 'function' ? w.sum(wv) : w.sum; if ((sm.match(/class="slot"/g) || []).length !== w.n) bad.push(s.id + i + ' slots'); wv.push(v); }); }
      }); return s.id + ':' + s.cards.length + (g ? ' gate ' + g : ''); });
    const ids = S.map(s => s.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) bad.push('duplicate ids ' + dup);
    // Tuesday must be exactly as she left it
    const T = [1, 2].map(d => window.__school.secs(d).map(s => s.id + ':' + s.cards.length).join(' ')).join(' || ');
    return { sum, bad, T }; });
  console.log('CONTENT', JSON.stringify(cc));
  const shot = async (name) => { if (SHOTS) await p.screenshot({ path: require('path').resolve(__dirname, 'shots', name + '.png') }); };
  const cur = () => p.evaluate(() => window.__school.cur());
  const type = async (vals) => { for (let s = 0; s < vals.length; s++) { if (s) await p.click('#keyTab'); for (const ch of String(vals[s])) await p.click(`#pad [data-k="${ch}"]`); } };
  const walk = async (day, secId, mode, shots) => { let steps = 0; const wronged = {};
    for (let g = 0; g < 900; g++) {
      if (await p.isHidden('#vRun')) return steps; steps++;
      const c0 = await cur(); if (!c0) return steps;
      const info = await p.evaluate(([day, id, i]) => { const c = window.__school.secs(day).find(s => s.id === id).cards[i]; const o = { k: c.k, n: c.n, correct: c.correct, nopt: c.options ? c.options.length : 0, items: c.items, g: !!c.g, r: c.r || 0, ticked: document.getElementById('tick').classList.contains('on') };
        if (c.k === 'num') { let a = null; if (c.n === 1) { for (let x = 0; x < 1000 && a === null; x++) if (c.ok([x])) a = [x]; } else { for (let x = 0; x < 60 && a === null; x++) for (let y = 1; y < 60; y++) if (c.ok([x, y])) { a = [x, y]; break; } } o.a = a; }
        if (c.k === 'build') { const f = c.fig; o.fig = { t: f.t, sol: f.sol, need: f.need, n: f.n, d: f.d, max: f.max }; const S = { k: f.t === 'cut' ? [f.sol[0], f.sol[1] || 1] : [1, 1] }; const list = typeof c.write === 'function' ? c.write(S) : c.write; const wv = []; o.sols = list.map(w => { const v = typeof w.sol === 'function' ? w.sol(wv) : w.sol; wv.push(v); return v; }); }
        return o; }, [day, secId, c0.i]);
      const key = secId + ':' + c0.i + ':' + c0.ph; if (shots && shots[key]) await shot(shots[key]);
      const m = mode ? mode(info, c0.i) : 'right';
      if (c0.locked) { if (info.k === 'note' && !info.ticked) await p.click('#tick'); await p.click('#btnNext'); await p.waitForTimeout(15); continue; }
      if (m === 'skip') { await p.click('#btnNext'); await p.click('#btnNext'); await p.waitForTimeout(15); continue; }
      const wrongNow = (m === 'miss') || (m === 'wrong1' && !wronged[c0.i]);
      if (info.k === 'num') { if (wrongNow) { wronged[c0.i] = 1; await type(info.a.map(() => 97)); } else await type(info.a); await p.click('#btnMain'); }
      else if (info.k === 'choice') { if (wrongNow) { wronged[c0.i] = 1; await p.click(`#opts button:nth-child(${(info.correct + 1) % info.nopt + 1})`); } else await p.click(`#opts button:nth-child(${info.correct + 1}):not([disabled])`); }
      else if (info.k === 'order' || info.k === 'spell') { const items = wrongNow ? info.items.slice().reverse() : info.items; if (wrongNow) wronged[c0.i] = 1; for (const it of items) { for (const bt of await p.$$('#pool .chipb')) { if ((await bt.textContent()) === it.replace(/(\d+)\/(\d+)/g, '$1$2')) { await bt.click(); break; } } } await p.click('#btnMain'); }
      else if (info.k === 'build') {
        if (c0.ph === 0) { const f = info.fig;
          if (f.t === 'cut') { for (let u = 0; u < f.sol.length; u++) if (f.sol[u] > 1) await p.click(`.cuts[data-u="${u}"] button[data-k="${f.sol[u]}"]`); }
          else if (f.t === 'shade') { for (let k = 0; k < f.need; k++) await p.click(`#figs svg.tap .w[data-s="${k}"]`, { force: true }); }
          else if (f.t === 'line') { const bx = await p.locator('#figs svg.nl').boundingBox(); let v = f.n / f.d; if (wrongNow) { wronged[c0.i] = 1; v = v > f.max / 2 ? 0.05 : f.max * 0.95; } await p.mouse.click(bx.x + (18 + 264 * v / f.max) / 300 * bx.width, bx.y + bx.height * 0.5); }
          await p.click('#btnMain'); }
        else { const v = info.sols[c0.ph - 1]; if (wrongNow) { wronged[c0.i] = 1; await type(v.map(() => 97)); } else await type(v); await p.click('#btnMain'); }
      }
      await p.waitForTimeout(15);
    } return -1; };
  // rows are found by title now, because some parts are left off the list
  const openSec = async (day, id) => { const n = await p.evaluate(([day, id]) => { const t = window.__school.secs(day).find(s => s.id === id).title; const rows = Array.from(document.querySelectorAll('#secRows .rowbtn')); return rows.findIndex(r => r.querySelector('.n').firstChild.textContent === t); }, [day, id]); if (n < 0) throw new Error('no row for ' + id); await p.click(`#secRows .rowbtn:nth-child(${n + 1})`); await p.waitForTimeout(80); };
  const endInfo = async () => (await p.isVisible('#vEnd')) ? (await p.textContent('#endTitle')) + ' | ' + (await p.textContent('#endLead')) + ' | next: ' + (await p.textContent('#endNext')) : 'NOT ENDED: ' + (await p.isVisible('#vRun') ? await p.textContent('#runCount') : 'day view');
  const rows = async () => p.evaluate(() => Array.from(document.querySelectorAll('#secRows .rowbtn')).map(r => r.querySelector('.n').firstChild.textContent + ' [' + r.querySelector('.s').textContent + '] ' + r.querySelector('.go').textContent + (r.classList.contains('lock') ? ' LOCK' : '') + (r.classList.contains('now') ? ' NOW' : '')));
  const back = async () => { if (await p.isVisible('#vEnd')) await p.click('#endBack'); else if (await p.isVisible('#vRun')) await p.click('#runBack'); await p.waitForTimeout(60); };
  const toDay = async (n) => { if (await p.isVisible('#vDay')) await p.click('#dayBack'); await p.waitForTimeout(60); await p.click(`#dayRows .rowbtn:nth-child(${n + 1})`); await p.waitForTimeout(100); };
  const doSec = async (day, id, mode, shots) => { await openSec(day, id); const n = await walk(day, id, mode, shots); const e = await endInfo(); await back(); return id + ' (' + n + ') → ' + e; };
  const lad = (d) => p.evaluate((d) => { const L = window.__school.ladder(d); return JSON.stringify({ start: L.start, placeDay: L.placeDay, st: L.st, need: L.need }); }, d);
  const home = async () => { if (await p.isVisible('#vDay')) await p.click('#dayBack'); await p.waitForTimeout(60); return p.evaluate(() => Array.from(document.querySelectorAll('#dayRows .rowbtn')).map(r => r.textContent.replace(/\s+/g, ' ')).join(' | ')); };

  const lessons = async (day, ids) => { for (const id of ids) await doSec(day, id); };
  const R = async (tag) => console.log(tag + ':\n  ' + (await rows()).join('\n  '));

  // ---------- 1: Wednesday she started at step 1 and passed 1 and 2. Thursday: both quick checks hold, then steps 3 and 4 with the third set.
  await toDay(2); await doSec(2, 'place', (c, i) => i === 1 ? 'miss' : 'right'); await doSec(2, 'fra'); await doSec(2, 'frb'); await lessons(2, ['vocab', 'gram']);
  await toDay(3); console.log('1 lead:', await p.textContent('#dayLead')); await R('1 rows at start'); console.log('1 ladder', await lad(3)); await shot('thu_day0');
  console.log('1', await doSec(3, 'memwed', null, { 'memwed:0:0': 'thu_mem0', 'memwed:6:0': 'thu_mem_spell', 'memwed:9:0': 'thu_mem9' }));
  console.log('1', await doSec(3, 'ka', null, { 'ka:0:0': 'thu_ka0', 'ka:1:0': 'thu_ka1', 'ka:2:0': 'thu_ka2', 'ka:3:0': 'thu_ka3' })); console.log('1', await doSec(3, 'kb', null, { 'kb:0:0': 'thu_kb0', 'kb:1:0': 'thu_kb1', 'kb:2:0': 'thu_kb2', 'kb:3:0': 'thu_kb3' }));
  console.log('1', await doSec(3, 'frc', null, { 'frc:7:0': 'thu_c7', 'frc:9:0': 'thu_c9', 'frc:17:0': 'thu_c17' })); console.log('1', await doSec(3, 'frd', null, { 'frd:7:1': 'thu_d7', 'frd:11:0': 'thu_d11', 'frd:18:0': 'thu_d18' }));
  await R('1 rows at end'); console.log('1 ladder', await lad(3));
  console.log('1', await doSec(3, 'nums', null, { 'nums:0:0': 'thu_nums0', 'nums:14:0': 'thu_nums_hole' }));
  console.log('1 home:', await home());
  await p.click('#btnPapa'); await p.waitForTimeout(200); let pt = await p.textContent('#papaRows'); console.log('1 papa:', pt.slice(pt.indexOf('Thursday'), pt.indexOf('Thursday') + 700));
  await p.context().close();

  // ---------- 2: Tuesday steps 3 and 4 passed; Wednesday both quick checks held and step 5 passed, step 6 not. Thursday: quick check 5 fails, so 5 comes back; then 6.
  p = await mk(); await toDay(1); await doSec(1, 'place', (c) => c.r >= 3 ? 'miss' : 'right'); await doSec(1, 'frc'); await doSec(1, 'frd'); await lessons(1, ['vocab', 'gram']);
  await toDay(2); await doSec(2, 'kc'); await doSec(2, 'kd'); await doSec(2, 'fre'); await doSec(2, 'frf', (c) => c.g && c.k !== 'build' ? 'wrong1' : 'right'); await lessons(2, ['sci', 'esp']);
  await toDay(3); await R('2 rows at start'); console.log('2 ladder', await lad(3));
  console.log('2', await doSec(3, 'ke', (c, i) => i < 2 ? 'wrong1' : 'right', { 'ke:0:0': 'thu_ke0', 'ke:1:0': 'thu_ke1', 'ke:2:0': 'thu_ke2', 'ke:3:0': 'thu_ke3' }));
  await R('2 rows after the quick check'); console.log('2 ladder', await lad(3));
  console.log('2', await doSec(3, 'fre', null, { 'fre:8:1': 'thu_e8', 'fre:12:0': 'thu_e12', 'fre:18:0': 'thu_e18' })); console.log('2', await doSec(3, 'frf', null, { 'frf:1:0': 'thu_f1', 'frf:4:1': 'thu_f4', 'frf:6:0': 'thu_f6', 'frf:9:0': 'thu_f9' }));
  await R('2 rows at end'); console.log('2 ladder', await lad(3));
  await p.context().close();

  // ---------- 3: Wednesday steps 3 and 4 passed (check done Wednesday). Thursday: quick check 3 holds, 4 holds, then 5 and 6.
  p = await mk(); await toDay(2); await doSec(2, 'place', (c) => c.r >= 3 ? 'miss' : 'right'); await doSec(2, 'frc'); await doSec(2, 'frd'); await lessons(2, ['geo', 'gram']);
  await toDay(3); await R('3 rows at start');
  console.log('3', await doSec(3, 'kc', null, { 'kc:0:0': 'thu_kc0', 'kc:1:0': 'thu_kc1', 'kc:2:0': 'thu_kc2', 'kc:3:0': 'thu_kc3' })); console.log('3', await doSec(3, 'kd', null, { 'kd:0:0': 'thu_kd0', 'kd:1:0': 'thu_kd1', 'kd:2:0': 'thu_kd2', 'kd:3:0': 'thu_kd3' }));
  await R('3 rows at end');
  await p.context().close();

  // ---------- 4: Wednesday steps 5 and 6 passed. Thursday: the two quick checks, nothing new.
  p = await mk(); await toDay(2); await doSec(2, 'place', (c) => c.r >= 5 ? 'miss' : 'right'); await doSec(2, 'fre'); await doSec(2, 'frf'); await lessons(2, ['vocab', 'sci']);
  await toDay(3); await R('4 rows at start');
  console.log('4', await doSec(3, 'ke')); console.log('4', await doSec(3, 'kf', null, { 'kf:0:0': 'thu_kf0', 'kf:1:0': 'thu_kf1', 'kf:2:0': 'thu_kf2', 'kf:3:0': 'thu_kf3' }));
  await R('4 rows at end'); console.log('4 ladder', await lad(3));
  await p.context().close();

  // ---------- 5: nothing on any earlier day. Thursday offers the check itself, then steps 1 and 2 with the third set.
  p = await mk(); await toDay(3); console.log('5 lead:', await p.textContent('#dayLead')); await R('5 rows at start');
  console.log('5', await doSec(3, 'place', (c) => c.k === 'info' ? 'right' : 'skip'));
  console.log('5', await doSec(3, 'fra', null, { 'fra:9:0': 'thu_a9', 'fra:11:0': 'thu_a11', 'fra:12:0': 'thu_a12', 'fra:17:0': 'thu_a17' })); console.log('5', await doSec(3, 'frb', null, { 'frb:8:0': 'thu_b8', 'frb:10:0': 'thu_b10', 'frb:11:0': 'thu_b11' }));
  await R('5 rows at end');
  await p.context().close();

  // ---------- 6: Tuesday step 1 not passed, Wednesday step 1 not passed again. Thursday: step 1 a third time, with numbers she has not seen.
  p = await mk(); const fail = (c) => c.g && c.k !== 'build' ? 'wrong1' : 'right';
  await toDay(1); await doSec(1, 'place', (c) => c.k === 'info' ? 'right' : 'skip'); await doSec(1, 'fra', fail);
  await toDay(2); await doSec(2, 'fra', fail);
  await toDay(3); await R('6 rows at start'); console.log('6 ladder', await lad(3));
  const seen = await p.evaluate(() => { const q = d => window.__school.secs(d).find(s => s.id === 'fra').cards.filter(c => c.g).map(c => (c.q || c.ask || '') + '|' + JSON.stringify(c.options || c.items || '') ).join(' ## '); return [q(1) === q(2), q(1) === q(3), q(2) === q(3)]; });
  console.log('6 proof sets equal (Tue=Wed, Tue=Thu, Wed=Thu):', JSON.stringify(seen));
  await p.context().close();
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
