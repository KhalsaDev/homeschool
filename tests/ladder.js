const { chromium } = require('playwright');
const W = +(process.env.W || 390), H = +(process.env.H || 760), SHOTS = process.env.SHOTS === '1';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const mk = async () => { const ctx = await b.newContext({ viewport: { width: W, height: H } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); await p.goto((process.env.APP_URL || 'file://' + require('path').resolve(__dirname, '../public/index.html'))); await p.waitForTimeout(400); return p; };
  let p = await mk();
  // ---------- content check
  const cc = await p.evaluate(() => { const S = window.__school.secs(1); const bad = []; const sum = S.map(s => {
      let g = 0; s.cards.forEach((c, i) => { if (c.g) g++;
        if (c.k === 'num') { let hit = 0; if (c.n === 1) { for (let a = 0; a < 1000; a++) if (c.ok([a])) hit++; if (hit !== 1) bad.push(s.id + i + ' num1 hits ' + hit); } else { let any = false; for (let x = 0; x < 60 && !any; x++) for (let y = 1; y < 60; y++) if (c.ok([x, y])) { any = true; break; } if (!any) bad.push(s.id + i + ' num2 no solution'); } }
        if (c.k === 'choice' && !(c.correct >= 0 && c.correct < c.options.length)) bad.push(s.id + i + ' choice');
        if (c.k === 'build') { const f = c.fig; const S0 = { k: f.t === 'cut' ? [f.sol[0], f.sol[1] || 1] : [1, 1] };
          if (f.t === 'cut' && f.B && f.A[1] * S0.k[0] !== f.B[1] * S0.k[1]) bad.push(s.id + i + ' cut sol mismatch');
          const list = typeof c.write === 'function' ? c.write(S0) : c.write; const wv = [];
          list.forEach((w, j) => { const v = typeof w.sol === 'function' ? w.sol(wv) : w.sol; const ok = w.ok ? w.ok(v, wv) : true; if (!ok || !v || v.some(x => !Number.isInteger(x) || x < 0)) bad.push(s.id + i + ' phase ' + j + ' sol ' + JSON.stringify(v)); const d = w.done(v, wv); if (!d) bad.push(s.id + i + ' done'); const sm = typeof w.sum === 'function' ? w.sum(wv) : w.sum; if ((sm.match(/class="slot"/g) || []).length !== w.n) bad.push(s.id + i + ' slots'); wv.push(v); }); }
      }); return s.id + ':' + s.cards.length + (g ? ' gate ' + g : ''); }); return { sum, bad }; });
  console.log('CONTENT', JSON.stringify(cc));
  const shot = async (name) => { if (SHOTS) await p.screenshot({ path: require('path').resolve(__dirname, 'shots', name + '.png') }); };
  const cur = () => p.evaluate(() => window.__school.cur());
  const type = async (vals) => { for (let s = 0; s < vals.length; s++) { if (s) await p.click('#keyTab'); for (const ch of String(vals[s])) await p.click(`#pad [data-k="${ch}"]`); } };
  // walk one section. mode(card, idx) -> 'right' | 'wrong1' (wrong once, then right) | 'miss' (one-try sections: wrong answer) | 'skip'
  const walk = async (secId, mode, shots) => { let steps = 0; const wronged = {};
    for (let g = 0; g < 900; g++) {
      if (await p.isHidden('#vRun')) return steps; steps++;
      const c0 = await cur(); if (!c0) return steps;
      const info = await p.evaluate(([id, i, k]) => { const c = window.__school.secs(1).find(s => s.id === id).cards[i]; const o = { k: c.k, n: c.n, correct: c.correct, nopt: c.options ? c.options.length : 0, items: c.items, g: !!c.g, r: c.r || 0, ticked: document.getElementById('tick').classList.contains('on') };
        if (c.k === 'num') { let a = null; if (c.n === 1) { for (let x = 0; x < 1000 && a === null; x++) if (c.ok([x])) a = [x]; } else { for (let x = 0; x < 60 && a === null; x++) for (let y = 1; y < 60; y++) if (c.ok([x, y])) { a = [x, y]; break; } } o.a = a; }
        if (c.k === 'build') { const f = c.fig; o.fig = { t: f.t, sol: f.sol, need: f.need, n: f.n, d: f.d, max: f.max }; const S = { k: k || (f.t === 'cut' ? [f.sol[0], f.sol[1] || 1] : [1, 1]) }; const list = typeof c.write === 'function' ? c.write(f.t === 'cut' ? { k: [f.sol[0], f.sol[1] || 1] } : S) : c.write; const wv = []; o.sols = list.map(w => { const v = typeof w.sol === 'function' ? w.sol(wv) : w.sol; wv.push(v); return v; }); }
        return o; }, [secId, c0.i, null]);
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
  const openSec = async (id) => { const ids = await p.evaluate(() => window.__school.secs(1).map(s => s.id)); await p.click(`#secRows .rowbtn:nth-child(${ids.indexOf(id) + 1})`); await p.waitForTimeout(80); };
  const endInfo = async () => (await p.isVisible('#vEnd')) ? (await p.textContent('#endTitle')) + ' | ' + (await p.textContent('#endLead')) + ' | ' + (await p.textContent('#endTiles')).replace(/\s+/g, ' ') : 'NOT ENDED: ' + (await p.isVisible('#vRun') ? await p.textContent('#runCount') : 'day view');
  const rows = async () => p.evaluate(() => Array.from(document.querySelectorAll('#secRows .rowbtn')).map(r => r.querySelector('.n').firstChild.textContent + ' [' + r.querySelector('.s').textContent + '] ' + r.querySelector('.go').textContent + (r.classList.contains('lock') ? ' LOCK' : '') + (r.classList.contains('now') ? ' NOW' : '')));
  const back = async () => { if (await p.isVisible('#vEnd')) await p.click('#endBack'); else if (await p.isVisible('#vRun')) await p.click('#runBack'); await p.waitForTimeout(60); };
  const toTue = async () => { await p.click('#dayRows .rowbtn:nth-child(2)'); await p.waitForTimeout(100); };

  // ---------- scenario A: check puts her on step 5; she passes 5 and 6
  await toTue(); if (SHOTS) await shot('day0');
  await openSec('recall'); console.log('A recall steps', await walk('recall'), '→', await endInfo()); await back();
  await openSec('place'); console.log('A place steps', await walk('place', (c) => c.r >= 5 ? 'miss' : 'right', { 'place:0:0': 'place_intro', 'place:1:0': 'place_choice', 'place:3:0': 'place_line', 'place:4:0': 'place_num', 'place:11:0': 'place_sym' }), '→', await endInfo()); if (SHOTS) await shot('place_end'); await back();
  console.log('A rows after check:\n  ' + (await rows()).join('\n  ')); if (SHOTS) await shot('day_after_check');
  console.log('A ladder', JSON.stringify(await p.evaluate(() => { const L = window.__school.ladder(1); return { start: L.start, st: L.st, miss: L.miss }; })));
  await openSec('fre'); console.log('A fre steps', await walk('fre', null, { 'fre:0:0': 'e_steps', 'fre:1:0': 'e_est', 'fre:2:0': 'e_cut0', 'fre:2:1': 'e_cut1', 'fre:2:3': 'e_cut3', 'fre:3:0': 'e_linechoice', 'fre:4:0': 'e_piecut0', 'fre:4:1': 'e_piecut1', 'fre:8:1': 'e_write1', 'fre:8:3': 'e_write3', 'fre:12:0': 'e_gate_est', 'fre:13:0': 'e_gate_sym', 'fre:22:0': 'e_note', 'fre:23:0': 'e_tell' }), '→', await endInfo()); if (SHOTS) await shot('e_end'); await back();
  await openSec('frf'); console.log('A frf steps', await walk('frf', null, { 'frf:0:0': 'f_steps', 'frf:1:0': 'f_class', 'frf:4:1': 'f_write', 'frf:6:0': 'f_line2' }), '→', await endInfo()); await back();
  console.log('A rows at end:\n  ' + (await rows()).join('\n  ')); console.log('A lead:', await p.textContent('#dayLead'));
  await p.click('#dayBack'); await p.click('#btnPapa'); await p.waitForTimeout(200); const pt = await p.textContent('#papaRows'); console.log('A papa:', pt.slice(pt.indexOf('Tuesday'), pt.indexOf('Tuesday') + 700)); if (SHOTS) await p.screenshot({ path: require('path').resolve(__dirname, 'shots', 'papa.png'), fullPage: false });
  await p.context().close();

  // ---------- scenario B: she skips everything in the check → step 1; fails step 1's proof
  p = await mk(); await toTue();
  await openSec('place'); console.log('B place steps', await walk('place', (c) => c.k === 'info' ? 'right' : 'skip'), '→', await endInfo()); await back();
  console.log('B ladder', JSON.stringify(await p.evaluate(() => { const L = window.__school.ladder(1); return { start: L.start, st: L.st, miss: L.miss }; })));
  await openSec('fra'); console.log('B fra steps', await walk('fra', (c) => c.g && c.k !== 'build' ? 'wrong1' : 'right', { 'fra:0:0': 'a_steps0', 'fra:1:0': 'a_line', 'fra:3:0': 'a_dot', 'fra:4:0': 'a_bars', 'fra:6:0': 'a_pies', 'fra:9:0': 'a_peek', 'fra:22:0': 'a_order' }), '→', await endInfo()); if (SHOTS) await shot('a_end_fail'); await back();
  console.log('B rows:\n  ' + (await rows()).slice(0, 9).join('\n  '));
  // tapping a locked row
  await p.click('#secRows .rowbtn.lock'); console.log('B locked tap lead:', await p.textContent('#dayLead'), '| still day view:', await p.isVisible('#vDay'));
  await p.context().close();

  // ---------- scenario C: start at 1 (one miss on step 1), pass 1 and 2 → step 3 waits for another day; also walk b, c, d content
  p = await mk(); await toTue();
  await openSec('place'); await walk('place', (c, i) => i === 1 ? 'miss' : 'right'); await back();
  for (const id of ['fra', 'frb']) { await openSec(id); console.log('C', id, 'steps', await walk(id, null, { 'frb:0:0': 'b_steps', 'frb:1:0': 'b_cut0', 'frb:1:1': 'b_cut1', 'frb:2:0': 'b_pie0', 'frb:2:1': 'b_pie1', 'frb:5:0': 'b_line', 'frb:8:0': 'b_peek' }), '→', await endInfo()); await back(); }
  console.log('C rows:\n  ' + (await rows()).slice(0, 9).join('\n  '));
  await p.context().close();

  // ---------- scenario D: start at 3; walk c and d
  p = await mk(); await toTue();
  await openSec('place'); await walk('place', (c) => c.r >= 3 ? 'miss' : 'right'); await back();
  for (const id of ['frc', 'frd']) { await openSec(id); console.log('D', id, 'steps', await walk(id, null, { 'frc:0:0': 'c_steps', 'frc:1:0': 'c_shade0', 'frc:1:1': 'c_shade1', 'frc:2:0': 'c_jump0', 'frc:2:1': 'c_jump1', 'frc:3:0': 'c_pie0', 'frc:3:1': 'c_pie1', 'frc:5:0': 'c_words', 'frc:7:0': 'c_peek', 'frd:0:0': 'd_steps', 'frd:2:0': 'd_cut0', 'frd:2:1': 'd_cut1', 'frd:3:0': 'd_pie0', 'frd:7:1': 'd_write1', 'frd:7:2': 'd_write2' }), '→', await endInfo()); await back(); }
  console.log('D rows:\n  ' + (await rows()).slice(0, 9).join('\n  '));
  await p.context().close();
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
