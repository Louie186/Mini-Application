// Web core 2026.12.7 (2026.12.79): Folder Check, Find (read only) and Smart Inbox are in LewsToolbox-Core.html; still Safe Edition
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const fs = require('fs'), path = require('path');
  const html = fs.readFileSync(path.join(__dirname, '..', 'tools', 'core-web', 'LewsToolbox-Core.html'), 'utf8');
  const find = html.slice(html.indexOf('/* ---------- Find:'), html.indexOf('/* ---------- Smart Inbox:'));
  const cv = (html.match(/const VERSION = "(\d+)\.(\d+)\.(\d+)"/) || []).slice(1).map(Number);
  ok(cv.length === 3 && (cv[0] * 10000 + cv[1] * 100 + cv[2]) >= 20261207, 'core version 2026.12.7 or later (' + cv.join('.') + ')');
  ok(['id="v-check"', 'id="v-find"', 'id="v-inbox"', 'data-v="find"', 'data-v="inbox"'].every(s => html.includes(s)), 'Folder Check, Find and Smart Inbox tabs are in the core');
  ok(find.length > 1000 && !/createWritable|removeEntry|\.move\(|runSteps|"readwrite"/.test(find), 'Find never writes: no write, remove, move or read-write folder');
  ok(/if \(await exists\(s\.to, s\.name\)\) throw new Error\("already there"\)/.test(html), 'a file already there is never overwritten');
  ok(!/eval\(|new Function|XMLHttpRequest|WebSocket|https?:\/\/(?!www\.w3\.org|schemas\.openxmlformats\.org)/.test(html) && !/powershell/i.test(html), 'no eval, no internet, no shell');
  const r = await page.evaluate(() => ({ v: LT.VERSION, n: LT.WHATS_NEW.some(w => w.items.some(t => t.indexOf('Web core') >= 0)) }));
  ok(/^2026\.12\.(79|[89]\d|\d{3})$/.test(r.v) && r.n, 'toolbox ' + r.v + ' says what is new about the web core');
};
