// ACC (Autodesk Desktop Connector) folders: spotted by path / own list, Sort & copy asks first, no "(2)" copies, same name = a new version (old one kept for Undo), long paths + file types ACC won't take are skipped, copies go in batches with a pause; Find never makes (2) in ACC; Replace makes a new version; Settings + health check
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const ACC = 'C:\\Users\\lew\\DC\\ACCDocs\\Hub\\Akala\\Project Files\\Issued';
  await page.evaluate((ACC) => { const fs = window.__mockFs, add = (p, t, tm) => { fs.files[p.toLowerCase()] = { path: p, text: t || 'x', time: tm || Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
    add('P:\\Out\\' + N('10100-T1.pdf'), 'NEW CONTENT', Date.now());           // same name in ACC, different
    add(ACC + '\\' + N('10100-T1.pdf'), 'old content in acc', Date.now() + 3600e3);   // ACC date later (as ACC shows it)
    add('P:\\Out\\' + N('10200-T1.pdf')); add('P:\\Out\\' + N('10300-T1.pdf')); add('P:\\Out\\' + N('10400-T1.pdf')); add('P:\\Out\\' + N('10500-T1.pdf'));
    add('P:\\Out\\' + N('10600-T1.bak')); add('P:\\Out\\~$' + N('10700-T1.dwg'));
    add('P:\\Out\\' + N('10800-T1') + '-' + 'X'.repeat(170) + '.pdf');          // path too long once in ACC
  }, ACC);
  /* core */
  const k = await page.evaluate((ACC) => [LT.isAcc(ACC), LT.isAcc('C:\\Users\\lew\\BIM 360\\Hub\\x'), LT.isAcc('P:\\Out'), LT.accBlocked('a.bak'), LT.accBlocked('~$a.dwg'), LT.accBlocked('a.pdf'), LT.accLong('C:\\' + 'a'.repeat(250)), LT.accLong('C:\\a.pdf'), LT.accGuard(['P:\\Out'], 'x', 1)], ACC);
  ok(k[0] && k[1] && !k[2], 'ACC folders spotted by their Desktop Connector path (ACCDocs, BIM 360), a normal folder is not');
  ok(/temporary/.test(k[4]) && /\.bak/.test(k[3]) && k[5] == '' && /too long/.test(k[6]) && k[7] == '' && k[8] === true, 'file types ACC won\'t take + too-long paths are named; no question for a normal folder');
  await page.evaluate(() => { const c = LT.accCfg(); c.list = ['Q:\\Shared ACC']; c.batch = 2; c.pause = 1; LT.accSave(c); });
  ok(await page.evaluate(() => LT.isAcc('Q:\\Shared ACC\\Sub') && !LT.isAcc('Q:\\Shared ACCx')), 'Lew\'s own list: a folder marked as ACC (and inside it)');
  /* Sort & copy into ACC */
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'sort'); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { top.__nextFolder = 'P:\\Out'; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate((ACC) => { cfg.levels = []; save(); top.__nextFolder = ACC; window.__asked = []; window.confirm = m => { window.__asked.push(m); return true; }; window.alert = m => { window.__asked.push('ALERT ' + m); }; }, ACC);
  await s.evaluate(() => $('bDest').click()); await s.click('#bGo'); await page.waitForTimeout(500);
  const P = await s.evaluate(() => ({ h: $('planH').innerText, l: $('planL').innerText, it: PLAN.items.map(x => [x.f.name.slice(-12), x.g, x.what]) }));
  ok(/ACC folder/.test(P.h) && /batches of 2/.test(P.h), 'the plan says ☁ ACC folder · batches of 2: ' + P.h.replace(/\s+/g, ' ').slice(0, 160));
  const g = n => P.it.find(x => x[0].indexOf(n) >= 0) || [];
  ok(g('10100-T1.pdf')[1] == 'accver' && g('10100-T1.pdf')[2] == 'skip', 'same name already in ACC (dates can\'t be trusted): ⚠ you decide, skip until you pick');
  ok(g('10600-T1.bak')[1] == 'bad' && !g('10700-T1.dwg').length && P.it.some(x => /XXX\.pdf/.test(x[0]) && x[1] == 'bad'), '.bak and the too-long path: can\'t go (skipped); the ~$ lock file is never even read');
  ok(/too long/.test(P.l) || await s.evaluate(() => PLAN.items.some(x => /too long for ACC/.test(x.why))), 'the reason says: path too long for ACC');
  ok(await s.evaluate(() => { const it = PLAN.items.find(x => x.g == 'accver'); const o = rowOpts(it); return o.join() == 'skip,version' && !o.includes('both') && !o.includes('replace'); }), 'choices in ACC: skip / a new version – never "keep both" (… (2)) or "replace"');
  await s.evaluate(() => { PLAN.open = { accver: 1, bad: 1, look: 1 }; drawPlan(); }); await page.screenshot({ path: out + '/t120-plan.png' });
  await s.evaluate(() => { const it = PLAN.items.find(x => x.g == 'accver'); it.what = 'version'; it.chosen = true; drawPlan(); });
  await s.click('#plRun');
  ok(await s.evaluate(() => /ACC folder \(Autodesk Desktop Connector\)/.test(window.__asked[0] || '') && /whole team/.test(window.__asked[0]) && /green ticks/.test(window.__asked[0])), 'Run asks first: ☁ ACC folder, happens for the whole team, wait for green ticks');
  await page.waitForTimeout(400);
  ok(await s.evaluate(() => /Pausing so Desktop Connector can keep up/.test($('busy').innerText) && $('busy').style.display != 'none'), 'after a batch of 2: "Pausing so Desktop Connector can keep up…"');
  await page.waitForTimeout(3500);
  const R = await s.evaluate((ACC) => { const f = top.__mockFs.files, k = n => f[(ACC + '\\5013-KEO-T1-ZZ-SEC-INT-' + n).toLowerCase()]; return { v: k('10100-T1.pdf') && k('10100-T1.pdf').text, n: ['10200', '10300', '10400', '10500'].filter(x => k(x + '-T1.pdf')).length, two: Object.keys(f).some(p => /\(2\)/.test(p)), bak: !!k('10600-T1.bak'), done: window.__asked.some(m => /went into ACC/.test(m) && /green ticks/.test(m)) }; }, ACC);
  ok(R.v == 'NEW CONTENT' && R.n == 4, 'all went in (in batches): 4 new + 10100 copied OVER the one there = a new version in ACC');
  ok(!R.two && !R.bak, 'no "(2)" copies, the .bak not copied');
  ok(R.done, 'at the end: "went into ACC – wait for the green ticks before you move, rename or open them"');
  await s.evaluate(() => { window.__asked = []; }); await s.evaluate(() => undo());
  const U = await s.evaluate((ACC) => { const f = top.__mockFs.files, k = n => f[(ACC + '\\5013-KEO-T1-ZZ-SEC-INT-' + n).toLowerCase()]; return { q: window.__asked[0] || '', v: k('10100-T1.pdf') && k('10100-T1.pdf').text, n: ['10200', '10300'].filter(x => k(x + '-T1.pdf')).length }; }, ACC);
  ok(/UNDO/.test(U.q) && /DELETED from ACC/.test(U.q), 'Undo asks first and says the copies are DELETED from ACC');
  ok(U.v == 'old content in acc' && U.n == 0, 'Undo: the new ones removed, 10100 gets its old content back');
  /* Find into ACC: never (2) */
  await page.evaluate(() => LTMain.show('find')); await page.waitForTimeout(700);
  const f = page.frame({ url: /find\.html/ });
  ok(await f.evaluate(() => typeof copyTo == 'function'), 'Find tab open');
  const fr = await f.evaluate((ACC) => { window.__asked = []; window.confirm = m => { window.__asked.push(m); return true; }; window.alert = m => { window.__asked.push('ALERT ' + m); };
    const src = 'P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-10100-T1.pdf'; return new Promise(res => { cfg.roots = ['P:\\Out']; shown = [{ full: src, rec: { n: '5013-KEO-T1-ZZ-SEC-INT-10100-T1.pdf', sz: 11 } }]; SEL = {}; top.__nextFolder = ACC; copyTo(); setTimeout(() => res({ q: window.__asked.join(' || '), two: Object.keys(top.__mockFs.files).some(p => /\(2\)/.test(p)) }), 600); }); }, ACC);
  ok(/ACC folder/.test(fr.q) && /same name already in ACC - not copied/.test(fr.q) && !fr.two, 'Find into ACC: asks first; a same name is NOT copied as "(2)"');
  /* Replace by file type in ACC: the clean .nwd copied OVER the .nwc = a new version; no _Replaced, nothing deleted */
  const AM = 'C:\\Users\\lew\\DC\\ACCDocs\\Hub\\Akala\\Project Files\\Models';
  await page.evaluate((AM) => { const fs = window.__mockFs, add = (p, t, tm) => { fs.files[p.toLowerCase()] = { path: p, text: t, time: tm }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    add(AM + '\\5013-KEO-T1-ZZ-M3-ARC-00001.nwc', 'raw arc', Date.now() - 3600e3); add(AM + '\\5013-KEO-T1-ZZ-M3-ARC-00001.nwd', 'CLEAN arc', Date.now()); }, AM);
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(600); await c.selectOption('#fcSel', 'swap'); await page.waitForTimeout(600);
  const w = page.frame({ url: /swap\.html/ });
  await w.evaluate((AM) => { window.__asked = []; window.confirm = m => { window.__asked.push(m); return true; }; window.alert = m => { window.__asked.push('ALERT ' + m); }; top.__nextFolder = AM; }, AM); await w.click('#bFolder'); await w.click('#bGo'); await page.waitForTimeout(300);
  const W = await w.evaluate((AM) => { const f = top.__mockFs.files, g = k => f[(AM + '\\' + k).toLowerCase()]; return { q: window.__asked[0] || '', nwc: (g('5013-KEO-T1-ZZ-M3-ARC-00001.nwc') || {}).text, nwd: !!g('5013-KEO-T1-ZZ-M3-ARC-00001.nwd'), rep: Object.keys(f).some(p => /_replaced/.test(p) && p.indexOf(AM.toLowerCase()) == 0) }; }, AM);
  ok(/ACC folder/.test(W.q) && /new version/.test(W.q), 'Replace in ACC asks first and explains: copied over = a new version in ACC');
  ok(W.nwc == 'CLEAN arc' && W.nwd && !W.rep, 'Replace in ACC: the .nwc now has the clean content (new version), the .nwd kept, no _Replaced folder, nothing deleted');
  /* Settings + health check */
  await page.evaluate(() => LTMain.show('settings')); await page.waitForTimeout(700);
  const st = page.frame({ url: /settings\.html/ });
  ok(await st.evaluate(() => LT.$('accBatch').value == '2' && LT.$('accPause').value == '1'), 'Settings › ACC folders: batch + pause shown');
  await st.fill('#accBatch', '100'); await st.fill('#accPause', '20'); await st.click('#bAccSave');
  ok(await st.evaluate(() => LT.accCfg().batch == 100 && LT.accCfg().pause == 20), 'Save: batches of 100, 20 s pause');
  await st.click('#bHealth'); await page.waitForTimeout(500);
  ok(await st.evaluate(() => /ACC folders/.test(LT.$('hcRes').innerText) && /nothing of the Toolbox's own is in ACC/.test(LT.$('hcRes').innerText)), 'health check: ACC folders – nothing of the Toolbox\'s own is in ACC');
  await page.screenshot({ path: out + '/t120-settings.png' });
};
