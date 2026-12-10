// Sort & copy: From card "Drawings" view (one line per drawing: file types, revision count, the latest in green) and
// progress bars in Into: green = the drawing is already there, red = still to come, "5/8" on every folder (Tower / Typology / Model), chips at the top
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const N = s => '5013-KEO-T1-ZZ-SEC-INT-' + s;
  await page.evaluate((n) => { const fs = window.__mockFs, add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: 'x' + p.length, time: t }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const W = 'P:\\WIP\\Issue\\', now = Date.now();
    ['30100-T1.pdf', '30100-T2.pdf', '30100-T2.dwg', '30110-T0.pdf', '30110-T1.pdf', '30110-T2.pdf', '30110-T2.dwg', '30110-T2.nwc', '30120-T2.pdf', '30140-T1.pdf', '30140-T1.dwg'].forEach((x, i) => add(W + n + x, now - i * 1000));
    add('P:\\IFC\\1BRA\\' + n + '30120-T1.pdf', now - 864e5); add('P:\\IFC\\' + n + '30130-T1.pdf', now - 864e5); add('P:\\IFC\\_Superseded\\' + n + '30150-T0.pdf', now - 864e5);
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (x, ty) => D[n + x] = { num: n + x, title: 'S ' + x, tower: 'T1', typo: ty, model: '', ok: true, inMidp: true };
    put('30100', '2BRA'); put('30110', '2BRA'); put('30120', '1BRA'); put('30130', '1BRA'); put('30140', '3BRA'); put('30150', '1BRA'); put('30160', '1BRA');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [{ id: 's1', name: 'T1 Sections', keys: [n + '30100', n + '30110', n + '30120', n + '30130', n + '30140', n + '30150', n + '30160'] }] });
  }, N(''));
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('sort')); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { cfg.levels = []; cfg.extra = []; cfg.pins = {}; cfg.latest = false; cfg.byDwg = false; cfg.target = {}; save(); top.__nextFolder = 'P:\\WIP\\Issue'; }); await s.click('#bFolder'); await page.waitForTimeout(300);
  await s.evaluate(() => { top.__nextFolder = 'P:\\IFC'; }); await s.click('#bDestI'); await page.waitForTimeout(300);
  // Drawings view
  ok(await s.evaluate(() => document.querySelectorAll('#fromL .ff').length == 11 && !document.querySelector('#fromL [data-dk]')), 'Files view: 11 lines (one per file)');
  await s.click('#fromSeg [data-v="1"]'); await page.waitForTimeout(150);
  const dv = await s.evaluate(() => { const r = [...document.querySelectorAll('#fromL [data-dk]')], x = r.find(e => /30110/.test(e.innerText)); return { n: r.length, types: [...x.querySelectorAll('.dwt')].map(e => e.innerText.toUpperCase()).join(','), rv: x.querySelector('.rvl').innerText, lt: x.querySelector('.rvl b.lt').innerText, foot: $('fromF').innerText, saved: cfg.byDwg }; });
  ok(dv.n == 4 && dv.types == 'DWG,NWC,PDF' && /3 revs/.test(dv.rv) && /T0 · T1 · T2/.test(dv.rv) && /5 files/.test(dv.rv) && dv.lt == 'T2' && /4 drawing\(s\) \(11 files\)/.test(dv.foot) && dv.saved, 'Drawings view: 4 lines; 30110 = DWG NWC PDF, "3 revs T0 · T1 · T2" (T2 green), 5 files; foot "4 drawing(s) (11 files)" (' + dv.rv + ')');
  const dk = await s.evaluate(() => [...document.querySelectorAll('#fromL [data-dk]')].find(e => /30110/.test(e.innerText)).getAttribute('data-dk'));
  await s.click('#fromL [data-dk="' + dk + '"]'); await page.waitForTimeout(100);
  ok(await s.evaluate(() => Object.keys(SEL).length == 5 && /1 selected<\/b> = 5 file/.test($('fromF').innerHTML) && document.querySelector('#fromL .dw.sel')), 'click a drawing line: its 5 files picked ("1 selected = 5 file(s)")');
  const dk2 = await s.evaluate(() => [...document.querySelectorAll('#fromL [data-dk]')].find(e => /30140/.test(e.innerText)).getAttribute('data-dk'));
  await s.click('#fromL [data-dk="' + dk2 + '"]', { modifiers: ['Control'] }); await page.waitForTimeout(100);
  ok(await s.evaluate(() => Object.keys(SEL).length == 7), 'Ctrl+click another drawing adds its files (7)');
  await s.check('#latest'); await page.waitForTimeout(150);
  ok(await s.evaluate(() => { const x = [...document.querySelectorAll('#fromL [data-dk]')].find(e => /30110/.test(e.innerText)); return /3 revs/.test(x.innerText) && /3 files/.test(x.innerText); }), 'latest revision only: still "3 revs" (all in the folder), 3 files (the latest of each type)');
  await s.uncheck('#latest'); await page.waitForTimeout(100);
  await s.evaluate(() => { SEL = {}; paintSel(); }); await page.waitForTimeout(100);   // nothing picked = the whole folder (picks only project their own folders)
  // progress, plain (no sorting): against the drawings in From
  ok(await s.evaluate(() => /The drawings in From/.test($('bTgt').innerText) && /1\/4/.test($('pgTop').innerText) && /still to come/.test($('pgTop').innerText) && /1\/4<\/b> of your list/.test($('intoF').innerHTML)), 'no list: progress against the drawings in From - 1/4 already in IFC (30120 is in IFC\\1BRA)');
  // against My set, sorted by Typology
  await s.evaluate(() => { cfg.target = { kind: 'set', set: 's1' }; cfg.levels = [{ id: 'typo' }]; save(); draw(); }); await page.waitForTimeout(200);
  const pg = await s.evaluate(() => { const row = n => [...document.querySelectorAll('#tree .tf.pg')].find(e => e.querySelector('input').value == n); const g = r => r ? r.querySelector('.pgn').innerText + '|' + r.querySelector('.pbg i').style.width : '';
    return { b1: g(row('1BRA')), b2: g(row('2BRA')), b3: g(row('3BRA')), chips: [...document.querySelectorAll('#pgTop .pch')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' | '), red: [...document.querySelectorAll('#tree .tcm.td')].map(e => e.innerText).join(';'), grn: [...document.querySelectorAll('#tree .tcm.dn')].map(e => e.innerText).join(';'), lbl: $('bTgt').innerText }; });
  ok(pg.b1 == '2/4|50%' && pg.b2 == '0/2|0%' && pg.b3 == '0/1|0%', 'bars with d/t on each typology folder: 1BRA 2/4 (50% green), 2BRA 0/2, 3BRA 0/1 (' + [pg.b1, pg.b2, pg.b3].join(' ') + ')');
  ok(/1BRA 2\/4/.test(pg.chips) && /All 2\/7 · 29%/.test(pg.chips) && /T1 Sections/.test(pg.lbl), 'chips at the top: 1BRA 2/4 … All 2/7 · 29%; step 3 shows My set "T1 Sections"');
  ok(/30160/.test(pg.red) && /30150/.test(pg.red) && /1 more of the list already there/.test(pg.grn), 'red "still to come" for list drawings not there (30160, and 30150 - only in _Superseded); "1 more already there" (30130)');
  ok(await s.evaluate(() => document.querySelectorAll('#tree .tfl.td').length == 10 && document.querySelectorAll('#tree .tfl.dn').length == 1), 'file lines: green when the drawing is already there (30120), red when not');
  await page.screenshot({ path: out + '/m_sort_progress.png' });
  // copy everything: bars fill
  await s.evaluate(() => { window.confirm = () => true; }); await s.click('#bGo'); await page.waitForTimeout(300); await s.click('#plRun'); await page.waitForTimeout(1200);
  const af = await s.evaluate(() => [...document.querySelectorAll('#pgTop .pch')].map(e => e.innerText).join(' ') + ' / ' + (PLAN ? 'plan open' : 'no plan') + ' / ' + Object.keys(top.__mockFs.files).filter(k => /^p:..ifc/.test(k)).length); ok(/All 5\/7/.test(af), 'after copying: All 5/7 (the bars fill) ' + af);
  await s.evaluate(() => { cfg.target = { kind: 'none' }; save(); draw(); }); await page.waitForTimeout(150);
  ok(await s.evaluate(() => !document.querySelector('#tree .tf.pg') && $('pgTop').style.display == 'none'), '"No bars": the bars are gone');
};
