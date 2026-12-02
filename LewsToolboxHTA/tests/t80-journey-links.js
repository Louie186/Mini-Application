// Journey step 2: the other tabs join a task's journey - Transmittal (sent for it / carrying its drawings, and replies), Drawing Register (a newer MIDP changed its drawings), Folder Check (a check of the My set it follows)
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1500, height: 950 });
  const y = new Date().getFullYear(), past = (m, d) => y + '-' + m + '-' + d;
  await page.evaluate(([a, b, c, d]) => { const fs = window.__mockFs, add = (p) => { fs.files[p.toLowerCase()] = { path: p, text: 'x', time: Date.now() }; let q = p.substring(0, p.lastIndexOf('\\')); while (q) { fs.dirs[q.toLowerCase()] = q; q = q.substring(0, q.lastIndexOf('\\')); } };
    LT.saveJson(LT.dataPath('transmittals.json'), { log: [
      { no: 'TR-031', date: a, to: 'Client', purpose: 'For comment', tasks: ['DL-007'], items: [{ number: 'T1-ZZ-DR-A-2101' }], replies: [{ date: b, code: 'C', note: '2 comments' }] },
      { no: 'TR-035', date: c, to: 'Contractor', purpose: 'For construction', items: [{ number: 'T1-ZZ-DR-A-2102' }, { number: 'X-999' }] },
      { no: 'TR-040', date: c, to: 'Someone', items: [{ number: 'NOT-MINE-1' }] }] });
    LT.mkdirs(LT.dataPath('register')); LT.saveJson(LT.dataPath('register.json'), { projects: [{ id: 'p1', name: 'Tower 1' }], current: 'p1' });
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower 1', drawings: { 'T1-ZZ-DR-A-2101': { num: 'T1-ZZ-DR-A-2101', title: 'A', inMidp: true }, 'T1-ZZ-DR-A-2102': { num: 'T1-ZZ-DR-A-2102', title: 'B', inMidp: true } }, sets: [{ id: 's1', name: '1BRA set', keys: ['T1-ZZ-DR-A-2101', 'T1-ZZ-DR-A-2102'] }], models: [],
      history: [{ date: d + ' 10:00', file: 'MIDP_rev7.xlsx', count: 2, chgList: ['T1-ZZ-DR-A-2102'], goneList: [], newList: [] }, { date: '2020-01-01 10:00', file: 'old.xlsx', chgList: ['T1-ZZ-DR-A-2101'] }] });
    add('C:\\Prints\\T1-ZZ-DR-A-2101-P01.pdf'); }, [past(11, 25), past(11, 27), past(11, 29), past(11, 28)]);
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(600); await page.mouse.move(900, 600);
  const t = page.frame({ url: /tracker\.html/ });
  await t.evaluate((y) => { const a = blank(); a.title = 'Issue 1BRA'; a.due = LT.iso(new Date(Date.now() + 9 * 864e5)); a.created = y + '-11-18'; addTask(a);
    a.subs = [{ code: '', title: 'x', status: 'To do', refs: [], dwg: 'T1-ZZ-DR-A-2101' }, { code: '', title: 'y', status: 'To do', refs: [], dwg: 'T1-ZZ-DR-A-2102' }];
    a.events = [{ at: y + '-11-18 09:00', text: 'Created' }, { at: y + '-11-20 10:00', text: 'Delegated to Mark as DL-007' }]; a.delegated = { code: 'DL-007', to: 'Mark' }; a.midp = { set: 's1', reg: 'p1' }; save(); render(); window.__a = a.id; }, y);
  await t.evaluate(() => journey(byId(window.__a))); await page.waitForTimeout(150);
  const st = await t.evaluate(() => JY.S.map(s => s.k + ':' + s.st + ':' + s.ev.map(e => e.text).join(' / ')));
  ok(st.some(x => /^tr:done:Transmittal TR-031 to Client \(For comment\): 1 of this task's drawings/.test(x)), 'Transmittal made for its Delegate task joins the journey (TR-031)');
  ok(st.some(x => /^rep:warn:TR-031 reply: Status C . 2 comments/.test(x)), '... its reply (Status C) is a red stop');
  ok(st.some(x => /^reg:\w+:New MIDP \(MIDP_rev7\.xlsx\): 1 retitled of this task's drawings/.test(x)) && !st.some(x => /old\.xlsx/.test(x)), 'Drawing Register: a newer MIDP that changed its drawings (not ones from before the task)');
  ok(st.some(x => /TR-035 to Contractor \(For construction\): 1 of this task's drawings/.test(x)) && !st.some(x => /TR-040/.test(x)), 'a transmittal carrying its drawings joins too; others don\'t');
  ok(await t.evaluate(() => /Transmittal|Register/.test(JY.S.map(s => s.ev.map(e => e.from).join()).join()) && JY.S.findIndex(s => s.k == 'tr') < JY.S.findIndex(s => s.k == 'rep')), 'in date order: sent, then the reply');
  await t.click('#jyLine .jst[data-jst="' + await t.evaluate(() => JY.S.findIndex(s => s.k == 'rep')) + '"]');
  ok(await t.evaluate(() => /\(Transmittal\)/.test($('jyDet').innerText) && /Open in Transmittal/.test($('jyDet').innerText)), 'click: the reply, marked (Transmittal), Open in Transmittal');
  await page.screenshot({ path: out + '/m_journey2.png' }); await t.click('#jyClose');
  /* Folder Check of the My set the task follows */
  await page.evaluate(() => LTMain.show('check')); await page.waitForTimeout(800);
  const c = page.frame({ url: /check\.html/ }); await c.selectOption('#fcSel', 'checkall'); await page.waitForTimeout(600);
  const k = page.frame({ url: /checkall\.html/ });
  await k.evaluate(() => { cfg.folders = ['C:\\Prints']; cfg.src = { kind: 'set', id: 's1', name: '1BRA set' }; cfg.need = 'pdf'; save(); });
  await k.click('#bRun'); await page.waitForTimeout(600);
  ok(await k.evaluate(() => R && R.rows.length == 2), 'Folder Check of the My set ran');
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(400);
  const ev = await t.evaluate(() => byId(window.__a).events.map(e => e.text).join(' | '));
  ok(/Folder Check: 1 of 2 OK in Prints \(My set 1BRA set\)/.test(ev), 'the task that follows the set gets a note: ' + ev.slice(-70));
  ok(await t.evaluate(() => { journey(byId(window.__a)); const s = JY.S.find(s => s.k == 'chk'); $('jy').style.display = 'none'; return s && s.st == 'now'; }), '... and a Folder Check stop on its journey (now)');
  ok(await page.evaluate(() => (LT.readJson(LT.dataPath('task-notes.json'), null) || { notes: [] }).notes.length == 0), 'the note was taken in (nothing left waiting)');
  /* a note left while Tasks isn't listening: taken in on the next load */
  await page.evaluate((id) => { LT.saveJson(LT.dataPath('task-notes.json'), { notes: [{ id: id, at: '2026-12-01 10:00', text: 'Folder Check: 2 of 2 OK in X' }] }); }, await t.evaluate(() => window.__a));
  await t.evaluate(() => window.ltReload()); ok(await t.evaluate(() => byId(window.__a).events.some(e => /2 of 2 OK in X/.test(e.text))), 'a note left while Tasks was closed is taken in when it loads');
};
