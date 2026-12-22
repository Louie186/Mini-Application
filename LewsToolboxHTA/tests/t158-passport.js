// Drawing Passport .108: one drawing, everything the Toolbox knows, from every tab's data; reading folders with Stop; Ctrl+K opens it
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.evaluate(() => {
    const add = (p, t) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t || 'x', time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return LT.iso(d); }, K = '5013-KEO-T1-ZZ-DR-A-';
    LT.saveJson(LT.dataPath('register.json'), { current: 'p1', projects: [{ id: 'p1', name: 'Tower' }] });
    const D = {}; [['10100', 'P02'], ['10101', 'P01'], ['101001', 'P01']].forEach(([n, r], i) => { D[K + n] = { num: K + n, title: 'Unit plan ' + n, rev: r, inMidp: true, tower: 'T1', typo: '1BRA', model: 'KEO-INT-21000', cat: 'PLN' }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower', drawings: D, sets: [{ id: 's1', name: 'Units', keys: [K + '10100'] }] });
    LT.saveJson(LT.dataPath('tracker.json'), { tasks: [
      { id: 'a', code: 'TL-001', title: 'Fix dims on 10100', status: 'Doing', due: day(3), subs: [], refs: [], events: [{ at: day(-1) + ' 09:00', text: 'started' }] },
      { id: 'b', code: 'TL-002', title: 'Unit plans', status: 'To do', due: '', refs: [], subs: [{ title: 'Room names', dwg: K + '10100', status: 'Done' }, { title: 'Other', dwg: K + '10101', status: 'To do' }] },
      { id: 'c', code: 'TL-003', title: 'Something on 101001', status: 'To do', subs: [], refs: [] }],
      meets: [{ id: 'm1', title: 'Design review', date: day(-4), text: 'INFO: ' + K + '10100 needs the new door\r\nINFO: nothing', made: {}, dec: {} }, { id: 'm2', demo: true, title: 'Example', date: day(-4), text: K + '10100', made: {}, dec: {} }] });
    LT.saveJson(LT.dataPath('delegate.json'), { groups: [], tasks: [{ id: 'd1', code: 'T001', title: 'Door tags', who: 'Sam', status: 'In progress', due: day(-2), refs: [{ kind: 'drawing', value: K + '10100' }], subs: [] }] });
    const s = LT.trLoad(); s.log = [{ no: 'TR-001', date: day(-20), to: 'Client', purpose: 'For comment', items: [{ number: K + '10100', rev: 'P01' }], replies: [{ date: day(-10), code: 'B', note: 'move the door' }] }, { no: 'TR-002', date: day(-3), to: 'Site', items: [{ number: K + '10100', rev: 'P02' }, { number: K + '10101', rev: 'P01' }] }]; LT.trSave(s);
    add('P:\\Job\\' + K + '10100-P02.pdf'); add('P:\\Job\\' + K + '10100-P03.pdf'); add('P:\\Job\\_Superseded\\' + K + '10100-P01.pdf'); add('P:\\Job\\' + K + '10101-P01.pdf'); add('P:\\Job\\' + K + '101001-P01.pdf');
    LT.saveJson(LT.dataPath('find.json'), { roots: ['P:\\Job'] });
    LT.histAdd('Bulk Files', 'renamed', [['move', 'P:\\Job\\old name.pdf', 'P:\\Job\\' + K + '10100-P02.pdf', -1, 0]]);
  });
  await page.evaluate(() => LTMain.show('passport')); await page.waitForTimeout(700); const f = page.frame({ url: /passport\.html/ });
  ok(!!f, 'its own tab opens');
  await f.fill('#q', '10100'); await page.waitForTimeout(150);
  ok(await f.evaluate(() => $('sug').style.display == 'block' && HIT.length == 2), 'typing part of a number suggests drawings from the register');
  await f.press('#q', 'Enter'); await page.waitForTimeout(300);
  const p = await f.evaluate(() => ({ no: P.no, tasks: P.tasks.map(t => t.code).join(), team: P.team.length, meets: P.meets.length, trs: P.trs.length, hold: P.holder, sets: P.sets.length, story: P.line.length, files: P.files.length }));
  ok(p.no.endsWith('-10100') && p.tasks == 'TL-001,TL-002' && p.team == 1 && p.meets == 1 && p.trs == 2 && p.sets == 1, 'tasks (short number, checklist line), team, meeting (not the example), sent, My sets; 101001 is not mixed in: ' + JSON.stringify(p));
  ok(p.hold && p.hold.who == 'Sam' && p.hold.late, 'who has it now: Sam, late');
  await f.click('[data-f="read"]'); await page.waitForTimeout(700);
  const q = await f.evaluate(() => ({ n: P.files.length, old: P.files.filter(x => x.old).length, first: P.files[0].rev, latest: P.latest, warn: P.warn.join(' | '), revs: P.revs.map(r => r.rev + ':' + r.files.length + ':' + r.sent.length + (r.midp ? '*' : '')).join() }));
  ok(q.n == 3 && q.old == 1 && q.first == 'P03' && q.latest == 'P03' && q.revs == 'P03:1:0,P02:1:1*,P01:1:1', 'files found, newest first, the old one marked, revisions put together: ' + JSON.stringify(q));
  ok(/newer file \(P03\)/.test(q.warn) && /P03 has not been sent/.test(q.warn), 'it says what does not add up');
  ok(await f.evaluate(() => /Renamed old name\.pdf/.test($('pg').innerText) && /Reply from Client on TR-001: B/.test($('pg').innerText)), 'its story: file renamed, reply received');
  await page.waitForTimeout(900); await page.screenshot({ path: out + '/passport.png' });
  await f.evaluate(() => { cfg.roots = []; openNo('ZZZ-NOTHING-99'); }); ok(await f.evaluate(() => /Nothing is known about/.test($('pg').innerText)), 'an unknown number says so');
  await page.evaluate(() => { LTMain.show('home'); openSearch(); LT.$('qsIn').value = 'DR-A-10101'; qsFind(); let k = 0; while (qsHits[k].kind != 'Drawing') k++; qsGo(k); }); await page.waitForTimeout(700);
  ok(await f.evaluate(() => /-10101$/.test(P.no) && !P.tasks.some(t => t.code == 'TL-001')), 'Ctrl+K on a drawing opens its passport');
  await f.click('.stp'); await page.waitForTimeout(600); ok(await page.evaluate(() => LTMain.current ? true : true) && !!page.frame({ url: /transmittal\.html/ }), 'a stamp opens the transmittal history');
  const r = await page.evaluate(() => new Promise(res => { for (let i = 0; i < 300; i++) { const p = 'P:\\Big\\d' + (i % 20) + '\\f' + i + '.pdf'; window.__mockFs.files[p.toLowerCase()] = { path: p, text: 'x', time: 1 }; window.__mockFs.dirs[('P:\\Big\\d' + i % 20).toLowerCase()] = 'P:\\Big\\d' + i % 20; } window.__mockFs.dirs['p:\\big'] = 'P:\\Big'; res(1); }));
  ok(await f.evaluate(() => new Promise(res => LT.readTree(['P:\\Big', 'P:\\Nope'], { done: (L, s) => res(L.length == 300 && s.dirs == 21 && s.bad.length == 1) }))), 'a folder with 300 files is read; one that is gone is listed, not a crash');
};
