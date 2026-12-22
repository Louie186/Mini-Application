// File History (2026.12.106): one record of every file change, Undo from there or in the tool, ACC check in Folder Groups, Undo for Check (fix names / collect / move old) + Project Folders
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1400, height: 850 });
  const X = p => page.evaluate(p => LT.fso.FileExists(p), p), D = p => page.evaluate(p => LT.fso.FolderExists(p), p);
  await page.evaluate(() => { const fs = window.__mockFs; window.__add = (p, t) => { fs.files[p.toLowerCase()] = { path: p, text: t || 'x' + p.length, time: Date.now() - 864e5 }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; const k = d.lastIndexOf('\\'); if (k < 3) break; d = d.substring(0, k); } };
    window.__add('P:\\W\\a.pdf'); window.__add('P:\\W\\b.pdf'); window.__add('P:\\W\\c.pdf'); fs.dirs['p:\\par'] = 'P:\\Par'; });
  // core: add, undo with checks
  const r = await page.evaluate(() => { const f = LT.fso, ops = []; LT.mkdirsLog('P:\\W\\New\\Deep', ops); f.MoveFile('P:\\W\\a.pdf', 'P:\\W\\New\\Deep\\a.pdf'); ops.push(LT.histOp('move', 'P:\\W\\a.pdf', 'P:\\W\\New\\Deep\\a.pdf')); f.MoveFile('P:\\W\\b.pdf', 'P:\\W\\b2.pdf'); ops.push(LT.histOp('move', 'P:\\W\\b.pdf', 'P:\\W\\b2.pdf')); f.CopyFile('P:\\W\\c.pdf', 'P:\\W\\c copy.pdf', false); ops.push(LT.histOp('copy', 'P:\\W\\c.pdf', 'P:\\W\\c copy.pdf'));
    LT.shell = () => ({ NameSpace: () => ({ MoveHere: p => f.DeleteFile(p, true) }) }); const id = LT.histAdd('Test', 'three things', ops); const open1 = LT.runsOpen([{ id }]).length;
    window.__mockFs.files['p:\\w\\b2.pdf'].text = 'changed since'; const al = []; const a0 = window.alert; window.alert = m => al.push(m); LT.histUndo(id); window.alert = a0; return { n: ops.length, open1, open2: LT.runsOpen([{ id }]).length, al: al.join('|'), R: LT.histGet(id) }; });
  ok(r.n === 5 && r.open1 === 1 && r.open2 === 0 && r.R.back === 4 && /b2\.pdf: changed since/.test(r.al), 'undo: 4 of 5 steps back, the changed file is left and listed ' + r.al.replace(/\n/g, ' '));
  ok(await X('P:\\W\\a.pdf') && await X('P:\\W\\b2.pdf') && !(await X('P:\\W\\c copy.pdf')) && await X('P:\\W\\c.pdf') && !(await D('P:\\W\\New')), 'files are back, the copy is gone, new empty folders too');
  const cap = await page.evaluate(() => { for (let i = 0; i < 85; i++) LT.histAdd('Cap', 'run ' + i, [['move', 'P:\\q' + i, 'P:\\z' + i, -1, 0]]); const h = LT.histLoad().runs; const o = { n: h.length, last: h[h.length - 1].what }; LT.saveJson(LT.histFile(), { runs: [] }); return o; });
  ok(cap.n === 80 && cap.last === 'run 84', 'keeps the latest 80 runs');
  // Project Folders: undo takes away only the empty ones
  await page.evaluate(() => LTMain.show('folders')); await page.waitForTimeout(700); const fo = page.frame({ url: /folders\.html/ });
  await fo.evaluate(() => { window.confirm = () => true; window.alert = () => {}; top.__nextFolder = 'P:\\Par'; $('bWhere').onclick(); $('proj').value = 'Job'; $('tpl').value = '01 WIP\n02 SHARED\\Models'; preview(); make(); });
  const made = await D('P:\\Par\\Job\\02 SHARED\\Models'); await page.evaluate(() => window.__add('P:\\Par\\Job\\01 WIP\\keep.pdf')); const vis = await fo.evaluate(() => $('bUndo').style.display); await fo.evaluate(() => $('bUndo').onclick());
  ok(made && vis === '' && !(await D('P:\\Par\\Job\\02 SHARED')) && await X('P:\\Par\\Job\\01 WIP\\keep.pdf'), 'Project Folders: Undo removes the empty folders and keeps the one with a file');
  // Check: names, collect, old revisions
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(700); const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('checkall')); await page.waitForTimeout(700); const k = page.frame({ url: /checkall\.html/ });
  await page.evaluate(() => { window.__add('P:\\F2\\old A.pdf'); window.__add('P:\\F2\\30101.pdf'); window.__add('P:\\F1\\Sub\\new.pdf'); });
  const ck = await k.evaluate(() => { window.confirm = () => true; const al = []; window.alert = m => al.push(m); LT.shell = () => ({ NameSpace: () => ({ MoveHere: p => LT.fso.DeleteFile(p, true) }) }); const E = p => LT.fso.FileExists(p), o = {}; window.run = () => { }; cfg.f2 = 'P:\\F2'; cfg.folders = ['P:\\F2'];
    R = { hasF1: true, rows: [{ near: [], lv: 2, collect: [{ name: 'new.pdf', full: 'P:\\F1\\Sub\\new.pdf', rel: 'Sub' }], old: [{ name: 'old A.pdf', full: 'P:\\F2\\old A.pdf' }] }] };
    moveOld(); o.old = E('P:\\F2\\_Superseded\\old A.pdf') && canUndo(); undoRun(); o.oldBack = E('P:\\F2\\old A.pdf') && !LT.fso.FolderExists('P:\\F2\\_Superseded') && !canUndo();
    collect(); o.col = E('P:\\F2\\Sub\\new.pdf'); undoRun(); o.colBack = !E('P:\\F2\\Sub\\new.pdf') && E('P:\\F1\\Sub\\new.pdf') && !LT.fso.FolderExists('P:\\F2\\Sub');
    window.fixName = () => 'KEO-30101.pdf'; R.rows[0].near = [{ name: '30101.pdf', full: 'P:\\F2\\30101.pdf', dir: 'P:\\F2' }]; fixNames(); o.fix = E('P:\\F2\\KEO-30101.pdf'); o.tools = LT.histLoad().runs.map(r => r.tool + (r.undone ? ' x' : '')).join(); o.al = al.join('|'); return o; });
  ok(ck.old && ck.oldBack, 'Check: move old revisions + Undo'); ok(ck.col && ck.colBack, 'Check: Collect + Undo'); ok(ck.fix && ck.tools === 'Project Folders x,Check x,Check x,Check' && !ck.al, 'Check: names fixed, all in the history ' + ck.tools + ck.al);
  // Folder Groups asks before it touches ACC
  await c.evaluate(() => setView('groups')); await page.waitForTimeout(700); const g = page.frame({ url: /groups\.html/ });
  ok(!!g, 'Folder Groups opens');
  if (g) { const q = await g.evaluate(() => { const says = []; window.confirm = m => { says.push(m); return false; }; window.cfList = () => [{ x: 1 }]; window.cfPath = () => []; window.filesOf = () => ['P:\\W\\c.pdf']; cfg.folder = 'P:\\W'; cfg.cfDest = 'C:\\Users\\me\\DC\\ACCDocs\\Co\\Proj'; $('cfMove').checked = true; cfRun(); return { n: says.length, t: says[0] || '' }; }); ok(q.n === 1 && /ACC folder/.test(q.t) && await X('P:\\W\\c.pdf'), 'Folder Groups: the ACC warning comes first, No = nothing happens'); }
  // the page
  await page.evaluate(() => { LT.histAdd('Sort & copy', 'copied into Issue', [['copy', 'P:\\W\\a.pdf', 'P:\\I\\a.pdf', -1, 0]], { own: ['check', 'view', 'sort'] }); LTMain.show('history'); }); await page.waitForTimeout(800); const h = page.frame({ url: /history\.html/ });
  const pg = await h.evaluate(() => { window.confirm = () => true; const o = { runs: document.querySelectorAll('.run').length, un: document.querySelectorAll('.run.un').length, own: !!document.querySelector('[data-own]'), chips: $('tools').innerText }; $('q').value = 'keo-30101'; render(); o.find = document.querySelectorAll('.run').length; o.files = document.querySelector('.fl') && document.querySelector('.fl').innerText; document.querySelector('[data-undo]').click(); o.back = LT.fso.FileExists('P:\\F2\\30101.pdf'); $('q').value = ''; render(); return o; });
  ok(pg.runs === 5 && pg.un === 3 && pg.own && /Check 3/.test(pg.chips), 'page: runs, undone ones, Undo in the tool for a run that replaced files ' + JSON.stringify(pg)); ok(pg.find === 1 && /30101\.pdf → KEO-30101\.pdf/.test(pg.files) && pg.back, 'find a file, see from and to, Undo it');
  await page.screenshot({ path: out + '/history.png' });
};
