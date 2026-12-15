// Folder Check never reads put-away folders: Superseded / _Superseded / _Replaced, the Superseded tool's central folder, and Lew's own list (names or full paths)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = '5013-KEO-T1-ZZ-SEC-INT-';
    add('C:\\Iss\\' + N + '30110-T1.pdf'); add('C:\\Iss\\PDF\\' + N + '30120-T1.pdf');
    add('C:\\Iss\\Superseded\\' + N + '30110-T0.pdf'); add('C:\\Iss\\_Superseded\\' + N + '30120-T0.pdf');
    add('C:\\Iss\\OldRevs\\' + N + '30110-D2.pdf');              // the central folder set in Superseded
    add('C:\\Iss\\Archive\\' + N + '30120-D1.pdf');              // Lew's own list (a name)
    add('C:\\Iss\\PDF\\Temp\\' + N + '30120-D0.pdf');            // Lew's own list (a full path)
    LT.saveJson(LT.dataPath('superseded.json'), { central: 'C:\\Iss\\OldRevs' });
  });
  ok(await page.evaluate(() => LT.skipDir('C:\\Iss\\Superseded') && LT.skipDir('C:\\Iss\\_Superseded') && LT.skipDir('C:\\x\\_Replaced') && LT.skipDir('C:\\x\\_Deleted') && LT.skipDir('C:\\Iss\\OldRevs') && LT.skipDir('C:\\Iss\\OldRevs\\T1') && !LT.skipDir('C:\\Iss\\PDF') && !LT.skipDir('C:\\Iss\\OldRevs2')), 'always skipped: Superseded, _Superseded, _Replaced, _Deleted, the central folder (and inside it) - not look-alikes');
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('contents')); await page.waitForTimeout(700);
  const k = page.frame({ url: /contents\.html/ });
  ok(await k.evaluate(() => /Not read:/.test($('skipL').innerText) && /Superseded/.test($('skipL').innerText) && /OldRevs \(folder\)/.test($('skipL').innerText)), 'step 1 says which folders are not read: ' + await k.evaluate(() => $('skipL').innerText));
  // own list via "change"
  await k.evaluate(() => { k_prompt = window.prompt; window.prompt = () => 'Archive, C:\\Iss\\PDF\\Temp'; document.querySelector('#skipL a').click(); });
  ok(await k.evaluate(() => /Archive/.test($('skipL').innerText) && /Temp \(folder\)/.test($('skipL').innerText) && LT.readJson(LT.dataPath('skipfolders.json')).list.length == 2), '"change": Archive + C:\\Iss\\PDF\\Temp added and saved');
  await k.evaluate(() => { cfg.folder = 'C:\\Iss'; cfg.subs = true; save(); paths(); run(); }); await page.waitForTimeout(500);
  const txt = await k.evaluate(() => document.body.innerText);
  ok(/30110/.test(txt) && /30120/.test(txt), 'Contents reads the drawings in the folder');
  ok(!/\bT0\b/.test(await k.evaluate(() => $('res').innerText)) && !/D2|D1|D0/.test(await k.evaluate(() => $('res').innerText)), 'no T0 / D2 / D1 / D0 from Superseded, _Superseded, OldRevs, Archive or PDF\\Temp');
  // Quick check: no duplicates / revision clashes from those folders
  await c.evaluate(() => setView('quick')); await page.waitForTimeout(700);
  const q = page.frame({ url: /quick\.html/ });
  await q.evaluate(() => { top.__nextFolder = 'C:\\Iss'; }); await q.click('#pFold'); await q.click('#fAdd');
  await q.evaluate(() => { document.onclick(); cfg.against = { kind: 'folder' }; cfg.types = ['pdf']; cfg.subs = true; save(); bar(); });
  await q.click('#bRun'); await page.waitForTimeout(400);
  ok(await q.evaluate(() => M.files == 2 && M.dup.length == 0), 'Quick check: 2 files read, 0 duplicates (files read: ' + await q.evaluate(() => M.files) + ')');
  ok(await q.evaluate(() => /Not read:/.test($('skipL').innerText) && /Archive/.test($('skipL').innerText)), 'Quick check shows the same Not read line');
  await page.screenshot({ path: out + '/m_skip_folders.png' });
};
