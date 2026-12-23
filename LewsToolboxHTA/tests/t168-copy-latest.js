// Copy latest .118 (Lew's rules): A > B, only my list, only newer; old ones to one central folder; the count in B; Undo
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w), wait = n => page.waitForTimeout(n); await page.setViewportSize({ width: 1500, height: 900 });
  const K = '5013-KEO-T1-ZZ-DR-A-', has = p => page.evaluate(q => !!window.__mockFs.files[q.toLowerCase()], p), txt = p => page.evaluate(q => (window.__mockFs.files[q.toLowerCase()] || {}).text, p);
  await page.evaluate(K => {
    const T = Date.now() - 864e6; window.add = (p, t, d) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t, time: T + (d || 0) * 36e5 }; let x = p.substring(0, p.lastIndexOf('\\')); while (x) { fs.dirs[x.toLowerCase()] = x; x = x.substring(0, x.lastIndexOf('\\')); } };
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { current: 'p1', projects: [{ id: 'p1', name: 'Tower' }] });
    const D = {}, R = { 10100: 'T2', 10101: 'T1', 10102: 'T1', 10103: 'T2', 10104: 'T1', 10105: 'T1', 10106: 'T2', 10107: 'T2', 10108: 'T1', 10109: 'T2', 10110: 'T1', 10111: 'T2', 10112: 'T1' }; for (const n in R) D[K + n] = { num: K + n, title: 'Plan ' + n, rev: R[n], inMidp: true, tower: 'T1' }; D[K + '10199'] = { num: K + '10199', title: 'Not in the MIDP', rev: 'T1', inMidp: false };
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower', drawings: D, sets: [{ id: 's1', name: 'Units', keys: [K + '10100', K + '10103'] }] });
    const A = 'P:\\WIP\\' + K, B = 'P:\\Issue\\' + K;
    add(A + '10100-T1.pdf', 'old'); add(A + '10100-T2.pdf', 'NEW100', 5); add('P:\\Issue\\1BRA\\' + K + '10100-T1.pdf', 'old');   // newer revision, the old one in a subfolder
    add(A + '10101-T1.pdf', 'NEWDATE', 9); add(B + '10101-T1.pdf', 'olddate', 1);        // same revision, newer date
    add(A + '10102-T1.pdf', 'same', 2); add(B + '10102-T1.pdf', 'same', 2);              // the same file
    add(A + '10103-T1.pdf', 'x', 9); add(B + '10103-T0.pdf', 'x', 1);                    // the MIDP says T2, A only has T1
    add(A + '10104-T1.pdf', 'brand new', 3);                                             // not in B yet
    add(A + '10105-T1.pdf', 'aaaa', 1); add(B + '10105-T1.pdf', 'bb', 8);                // B has the later date
    add(A + '10106-T1.pdf', 'x', 1); add(B + '10106-T2.pdf', 'y', 1);                    // B is right already
    add(A + '10107-T2.pdf', 'same', 1); add(B + '10107-T2.pdf', 'same', 1); add('P:\\Issue\\old one\\' + K + '10107-T1.pdf', 'z', 0);   // an older one still in B
    add(A + '10109-T2.pdf', 'n', 4); add(A + '10109-T3.pdf', 'n3', 5); add(B + '10109-T1.pdf', 'o', 1);   // A is ahead of the MIDP: the MIDP decides
    add(A + '10110 Copy of plan.pdf', 'q'); add(A + '10111-T3.pdf', 'ahead', 3); add(A + '10112-T1.dwg', 'cad', 3);
    add(A + '10199-T1.pdf', 'no'); add(B + '10199-T0.pdf', 'left alone'); add('P:\\WIP\\_Superseded\\' + K + '10108-T1.pdf', 'never read'); window.__mockFs.dirs['p:\\old'] = 'P:\\Old';
  }, K);
  const before = await page.evaluate(() => JSON.stringify(Object.keys(window.__mockFs.files).filter(k => /^p:/.test(k)).sort()));
  await page.evaluate(() => LTMain.show('check')); await wait(600); const c = page.frame({ url: /tabs\/check\.html/ }); await c.evaluate(() => setView('latest')); await wait(600); const f = page.frame({ url: /latest\.html/ });
  await f.evaluate(() => { window.__al = []; window.alert = m => __al.push(m); }); await page.screenshot({ path: out + '/latest-0.png' });
  const pick = async (b, p) => { await f.evaluate(p => { top.__nextFolder = p; }, p); await f.click(b); };
  await pick('#bA', 'P:\\WIP'); await pick('#bB', 'P:\\Issue'); await f.click('#bCheck'); ok(/Pick a list/.test(await f.evaluate(() => __al.pop())), 'no list yet: it asks for one');
  await f.click('#bL'); await f.click('text=The whole MIDP'); await pick('#bC', 'P:\\Issue\\_Old'); ok(/inside folder B/.test(await f.evaluate(() => __al.pop())), 'a superseded folder inside B is refused');
  await pick('#bC', 'P:\\Old'); await f.click('#bCheck'); await f.waitForFunction(() => D && !work); await wait(200);
  const row = n => f.evaluate(n => { const r = ROWS.find(x => x.num.endsWith(n) && x.ext == 'pdf'); return r && [r.g, r.what, r.on, r.why].join('|'); }, n);
  const W = { 10100: /^todo\|Newer revision\|true/, 10101: /^todo\|Newer date\|true/, 10102: /^same\|Up to date/, 10103: /^look\|Not the right revision\|false\|A only has T1, the list says T2/, 10104: /^todo\|New\|true/, 10105: /^look\|B has a later date\|false/, 10106: /^same\|B is right already/, 10107: /^todo\|Tidy B\|true/, 10108: /^miss\|/, 10109: /^todo\|Newer revision\|true\|T1 . T2\. A also has T3/, 10110: /^miss\|/, 10111: /^look\|Ahead of the list\|false/ };
  for (const n in W) { const r = await row(n); ok(W[n].test(r), n + ': ' + r); }
  ok(await f.evaluate(() => ROWS.some(r => r.what == 'Name isn\'t exact' && /Copy of plan/.test(r.why) && !r.can)), 'a name that isn\'t exact is shown, never copied'); ok(await f.evaluate(() => ROWS.filter(r => /10199/.test(r.num)).length == 1 && ROWS.some(r => /10199/.test(r.num) && r.g == 'extra')), 'a drawing not on the list is left alone, shown as extra in B');
  ok(before == await page.evaluate(() => JSON.stringify(Object.keys(window.__mockFs.files).filter(k => /^p:/.test(k)).sort())), 'checking changes nothing'); ok(await f.evaluate(() => INFO.list == 13 && INFO.now == 8 && INFO.after == 9 && INFO.dup == 0 && INFO.copy == 4 && INFO.move == 4), 'the count: ' + await f.evaluate(() => JSON.stringify(INFO)));
  await page.screenshot({ path: out + '/latest-1-plan.png' }); await f.click('[data-f=look]'); await wait(100); await page.screenshot({ path: out + '/latest-2-look.png' }); await f.click('[data-f=todo]');
  await f.click('tr[data-i]:has-text("10104")'); await f.click('#bOut'); ok(await f.evaluate(() => INFO.copy == 3 && INFO.after == 8 && /left out/.test($('res').innerText)), 'a line can be left out, the count follows'); await f.click('tr[data-i]:has-text("10104")'); await f.click('#bOut');
  /* one file is open in another program, one changed after the check */
  await page.evaluate(K => { window.__mockFs.files[('P:\\Issue\\' + K + '10109-T1.pdf').toLowerCase()].locked = true; }, K);
  await f.click('#bGo'); await f.waitForFunction(() => D && !work && /copied/.test($('msg').innerText)); await wait(200); await page.screenshot({ path: out + '/latest-3-done.png' });
  const al = await f.evaluate(() => __al.join('\n')); ok(/10109/.test(al) && await has('P:\\Issue\\' + K + '10109-T1.pdf') && !await has('P:\\Issue\\' + K + '10109-T2.pdf'), 'a file open in another program: left as it was and told: ' + al.replace(/\n/g, ' ').slice(0, 160));
  ok(await txt('P:\\Issue\\1BRA\\' + K + '10100-T2.pdf') == 'NEW100' && !await has('P:\\Issue\\1BRA\\' + K + '10100-T1.pdf') && await has('P:\\Old\\' + K + '10100-T1.pdf'), 'the new revision is where the old one was, the old one is in the central folder');
  ok(await txt('P:\\Issue\\' + K + '10101-T1.pdf') == 'NEWDATE' && await txt('P:\\Old\\' + K + '10101-T1.pdf') == 'olddate', 'newer date: same name, the old file is kept in the central folder'); ok(await has('P:\\Issue\\' + K + '10104-T1.pdf') && !await has('P:\\Issue\\old one\\' + K + '10107-T1.pdf') && await has('P:\\WIP\\' + K + '10100-T2.pdf'), 'new one in, the leftover older one out, A is untouched');
  ok(!await has('P:\\Issue\\' + K + '10103-T1.pdf') && await txt('P:\\Issue\\' + K + '10105-T1.pdf') == 'bb' && await txt('P:\\Issue\\' + K + '10199-T0.pdf') == 'left alone', 'wrong revision, later date in B and not on the list: nothing happened');
  ok(await f.evaluate(() => { const m = {}; D.b.filter(x => x.k).forEach(x => m[x.k] = (m[x.k] || 0) + 1); return Object.values(m).every(n => n == 1) && INFO.dup == 0; }), 'B has exactly one file per drawing');
  await page.evaluate(K => { window.__mockFs.files[('P:\\Issue\\' + K + '10109-T1.pdf').toLowerCase()].locked = false; }, K); await f.click('#bCheck'); await f.waitForFunction(() => D && !work); ok(await f.evaluate(() => INFO.copy == 1 && INFO.move == 1), 'check again: only the one that was open is left');
  ok(await page.evaluate(() => LT.histLoad().runs.some(r => r.tool == 'Copy latest' && r.n == 6)), 'File History has the run'); await f.evaluate(() => { window.confirm = () => true; LT.shell = () => ({ NameSpace: () => ({ MoveHere: p => top.setTimeout(() => LT.fso.DeleteFile(p), 400) }) }); }); await f.click('#bUndo'); await wait(1200);   /* a slow Recycle Bin, like Windows can be */
  ok(before == await page.evaluate(() => JSON.stringify(Object.keys(window.__mockFs.files).filter(k => /^p:/.test(k)).sort())) && await txt('P:\\Issue\\' + K + '10101-T1.pdf') == 'olddate', 'Undo: every file is back where it was');
  /* My set, a pasted list with its own revision */
  await f.click('#bL'); await f.click('text=My set: Units'); await f.click('#bCheck'); await f.waitForFunction(() => D && !work); ok(await f.evaluate(() => INFO.list == 2 && INFO.copy == 1), 'My set: only its 2 drawings'); await f.click('#bL'); await f.click('text=Paste a list'); await f.fill('#pT', K + '10103-T1\n' + K.toLowerCase() + '10104'); await f.click('#pOk'); await f.click('#bCheck'); await f.waitForFunction(() => D && !work); ok(await f.evaluate(() => INFO.list == 2 && INFO.copy == 2), 'a pasted list: T1 typed behind the number is the revision it looks for');
  await f.evaluate(() => { window.confirm = m => { window.__ask = m; return false; }; LT.isAcc = () => true; }); await f.click('#bGo'); ok(/ACC folder/.test(await f.evaluate(() => window.__ask || '')) && await f.evaluate(() => !work), 'an ACC folder: it warns first');
  /* the button in Sort & copy takes its folders along */
  await c.evaluate(() => setView('sort')); await wait(800); const s = page.frame({ url: /sort\.html/ }); await s.evaluate(() => { cfg.folder = 'P:\\WIP'; cfg.dest = 'P:\\Issue\\1BRA'; cfg.target = { kind: 'set', set: 's1' }; }); await page.screenshot({ path: out + '/latest-4-sort.png' }); await s.click('#bLatest'); await wait(500); ok(await f.evaluate(() => cfg.b == 'P:\\Issue\\1BRA' && cfg.list.set == 's1') && await c.evaluate(() => /Copy latest/.test($('fcTl').innerText)), 'Sort & copy > Copy only the latest: the same folders and list');
  /* big folders, long names, a small window */
  await page.evaluate(() => { for (let i = 0; i < 1500; i++) { const n = 'LONG-PROJECT-NAME-FOR-TESTING-T1-ZZ-DR-A-' + (20000 + i); add('P:\\Big\\' + n + '-T2.pdf', 'b', 3); add('P:\\BigB\\' + (i % 9) + '\\' + n + '-T1.pdf', 'c', 1); } });
  await page.setViewportSize({ width: 1100, height: 700 }); const ms = await f.evaluate(async () => { cfg.a = 'P:\\Big'; cfg.b = 'P:\\BigB'; cfg.list = { kind: 'nums', nums: Array.from({ length: 1500 }, (_, i) => 'LONG-PROJECT-NAME-FOR-TESTING-T1-ZZ-DR-A-' + (20000 + i)) }; const t = Date.now(); check(); while (work) await new Promise(r => setTimeout(r, 20)); return Date.now() - t; }); await wait(200); await page.screenshot({ path: out + '/latest-5-big.png' });
  ok(await f.evaluate(() => INFO.copy == 1500 && $('mainp').scrollWidth <= $('mainp').clientWidth + 1 && $('bGo').getBoundingClientRect().bottom <= innerHeight), '1,500 drawings on a small window: all in, the Copy button stays in sight (' + ms + ' ms)');
};
