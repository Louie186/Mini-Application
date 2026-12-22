/* Test kit only: opens the Toolbox in Chromium with the pretend Windows, runs a test script, takes screenshots.
   node tests/run.js <test.js> [outdir]     (needs Playwright; NODE_PATH=$(npm root -g)) */
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const APP = path.resolve(__dirname, '..');
(async () => {
  const work = '/tmp/claude-0/hta-run'; fs.rmSync(work, { recursive: true, force: true }); fs.mkdirSync(work, { recursive: true });
  const seed = {};
  (function copy(rel) {
    for (const n of fs.readdirSync(path.join(APP, rel))) {
      const r = path.join(rel, n), full = path.join(APP, r);
      if (r.startsWith('tests') || r.startsWith('tools')) continue;
      if (fs.statSync(full).isDirectory()) { fs.mkdirSync(path.join(work, r), { recursive: true }); copy(r); continue; }
      const out = path.join(work, r.replace(/\.hta$/, '.html')); fs.copyFileSync(full, out);
      if (/\.(html|hta|js)$/.test(n)) seed[(work.slice(1) + '/' + r).replace(/\//g, '\\')] = fs.readFileSync(full, 'latin1');
    }
  })('');
  const mock = fs.readFileSync(path.join(__dirname, 'mock-windows.js'), 'utf8');
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-web-security'] });
  const ctx = await b.newContext({ viewport: { width: 1180, height: 700 } });
  await ctx.addInitScript('window.__SEED=' + JSON.stringify(seed) + ';\n' + mock);
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', d => { errors.push('DIALOG: ' + d.message().slice(0, 200)); d.accept(); });
  await page.goto('file://' + work + '/LewsToolbox.html'); await page.waitForTimeout(1500);
  await page.evaluate(() => { const b = document.getElementById('wnOk'); if (b) b.click(); });
  await page.evaluate(n98 => { var s = LT.settings(); s.askLog = false; if (!n98) { s.now98 = 1; s.dView = "list"; s.mtMode = "text"; } LT.saveSettings(s); }, !!process.env.NEW98 || /t151/.test(process.argv[2]));   // .98: the older tests look at the older layouts
  { const hf = page.frame({ url: /tabs\/home\.html/ }); if (hf) await hf.evaluate(() => { if (window.homeView) homeView('dash'); }); }   // Home opens on the Core; the older tests look at the Dashboard (t47 switches back)   // the "Log this to Transmittal?" question: only the tests about it switch it on   // the "What's new" note after an update
  const test = require(path.resolve(process.argv[2]));
  // drag with the real mouse (Playwright's dragAndDrop can miss a target near the bottom of a tab)
  const drag = async (fr, src, dst) => { const es = await fr.$(src), ez = await fr.$(dst);
    await es.scrollIntoViewIfNeeded(); await ez.scrollIntoViewIfNeeded(); await es.scrollIntoViewIfNeeded();   // both in sight (a target below the fold, a source scrolled away)
    const a = await es.boundingBox(), z = await ez.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 15, { steps: 5 });
    await page.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 10 }); await page.mouse.up(); };
  await test({ page, errors, work, drag, out: process.argv[3] || '/tmp/claude-0' });
  console.log(errors.length ? 'PAGE ERRORS:\n  ' + errors.join('\n  ') : 'no page errors');
  for (const e of errors) if (!/^DIALOG: /.test(e)) console.log('FAIL script error on the page: ' + e.slice(0, 200));   // a real script error fails the run (dialogs are fine)
  await b.close();
})().catch(e => { console.error('RUN FAILED', e); process.exit(1); });
