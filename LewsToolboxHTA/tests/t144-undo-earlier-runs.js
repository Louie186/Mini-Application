// Undo more than the last run (Lew, .83): Sort & copy, Superseded, Names, Replace keep the last 5 runs; Undo ▾ lists them; an older run is checked first - anything changed since is skipped and listed, never overwritten; the old single undo is read as run 1
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1600, height: 950 });
  const X = p => page.evaluate(p => LT.fso.FileExists(p), p);
  await page.evaluate(() => { const fs = window.__mockFs; window.__add = (p, t, tm) => { fs.files[p.toLowerCase()] = { path: p, text: t || 'x' + p.length, time: tm || Date.now() - 864e5 }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    for (let i = 1; i <= 7; i++) window.__add('P:\\WIP\\5013-KEO-T1-ZZ-SEC-INT-3010' + i + '-T1.pdf'); fs.dirs['p:\\out'] = 'P:\\Out'; });
  // ---------- Sort & copy ----------
  // an old single undo (before .83) becomes run 1
  await page.evaluate(() => { window.__add('P:\\Out\\old-copy.pdf', 'OLD'); LT.saveJson(LT.dataPath('sort.json'), { subs: true, levels: [], last: [{ op: 'copy', from: 'P:\\WIP\\old-copy.pdf', to: 'P:\\Out\\old-copy.pdf' }], made: [], lastMove: false, folder: 'P:\\WIP', dest: 'P:\\Out' }); });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.evaluate(() => setView('sort')); await page.waitForTimeout(700);
  const s = page.frame({ url: /sort\.html/ });
  await s.evaluate(() => { window.alert = m => { window.__al = m; }; window.confirm = () => true; });
  const r1 = await s.evaluate(() => ({ n: cfg.runs.length, r: cfg.runs[0], last: cfg.last, vis: $('bUndo').style.display }));
  ok(r1.n == 1 && r1.r.items.length == 1 && r1.r.what == 'copied' && r1.last === undefined && r1.vis == '', 'old single undo (last / made / lastMove) is read as run 1; Undo shows');
  await s.evaluate(() => { cfg.levels = []; cfg.extra = []; cfg.pins = {}; cfg.target = {}; save(); top.__nextFolder = 'P:\\WIP'; }); await s.click('#bFolder'); await page.waitForTimeout(250);
  await s.evaluate(() => { top.__nextFolder = 'P:\\Out'; }); await s.click('#bDestI'); await page.waitForTimeout(250);
  const sel = n => '#fromL .ff[data-fp*="' + n + '"]';
  const copy = async (k) => { await s.click(sel(k)); await s.click('[data-op="copy|F"]'); await page.waitForTimeout(120); await s.click('#plRun'); await page.waitForTimeout(250); };
  for (const k of ['30101', '30102', '30103', '30104', '30105', '30106']) await copy(k);
  const rs = await s.evaluate(() => cfg.runs.map(r => r.items[0].to.slice(-12, -7)));
  ok(rs.length == 5 && rs.join(',') == '30102,30103,30104,30105,30106', 'six more runs: the last 5 are kept (' + rs.join(',') + ')');
  await s.click('#bUndoM'); await page.waitForTimeout(100);
  const menu = await s.evaluate(() => [...document.querySelectorAll('#menu .mi')].map(x => x.innerText));
  ok(menu.length == 5 && /^↶ Undo last run/.test(menu[0]) && menu.every(x => /\d\d:\d\d · copied into Out · 1 file\(s\)/.test(x)), 'Undo ▾: "Undo last run" + 4 earlier runs, each with date, time, what, count: ' + menu[1]);
  await page.screenshot({ path: out + '/t144-sort-undo-menu.png' });
  // undo an older run (30103): its copy goes, the rest stay
  await s.evaluate(() => { [...document.querySelectorAll('#menu .mi')][3].click(); }); await page.waitForTimeout(300);
  ok(!(await X('P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30103-T1.pdf')) && await X('P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30104-T1.pdf') && await X('P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30106-T1.pdf') && await X('P:\\WIP\\5013-KEO-T1-ZZ-SEC-INT-30103-T1.pdf'), 'undo an earlier run: only that run\'s copy is removed; later runs untouched');
  ok(await s.evaluate(() => LT.runsOpen(cfg.runs).length == 4 && cfg.runs.filter(r => r.undone).length == 1), 'that run is marked undone (4 left)');
  // a file changed since its run = skipped and listed, never overwritten / removed
  await page.evaluate(() => { const f = window.__mockFs.files['p:\\out\\5013-keo-t1-zz-sec-int-30102-t1.pdf']; f.text = 'EDITED BY SOMEONE - longer now'; f.time = Date.now() + 60000; });
  await s.evaluate(() => { window.__al = ''; const o = LT.runsOpen(cfg.runs); undoRun(o[0], true); }); await page.waitForTimeout(250);
  ok(await X('P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30102-T1.pdf') && await page.evaluate(() => /EDITED/.test(window.__mockFs.files['p:\\out\\5013-keo-t1-zz-sec-int-30102-t1.pdf'].text)), 'a copy changed since its run is NOT removed');
  ok(await s.evaluate(() => /Left as they are - changed since that run \(1\)/.test(window.__al) && /30102-T1\.pdf: changed since that run/.test(window.__al)), 'and it is listed: ' + await s.evaluate(() => window.__al.replace(/\n/g, ' | ')));
  // the plain Undo button = the last run
  await s.click('#bUndo'); await page.waitForTimeout(250);
  ok(!(await X('P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30106-T1.pdf')) && await X('P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30105-T1.pdf'), 'Undo (the button) = the last run only');
  // a move that something else took the place of: not moved back over it
  await s.click(sel('30107')); await s.click('[data-op="move|F"]'); await page.waitForTimeout(120); await s.click('#plRun'); await page.waitForTimeout(250);
  await page.evaluate(() => window.__add('P:\\WIP\\5013-KEO-T1-ZZ-SEC-INT-30107-T1.pdf', 'A NEW ONE'));
  await s.evaluate(() => { window.__al = ''; }); await s.click('#bUndo'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => window.__mockFs.files['p:\\wip\\5013-keo-t1-zz-sec-int-30107-t1.pdf'].text == 'A NEW ONE') && await X('P:\\Out\\5013-KEO-T1-ZZ-SEC-INT-30107-T1.pdf') && await s.evaluate(() => /back where it came from/.test(window.__al)), 'a moved file whose old place is taken again: left in Into, listed, nothing overwritten');
  ok(await page.evaluate(() => Object.keys(window.__mockFs.files).filter(k => /\\sorted_[^\\]*\.csv$/.test(k)).length >= 1), 'CSV log (Sorted_<date>.csv) written as before');
  // ---------- Superseded ----------
  await page.evaluate(() => { ['10100-P01', '10100-P02', '10100-C01', '10101-P01', '10101-C01', '10102-P01', '10102-C01'].forEach(x => window.__add('C:\\Print\\5013-KEO-T1-ZZ-DR-A-' + x + '.pdf', 'X')); LT.saveJson(LT.dataPath('superseded.json'), { runs: [{ when: '2026-12-01 09:10', ops: [{ from: 'C:\\Gone\\a.pdf', to: 'C:\\Gone\\Superseded\\a.pdf' }] }] }); });
  await page.evaluate(() => LTMain.show('superseded')); await page.waitForTimeout(1000);
  const f = page.frame({ url: /superseded\.html/ }); await f.evaluate(() => { window.confirm = () => true; window.alert = m => { window.__al = m; }; });
  await f.evaluate(() => { cfg.folder = 'C:\\Print'; paths(); }); await f.click('#bLook'); await page.waitForTimeout(100);
  await f.click('#res tr[data-f="0:1"] td'); await f.click('#bRun'); await page.waitForTimeout(150);     // run A: 10100's 2 old ones
  await f.click('#res tr[data-f="0:1"] td'); await f.click('#bRun'); await page.waitForTimeout(150);     // run B: the next drawing's old one
  const sr = await f.evaluate(() => LT.runsOpen(cfg.runs).map(r => r.ops.length + ':' + (r.what || '')));
  ok(sr.length == 3, 'Superseded: the old run + 2 new runs kept (' + sr.join(' / ') + ')');
  await f.click('#bUndoM'); await page.waitForTimeout(100);
  const sm = await f.evaluate(() => [...document.querySelectorAll('#menu .mi')].map(x => x.innerText));
  ok(sm.length == 3 && /Undo last run/.test(sm[0]) && /Tue 1 Dec 09:10 · run · 1 file/.test(sm[2]) && /old revisions moved to Superseded · \d file/.test(sm[1]), 'Superseded Undo ▾: last + 2 earlier (old run read with its date): ' + sm.join(' | '));
  await page.screenshot({ path: out + '/t144-superseded-undo-menu.png' });
  const AB = await f.evaluate(() => { const o = LT.runsOpen(cfg.runs); return { a: o[1].ops.map(x => x.from), b: o[2].ops.map(x => x.to) }; });
  await f.evaluate(() => { [...document.querySelectorAll('#menu .mi')][1].click(); }); await page.waitForTimeout(200);
  let back = true; for (const p of AB.a) back = back && await X(p); let still = true; for (const p of AB.b) still = still && await X(p);
  ok(AB.a.length && back && still && await f.evaluate(() => LT.runsOpen(cfg.runs).length == 2), 'Superseded: the earlier run put back (' + AB.a.length + '), the latest one still moved');
  // ---------- Names ----------
  await page.evaluate(() => { LT.saveJson(LT.dataPath('naming.json'), { last: 0, undo: [['C:\\Nm\\gone.pdf', 'C:\\Nm\\was.pdf']], rules: [{ name: 'Project rule', sep: '-', revOptional: true, parts: [{ name: 'Project', kind: 'list', val: 'PRJ' }, { name: 'Orig', kind: 'letters', val: '3' }, { name: 'Vol', kind: 'any' }, { name: 'Lvl', kind: 'any' }, { name: 'Type', kind: 'list', val: 'DR,SH' }, { name: 'Role', kind: 'letters', val: '1' }, { name: 'Number', kind: 'digits', val: '5' }, { name: 'Rev', kind: 'rev' }] }] });
    ['prj_keo_t1_zz_dr_a_10100_c01.pdf', 'prj_keo_t1_zz_dr_a_10101_c01.pdf'].forEach(n => window.__add('C:\\Nm\\' + n, 'X')); });
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(300); await c.evaluate(() => setView('naming')); await page.waitForTimeout(600);
  const nm = page.frame({ url: /naming\.html/ }); await nm.evaluate(() => { window.confirm = () => true; window.alert = m => { window.__al = m; }; });
  ok(await nm.evaluate(() => store.runs.length == 1 && store.undo === undefined), 'Names: the old store.undo is read as run 1');
  await nm.evaluate(() => ltReceive('open-folder', 'C:\\Nm')); await page.waitForTimeout(200);
  await nm.click('#res tr[data-f] td.now'); await nm.click('#bRen'); await page.waitForTimeout(150);
  await nm.click('#res tr[data-f] td.now'); await nm.click('#bRen'); await page.waitForTimeout(150);
  ok(await X('C:\\Nm\\PRJ-KEO-T1-ZZ-DR-A-10100-C01.pdf') && await X('C:\\Nm\\PRJ-KEO-T1-ZZ-DR-A-10101-C01.pdf') && await nm.evaluate(() => LT.runsOpen(store.runs).length == 3), 'Names: 2 renames = 2 runs (+ the old one)');
  await nm.click('#bUndoM'); await page.waitForTimeout(100);
  ok(await nm.evaluate(() => document.querySelectorAll('#menu .mi').length == 3), 'Names Undo ▾: 3 runs');
  await nm.evaluate(() => { [...document.querySelectorAll('#menu .mi')][1].click(); }); await page.waitForTimeout(150);
  const nmA = await page.evaluate(() => Object.values(window.__mockFs.files).filter(x => /^C:\\Nm\\/i.test(x.path)).map(x => x.path.slice(6)).sort());
  ok(nmA.length == 2 && nmA.some(x => /^prj_keo/.test(x)) && nmA.some(x => /^PRJ-KEO/.test(x)), 'Names: the earlier rename put back, the last one kept: ' + nmA.join(', '));
  await nm.evaluate(() => { window.__al = ''; [...LT.runsOpen(store.runs)].reverse().forEach(r => { if (/gone/.test(r.ops[0][0])) undoRun(r, true); }); });
  ok(await nm.evaluate(() => /gone\.pdf: not there any more/.test(window.__al)), 'Names: an old run whose file is gone: skipped + listed');
  // ---------- Replace by file type ----------
  await page.evaluate(() => { const M = 'P:\\Models\\', a = window.__add, old = Date.now() - 7200e3, now = Date.now(); a(M + 'A-00001.nwc', 'raw a', old); a(M + 'A-00001.nwd', 'CLEAN a', now); a(M + 'B-00002.nwc', 'raw b', old); a(M + 'B-00002.nwd', 'CLEAN b', now);
    LT.saveJson(LT.dataPath('swap.json'), { from: 'nwd', to: 'nwc', old: 'folder', recent: [], last: { at: '2026-12-02_1405', folder: 'P:\\X', from: 'nwd', to: 'nwc', items: [{ src: 'P:\\X\\q.nwd', dst: 'P:\\X\\q.nwc', old: '', copied: false, deleted: false }] } }); });
  await c.evaluate(() => setView('swap')); await page.waitForTimeout(600);
  const t = page.frame({ url: /swap\.html/ }); await t.evaluate(() => { window.confirm = () => true; window.alert = m => { window.__al = m; }; });
  ok(await t.evaluate(() => cfg.runs.length == 1 && cfg.last === undefined && /Wed 2 Dec 14:05/.test(LT.runLabel(cfg.runs[0]))), 'Replace: the old cfg.last is read as run 1 (' + await t.evaluate(() => LT.runLabel(cfg.runs[0])) + ')');
  await t.evaluate(() => { top.__nextFolder = 'P:\\Models'; }); await t.click('#bFolder'); await page.waitForTimeout(150);
  await t.click('#res tr[data-i="0"] td.n'); await t.click('#bGo'); await page.waitForTimeout(150);
  await t.click('#res tr[data-i="0"] td.n'); await t.click('#bGo'); await page.waitForTimeout(150);
  ok(await t.evaluate(() => LT.runsOpen(cfg.runs).length == 3) && /CLEAN a/.test(await page.evaluate(() => window.__mockFs.files['p:\\models\\a-00001.nwc'].text)) && /CLEAN b/.test(await page.evaluate(() => window.__mockFs.files['p:\\models\\b-00002.nwc'].text)), 'Replace: 2 runs (A, then B)');
  // A's new .nwc changed since: undoing run A leaves it
  await page.evaluate(() => { const f = window.__mockFs.files['p:\\models\\a-00001.nwc']; f.text = 'CLEAN a, then re-exported'; f.time = Date.now() + 9e4; });
  await t.click('#bUndoM'); await page.waitForTimeout(100);
  await t.evaluate(() => { window.__al = ''; [...document.querySelectorAll('#menu .mi')][1].click(); }); await page.waitForTimeout(200);
  ok(/re-exported/.test(await page.evaluate(() => window.__mockFs.files['p:\\models\\a-00001.nwc'].text)) && !(await X('P:\\Models\\A-00001.nwd')) && await t.evaluate(() => /A-00001\.nwc: changed since that run/.test(window.__al)), 'Replace: run A\'s file changed since - left as it is, listed');
  await t.click('#bUndo'); await page.waitForTimeout(200);
  ok(/raw b/.test(await page.evaluate(() => window.__mockFs.files['p:\\models\\b-00002.nwc'].text)) && await X('P:\\Models\\B-00002.nwd'), 'Replace: Undo last run = run B back (old .nwc + clean .nwd)');
};
