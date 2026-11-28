// Safe Edition: every page loads core\lt-transmittal.js itself; if it's missing, a clear message (nothing is loaded or run from a file by itself)
const fs = require('fs'), path = require('path');
module.exports = async ({ page }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const root = path.join(__dirname, '..'), pages = [];
  const walk = d => fs.readdirSync(d).forEach(f => { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (f != 'tests') walk(p); } else if (/\.(html|hta)$/.test(f)) pages.push(p); });
  walk(root);
  const miss = pages.filter(p => { const s = fs.readFileSync(p, 'utf8'); return /core\/lt-core\.js/.test(s) && !/core\/lt-transmittal\.js/.test(s); });
  ok(!miss.length, 'every page with lt-core.js also loads lt-transmittal.js' + (miss.length ? ': missing in ' + miss.join(', ') : ''));
  await page.click('.nb[data-k="register"]'); await page.waitForTimeout(400);
  const f = page.frame({ url: /register\.html/ });
  ok(await f.evaluate(() => /RORD|s\.log/.test('' + LT.trIssued)), 'normal load: the real helpers are used');
  await f.evaluate(() => new Promise(r => { const s = document.createElement('script'); s.src = '../core/lt-core.js'; s.onload = r; document.head.appendChild(s); }));
  const r = await f.evaluate(() => { window.__al = ''; window.alert = m => { window.__al = m; }; try { LT.trIssued(); return 'no error'; } catch (e) { return e.message + ' | ' + window.__al; } });
  ok(/didn't load/.test(r) && /replace the whole LewsToolboxHTA folder/.test(r), 'without the file: a clear message, nothing loaded by itself (' + r.split('\n')[0] + ')');
};
