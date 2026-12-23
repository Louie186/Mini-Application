// Folder Check > Sort into folders: tick groupings in any order (Tower, Typology, file type, series, scope, your own rules, a Register column...), see the folders, rename one, copy / move, Undo, saved sortings; Drawing Register Scope column
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.evaluate(() => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const N = s => '5013-KEO-' + s;
    ['T1-ZZ-SEC-INT-10100-T1.pdf', 'T1-ZZ-SEC-INT-10100-T1.dwg', 'T1-ZZ-SEC-INT-10100-T0.pdf', 'T1-ZZ-PLN-INT-20100-T1.pdf', 'T1-ZZ-PLN-INT-20100-T1.ifc', 'T2-ZZ-PLN-INT-30100-T2.pdf', 'T2-ZZ-PLN-INT-30100-T2.dwf'].forEach(n => add('P:\\Issue\\' + N(n)));
    add('P:\\Issue\\Markups\\MARKUP ' + N('T1-ZZ-SEC-INT-10100') + '.pdf'); add('P:\\Issue\\notes.txt');
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Akala' }], current: 'p1' });
    const D = {}, put = (n, tower, typo, cat, scope, zone) => { D[N(n)] = { num: N(n), title: 'x', tower, typo, cat, scope, ok: true, inMidp: true, zone }; };
    put('T1-ZZ-SEC-INT-10100', 'T1', '1BRA', 'APARTMENTS', 'Interiors', 'North'); put('T1-ZZ-PLN-INT-20100', 'T1', '2BRB', 'APARTMENTS', 'Interiors', 'South'); put('T2-ZZ-PLN-INT-30100', 'T2', '1BRA', 'AMENITIES', 'Landscape');
    LT.saveJson(LT.registerFile('p1'), { name: 'Akala', drawings: D, models: [], sets: [] }); });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ });
  ok(await c.evaluate(() => [...$('fcSel').options].some(o => o.value == 'sort' && /Sort & copy/.test(o.text)) && ![...$('fcSel').options].some(o => o.value == 'twin')), 'Folder Check > View: ⇄ Sort & copy (Sort into folders and Two folders in one)');
  await c.selectOption('#fcSel', 'sort'); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { top.__nextFolder = 'P:\\Issue'; }); await s.click('#bFolder'); await page.waitForFunction(() => true); await page.waitForTimeout(300);
  ok(await s.evaluate(() => FILES.length == 9 && /9 file\(s\)/.test($('readN').innerText) && /8 found in the Drawing Register/.test($('readN').innerText)), 'reads the folder (with subfolders): 9 files, 8 known to the Register: ' + await s.evaluate(() => $('readN').innerText));
  const chips = await s.evaluate(() => [...document.querySelectorAll('#chips .gch')].map(x => x.innerText.trim()));
  ok(['Tower', 'Typology', 'Model', 'Section', 'Scope', 'File type', 'Series', 'Revision', 'Part of the number'].every(x => chips.includes(x)) && chips.some(x => /Zone \(Register\)/.test(x)), 'groupings to tick, incl. any other Register column (Zone): ' + chips.join(', '));
  const paths = () => s.evaluate(() => picked().map(f => pathOf(f).map(p => p.name).join('/') + '/' + f.ext).sort().join(' | '));
  ok(/T1\/1BRA\/pdf/.test(await paths()) && /No tower\/No typology\/txt/.test(await paths()), 'default Tower › Typology; files with no value go to "No tower"');
  /* untick Typology, tick File type then Series: Tower › File type › Series */
  await s.click('#chips input[data-g="typo"]'); await s.click('#chips input[data-g="type"]'); await s.click('#chips input[data-g="series"]');
  ok(await s.evaluate(() => cfg.levels.map(l => l.id).join() == 'tower,type,series' && /Tower.*File type.*Series/.test($('lv').innerText)), 'combination ticked in order: Tower › File type › Series');
  const p1 = await paths();
  ok(/T1\/PDF\/10000 series\/pdf/.test(p1) && /T1\/PDF\/20000 series/.test(p1) && /T2\/DWF\/30000 series/.test(p1) && /T1\/IFC\/20000 series/.test(p1), 'series from the drawing sequence: 10000 / 20000 / 30000');
  await s.selectOption('#lv select[data-op="2"]', '1000');
  ok(/10000 series/.test(await paths()), 'series step can be 1000s (10100 → 10000)');
  /* move Series to the top */
  await s.click('#lv [data-mv="2|-1"]'); await s.click('#lv [data-mv="1|-1"]');
  ok(await s.evaluate(() => cfg.levels.map(l => l.id).join() == 'series,tower,type'), '◀ moves a level up: Series › Tower › File type');
  /* scope and a Register column */
  await s.evaluate(() => { cfg.levels = [{ id: 'scope' }, { id: 'reg:zone' }]; save(); draw(); });
  const p2 = await paths(); ok(/Interiors\/North\//.test(p2) && /Landscape\/No zone\//.test(p2), 'Scope (Register column) and Zone (any other Register column): ' + p2.split(' | ')[0]);
  /* only types + latest revision */
  await s.evaluate(() => { cfg.levels = [{ id: 'tower' }, { id: 'type' }]; save(); draw(); }); await s.fill('#types', 'pdf'); await s.press('#types', 'f'); await s.press('#types', 'Backspace'); await s.check('#latest');
  ok(await s.evaluate(() => picked().length == 4 && !picked().some(f => /T0\.pdf/.test(f.name)) && picked().some(f => /MARKUP/.test(f.name))), 'only PDF, latest revision only: 4 files (10100-T0 left out; the markup is its own file)');
  /* rename a folder in the preview */
  await s.evaluate(() => { const i = [...document.querySelectorAll('#tree input.fnm')].find(x => x.value == 'T1'); i.value = 'Tower 1'; i.onchange ? i.onchange() : $('tree').onchange({ target: i }); });
  ok(/Tower 1\/PDF/.test(await paths()), 'rename a folder in the preview: T1 → Tower 1 (kept for next time)');
  await s.evaluate(() => $('bOpenAll').click()); await page.screenshot({ path: out + '/m_sort.png' });
  /* copy */
  await s.evaluate(() => { top.__nextFolder = 'P:\\Sorted'; }); await s.evaluate(() => $('bDest').click()); await s.click('#bGo'); await page.waitForTimeout(200);
  ok(await s.evaluate(() => /Checked: Copy 4 file\(s\)/.test($('planH').innerText) && /new there/.test($('planL').innerText) && !$('plRun').disabled), 'Check first: the plan (4 new there) before anything is copied');
  await s.click('#plRun'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\Sorted\\Tower 1\\PDF\\5013-KEO-T1-ZZ-SEC-INT-10100-T1.pdf') && LT.fso.FileExists('P:\\Sorted\\T2\\PDF\\5013-KEO-T2-ZZ-PLN-INT-30100-T2.pdf') && LT.fso.FileExists('P:\\Issue\\5013-KEO-T1-ZZ-SEC-INT-10100-T1.pdf')), 'Copy: files copied into Tower 1\\PDF, T2\\PDF...; originals stay');
  await s.click('#bGo'); await s.waitForFunction(() => $('plRun').disabled && /already there/.test($('planL').innerText), null, { timeout: 5000 }).catch(() => { });
  ok(await s.evaluate(() => $('plRun').disabled && /already there/.test($('planL').innerText) && ltSort.tagOf(picked()[0]).g == 'same'), 'run again: all = already there (the same file), nothing to run - nothing overwritten');
  await s.click('#plClear');
  /* undo needs the last run - copy once more into a new place, then undo */
  await s.evaluate(() => { top.__nextFolder = 'P:\\Sorted2'; }); await s.evaluate(() => $('bDest').click()); await s.click('#bGo'); await page.waitForTimeout(200); await s.click('#plRun'); await page.waitForTimeout(200);
  await s.click('#bUndo'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => !LT.fso.FileExists('P:\\Sorted2\\Tower 1\\PDF\\5013-KEO-T1-ZZ-SEC-INT-10100-T1.pdf') && LT.fso.FileExists('P:\\Issue\\5013-KEO-T1-ZZ-SEC-INT-10100-T1.pdf')), 'Undo: the copies are removed, originals untouched');
  /* My grouping (your own rules) */
  await s.uncheck('#latest'); await s.fill('#types', ''); await s.press('#types', 'a'); await s.press('#types', 'Backspace');
  await s.evaluate(() => $('bMine').click()); await s.fill('#cgName', 'Kind'); await s.fill('#cgRules div:nth-child(1) input:nth-of-type(1)', 'Markups'); await s.fill('#cgRules div:nth-child(1) input:nth-of-type(2)', 'MARKUP');
  await s.click('#cgAdd'); await s.fill('#cgRules div:nth-child(2) input:nth-of-type(1)', 'Models'); await s.selectOption('#cgRules div:nth-child(2) select', 'ends'); await s.fill('#cgRules div:nth-child(2) input:nth-of-type(2)', '-T1'); await s.fill('#cgOther', 'Drawings'); await s.click('#cgOk');
  const p3 = await s.evaluate(() => picked().map(f => pathOf(f).map(p => p.name).join('/') + ' ' + f.name).join(' | '));
  ok(/Markups MARKUP/.test(p3) && /Models 5013-KEO-T1-ZZ-SEC-INT-10100-T1\.dwg/.test(p3) && /Drawings notes\.txt/.test(p3) && await s.evaluate(() => /★ Kind/.test($('chips').innerText)), 'My grouping (rules): Markups / Models / everything else → Drawings; it becomes a grouping to tick (★ Kind)');
  /* saved sortings */
  await s.evaluate(() => { cfg.levels = [{ id: 'tower' }, { id: 'type' }]; save(); draw(); window.prompt = () => 'Tower > Type'; });
  await s.click('#bPre'); await s.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Save this sorting/.test(m.innerText)).click(); });
  await s.evaluate(() => { cfg.levels = [{ id: 'rev' }]; save(); draw(); }); await s.click('#bPre'); await s.evaluate(() => { [...document.querySelectorAll('#menu .mi')].find(m => /Tower > Type/.test(m.innerText)).click(); });
  ok(await s.evaluate(() => cfg.levels.map(l => l.id).join() == 'tower,type'), '★ Saved: save a sorting and use it again');
  /* move */
  await s.evaluate(() => { cfg.levels = [{ id: 'type' }]; save(); top.__nextFolder = 'P:\\ByType'; }); await s.evaluate(() => $('bDest').click()); await s.check('#mMove'); await s.click('#bGo'); await page.waitForTimeout(300); await s.click('#plRun'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\ByType\\DWF\\5013-KEO-T2-ZZ-PLN-INT-30100-T2.dwf') && !LT.fso.FileExists('P:\\Issue\\5013-KEO-T2-ZZ-PLN-INT-30100-T2.dwf')), 'Move: files moved into PDF / DWG / IFC / DWF / TXT folders');
  await s.click('#bUndo'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => LT.fso.FileExists('P:\\Issue\\5013-KEO-T2-ZZ-PLN-INT-30100-T2.dwf')), 'Undo a move: files back where they were');
  /* Drawing Register: Scope column */
  await page.click('.nb[data-k="register"]'); await page.waitForTimeout(500);
  const r = page.frame({ url: /register\.html/ });
  ok(await r.evaluate(() => [...document.querySelectorAll('#tbl th')].some(th => /^Scope/.test(th.innerText.trim())) && /Interiors/.test($('tbl').innerText)), 'Drawing Register: a Scope column');
  await r.evaluate(() => { ticked = {}; ticked['5013-KEO-T2-ZZ-PLN-INT-30100'] = 1; render(); window.prompt = () => 'Facade'; scopeMenu(keys(ticked), 10, 10); [...document.querySelectorAll('#menu .mi')].find(m => /New scope/.test(m.innerText)).click(); });
  ok(await r.evaluate(() => P.drawings['5013-KEO-T2-ZZ-PLN-INT-30100'].scope == 'Facade' && exportRows(true)[0].indexOf('SCOPE') >= 0), 'Set scope on ticked drawings (New scope... Facade); the Excel export has SCOPE');
};
