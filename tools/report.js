// Turn the site's records (the JSON that api.php "list" returns) into the text of papá's view, by loading the real app with those records.
// Used by tools/records.sh. Needs Playwright.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  if (!j.ok) { console.error('The site refused: ' + (j.error || 'unknown') + (j.error === 'bad_code' ? ' (the reader code is wrong, or config.php has no reader line of 16+ characters)' : '')); process.exit(2); }
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 900, height: 1200 } })).newPage();
  const app = 'file://' + path.resolve(__dirname, '../public/index.html');
  await p.goto(app); await p.evaluate((docs) => { docs.forEach(d => localStorage.setItem('ravi-day-' + d.id, JSON.stringify(d.data))); }, j.docs); await p.reload(); await p.waitForTimeout(300);
  const week = await p.evaluate(() => { const m = Object.keys(localStorage).filter(k => /^ravi-day-/.test(k)); return m.join(', '); });
  await p.click('#btnPapa'); await p.waitForTimeout(300);
  const text = await p.evaluate(() => Array.from(document.querySelectorAll('#papaRows .panel')).map(panel => Array.from(panel.children).filter(el => el.tagName !== 'BUTTON').map(el => { const sm = el.querySelector && el.querySelector('small'); const t = el.innerText.replace(/\s*\n\s*/g, ' · '); return (el.tagName === 'H2' ? '\n== ' + t + ' ==' : '  ' + t); }).join('\n')).join('\n'));
  console.log('Records on the site: ' + (j.docs.map(d => d.id).join(', ') || 'none')); console.log('The app in this checkout shows week: ' + week); console.log(text);
  await b.close();
})();
