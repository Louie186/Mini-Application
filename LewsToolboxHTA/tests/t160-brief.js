// Morning brief + suggestions .110
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w), wait = n => page.waitForTimeout(n);
  await page.setViewportSize({ width: 1400, height: 900 }); const K = '5013-KEO-T1-ZZ-DR-A-';
  await page.evaluate(K => {
    const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return LT.iso(d); }, now = +new Date();
    const add = p => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: 'x', time: now }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const T = [{ id: 'a', code: 'TL-001', title: 'Late one', status: 'To do', due: day(-4), subs: [], refs: [] }, { id: 'b', code: 'TL-002', title: 'Today high', status: 'Doing', priority: 'High', due: day(0), subs: [], refs: [] }, { id: 'c', code: 'TL-003', title: 'Far away', status: 'To do', due: day(20), subs: [], refs: [] },
      { id: 'd', code: 'TL-004', title: 'Door tags on ' + K + '10100', status: 'To do', subs: [], refs: [] }, { id: 'e', code: 'TL-005', title: 'In 3 days', status: 'To do', due: day(3), subs: [], refs: [] }];
    ['Facade panels north', 'Facade panels south', 'Facade joints'].forEach((t, i) => T.push({ id: 'f' + i, code: 'TL-01' + i, title: t, project: 'Marina', status: 'Done', subs: [], refs: [] }));
    LT.saveJson(LT.dataPath('tracker.json'), { tasks: T });
    LT.saveJson(LT.dataPath('delegate.json'), { groups: [], tasks: [{ id: 'd1', code: 'T001', title: 'Wall types', who: 'Sam', status: 'In progress', due: day(-6), subs: [], refs: [] }, { id: 'd2', code: 'T002', title: 'Stair plans', who: 'Ana', status: 'In progress', outAt: day(-1), subs: [], refs: [] },
      ...['Stair core A', 'Stair core B', 'Stair details'].map((t, i) => ({ id: 'x' + i, code: 'T01' + i, title: t, who: 'Ana', status: 'Completed', subs: [], refs: [] }))] });
    const s = LT.trLoad(); s.log = [{ no: 'TR-001', date: day(-12), to: 'Client', purpose: 'For comment', items: [] }, { no: 'TR-002', date: day(-9), to: 'Site', purpose: 'For information', items: [] }, { no: 'TR-003', date: day(-6), to: 'Client', purpose: 'For approval', items: [], replies: [{ date: day(-1), code: 'C', note: 'door swing' }] }]; LT.trSave(s);
    add('P:\\In\\' + K + '10100-P02.pdf'); LT.watchSave({ folders: [{ path: 'P:\\In', name: 'Incoming', seen: {}, pending: [{ rel: K + '10100-P02.pdf', path: 'P:\\In\\' + K + '10100-P02.pdf', kind: 'new', time: now }] }] });
    for (let i = 0; i < 3; i++) LT.histAdd('Issue Day', 'copied to the issue folder', [['copy', 'P:\\W\\a' + i, 'P:\\Out\\2026-12-0' + (i + 1) + '\\a' + i, -1, 0]]); window.__mockFs.dirs['p:\\out'] = 'P:\\Out';
  }, K);
  await page.evaluate(() => { LTMain.remindNow(); }); ok(await page.evaluate(() => !!document.getElementById('rBrief')), 'the morning message has "Open my brief"');
  await page.evaluate(() => document.getElementById('rBrief').click()); await wait(900); const f = page.frame({ url: /brief\.html/ }); ok(!!f, 'it opens inside Home');
  const b = await f.evaluate(() => ({ first: B.first.map(x => x.text.split('  ')[0] + ': ' + x.why), late: B.late, today: B.today, chase: B.chase.map(c => c.who + ' ' + c.n), n: B.nChg, soon: B.soon.map(s => s.code).join(), more: B.more }));
  ok(b.first.length == 5 && b.first.some(x => /^TL-001: 4 days late/.test(x)) && /^TL-002: due today, high priority, already started/.test(b.first[0]), 'do first: at most 5, the reason with each: ' + JSON.stringify(b.first));
  ok(b.first.some(x => /T002: 1 item came back from Ana/.test(x)) && b.first.some(x => /TR-003: Client: door swing/.test(x)) && b.first.some(x => /TL-004: new file for/.test(x)), 'work that came back, a C reply, a new file for one of your tasks');
  ok(b.late == 1 && b.today == 1 && b.soon == 'TL-005' && !b.first.some(x => /TL-003/.test(x)), 'late, today, coming up; a far-away task is left out');
  ok(b.chase.join() == 'Client 12,Sam 6', 'chase: late work and no reply (not the one sent for information, not the answered one): ' + b.chase);
  await wait(1300); await page.screenshot({ path: out + '/brief.png' });
  await page.evaluate(() => LTMain.show('tracker')); await wait(500); await page.evaluate(() => LTMain.show('home')); await wait(300); ok(await page.frame({ url: /home\.html/ }).evaluate(() => $('briefWrap').style.display == 'block' && $('coreWrap').style.display != 'block'), 'coming back to Home keeps the brief');
  await f.click('#bSeen'); await wait(200); ok(await f.evaluate(() => B.nChg == 0 && LT.watchPending() == 0), 'Mark all as seen');
  await f.click('.f'); await wait(900); const t = page.frame({ url: /tracker\.html/ }); ok(await page.evaluate(() => document.querySelector('.nb.on').getAttribute('data-k') == 'tracker'), 'a line opens its task');
  await t.evaluate(() => edit(null)); await t.fill('#eTitle', 'Facade panels east'); await t.press('#eTitle', 'End'); await wait(500);
  ok(await t.evaluate(() => { const s = document.querySelector('#eProj').parentNode.querySelector('.sugg'); return s.style.display != 'none' && /Marina/.test(s.innerText) && $('eProj').value == ''; }), 'suggestion: "Usually Marina", not filled in by itself'); await page.screenshot({ path: out + '/suggest.png' });
  await t.evaluate(() => document.querySelector('#eProj').parentNode.querySelector('.sugg').click()); ok(await t.evaluate(() => $('eProj').value == 'Marina'), 'a click fills it in');
  const g = await t.evaluate(() => { const r = { who: LT.guess('who', { title: 'Stair section' }), none: LT.guess('project', { title: 'Something else' }), fold: LT.guess('folder') }; const s = LT.settings(); s.suggest = false; LT.saveSettings(s); r.off = LT.guess('folder'); s.suggest = true; LT.saveSettings(s); return r; });
  ok(g.who && g.who.v == 'Ana' && !g.none && g.fold && g.fold.v == 'P:\\Out' && !g.off, 'person and issue folder; nothing when unsure; can be switched off ' + JSON.stringify(g));
  await page.evaluate(() => LTMain.show('issue')); await wait(600); const is = page.frame({ url: /issue\.html/ }); await is.click('#sgTo'); ok(await is.evaluate(() => S.to == 'P:\\Out'), 'Issue Day offers the usual folder');
};
