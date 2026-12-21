// Live yard (2026.12.87, from branch kind-gates): Live yard tab + the yard-feed.js the Tracker writes, in the pretend Windows
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  const D = 'tmp\\claude-0\\hta-run\\LewsToolbox-data\\';
  const file = (n) => page.evaluate((p) => { const f = window.__mockFs.files[p.toLowerCase()]; return f ? f.text : null; }, n);
  const feed = async () => { const t = await file(D + 'yard-feed.js'); return t ? JSON.parse(t.replace(/^[\s\S]*?yardFeed\(/, '').replace(/\);\s*$/, '')) : null; };
  ok((await page.$$eval('.nb', b => b.map(x => x.textContent.trim()))).some(t => /Live yard/.test(t)), 'Live yard is in the side menu');
  ok(!!(await feed()), 'feed written when the Toolbox starts');
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600);
  const tf = page.frame({ url: /tracker\.html/ });
  await tf.evaluate(() => { data.view = 'open'; });
  for (const s of ['Model audit #Tower_1', 'Clash test !', 'Send sheets @Anna']) { await tf.fill('#quick', s); await tf.press('#quick', 'Enter'); }
  await tf.evaluate(() => { setStatus(data.tasks[1], 'Doing'); var d = new Date(); d.setDate(d.getDate() - 2); data.tasks[0].due = LT.iso(d); save(); });
  let f = await feed();
  const by = n => f.tasks.find(t => t.name.indexOf(n) == 0);
  ok(f.tasks.length == 3, 'feed has the 3 Tracker tasks');
  ok(by('Model audit').st == 'idle' && by('Model audit').late && by('Model audit').project == 'Tower 1', 'To do -> idle, late flag, project');
  ok(by('Clash test').st == 'loading' && by('Clash test').high, 'Doing -> loading, high priority');
  ok(by('Send sheets').st == 'idle' && by('Send sheets').waitOn == 'Anna', 'Waiting -> idle, waiting on Anna');
  await tf.evaluate(() => setStatus(data.tasks[1], 'Done')); f = await feed();
  ok(by('Clash test').st == 'deliver' && f.doneTotal == 1, 'Done -> deliver right after the tick');
  ok(/^window\.YARD_FEED = "file:\/\/\/tmp\/claude-0\/hta-run\/LewsToolbox-data\/yard-feed\.js";/.test(await file('tmp\\claude-0\\hta-run\\yard\\yard-where.js')), 'yard-where.js points at the feed');
  ok(await page.evaluate(() => LT.fileUrl('\\\\server\\share\\My #1\\a.js')) == 'file://server/share/My%20%231/a.js', 'network paths become file:// links');
  // the tab
  await page.click('.nb[data-k="yard"]'); await page.waitForTimeout(600);
  const y = page.frame({ url: /yard\.html/ });
  ok(await y.evaluate(() => LT.$('kIdle').innerText == '2' && LT.$('kLoad').innerText == '0' && LT.$('kDone').innerText == '1'), 'tab counts: 2 waiting, 0 doing, 1 done');
  ok(await y.evaluate(() => !LT.$('yFr').getAttribute('src') && LT.$('webY').style.display == 'none'), 'in the HTA the 3D page is never loaded in the tab (IE11 can\'t run it) - it opens in the browser');
  ok(!/\.Run\s*\(|cmd /.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'tabs', 'yard.html'), 'utf8')), 'Safe Edition: the tab never starts cmd or a browser by name');
  { const Y = require('fs').readFileSync(require('path').join(__dirname, '..', 'yard', 'yard.html'), 'utf8');
    ok(!/https?:\/\//.test(Y.replace(/<!--[\s\S]*?-->/g, '')) && !/fetch\(|XMLHttpRequest|WebSocket|googleapis/.test(Y), 'Safe Edition: the 3D yard page asks the internet for nothing (no web fonts, no fetch) (.93)');
    ok(/data-v="docks"/.test(Y) && /data-v="follow"/.test(Y) && /id="bFull"/.test(Y) && /function drive\(/.test(Y), 'yard page has the camera views, Expand and lane-keeping traffic (.93)'); }
  await page.screenshot({ path: out + '/h_yard.png' });
  // theme change writes the feed again
  await page.evaluate(() => { var s = LT.settings(); s.theme = 'slate'; LT.saveSettings(s); });
  ok((await feed()).theme == 'dark', 'Slate look -> dark yard');
};
