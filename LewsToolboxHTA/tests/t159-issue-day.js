// Issue Day .109: check > names > old revisions > copy > transmittal > tasks, each with a plan and Undo; carries on where you stopped; nothing overwritten
module.exports = async ({ page, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w), has = p => page.evaluate(q => !!window.__mockFs.files[q.toLowerCase()], p), wait = n => page.waitForTimeout(n);
  await page.setViewportSize({ width: 1400, height: 850 });
  const K = '5013-KEO-T1-ZZ-DR-A-';
  await page.evaluate(K => {
    window.add = (p, t) => { const fs = window.__mockFs; fs.files[p.toLowerCase()] = { path: p, text: t == null ? 'x' : t, time: Date.now() }; let d = p.substring(0, p.lastIndexOf('\\')); while (d) { fs.dirs[d.toLowerCase()] = d; d = d.substring(0, d.lastIndexOf('\\')); } };
    LT.saveJson(LT.dataPath('register.json'), { current: 'p1', projects: [{ id: 'p1', name: 'Tower' }] }); const D = {};
    [['10100', 'P02'], ['10101', 'P01'], ['10102', 'P01'], ['10103', 'P01']].forEach(([n, r]) => { D[K + n] = { num: K + n, title: 'Plan ' + n, rev: r, inMidp: true, tower: 'T1' }; });
    LT.saveJson(LT.registerFile('p1'), { name: 'Tower', drawings: D, sets: [{ id: 's1', name: 'Units', keys: Object.keys(D) }] });
    LT.saveJson(LT.dataPath('tracker.json'), { tasks: [{ id: 'a', code: 'TL-001', title: 'Issue plan', status: 'Doing', subs: [], refs: [{ kind: 'drawing', value: K + '10100' }] }, { id: 'b', code: 'TL-002', title: 'Look at 10101 again', status: 'To do', subs: [], refs: [] }, { id: 'c', code: 'TL-003', title: 'Not this', status: 'To do', subs: [], refs: [] }] });
    add('P:\\WIP\\' + K + '10100-P01.pdf'); add('P:\\WIP\\' + K + '10100-P02.pdf'); add('P:\\WIP\\' + K + '10101-P01.pdf'); add('P:\\WIP\\plan 10102 P01.pdf'); add('P:\\WIP\\notes.docx'); window.__mockFs.dirs['p:\\out'] = 'P:\\Out';
  }, K);
  await page.evaluate(() => LTMain.show('issue')); await wait(600); const f = page.frame({ url: /issue\.html/ }); const txt = id => f.evaluate(i => $(i).innerText, id);
  ok(/Pick the folder/.test(await txt('hd')), 'starts by asking for the folder');
  await f.evaluate(() => { S.to = 'P:\\Out'; S.set = 's1'; ltReceive('folder', 'P:\\WIP'); }); await wait(500);
  let l = await txt('list'); ok(/10103[\s\S]*missing/.test(l) && /2 revisions in the folder: P01, P02/.test(l) && /it looks like 5013-KEO-T1-ZZ-DR-A-10102/.test(l) && /NOTES[\s\S]*not in the Drawing Register/.test(l), 'check: missing, two revisions, a wrong name, not in the register');
  await wait(500); await page.screenshot({ path: out + '/issue-check.png' });
  await f.click('#fGo'); await wait(200); l = await txt('list'); ok(/plan 10102 P01\.pdf[\s\S]*5013-KEO-T1-ZZ-DR-A-10102-P01\.pdf/.test(l) && !/notes/.test(l), 'names: a plan, only what can be fixed safely');
  await f.click('.r'); ok(await f.evaluate(() => !$('fGo') && /Next/.test($('fSkip').innerText)), 'a click leaves a line out'); await f.click('.r'); await f.click('#fGo'); await wait(400);
  ok(await has('P:\\WIP\\' + K + '10102-P01.pdf') && !await has('P:\\WIP\\plan 10102 P01.pdf') && /names fixed/.test(await txt('list')), 'renamed');
  await f.click('#fUndo'); await wait(400); ok(await has('P:\\WIP\\plan 10102 P01.pdf') && !await f.evaluate(() => S.done.names), 'Undo puts the name back and opens the step again'); await f.click('#fGo'); await wait(400);
  await f.click('#fNext'); await wait(200); await f.click('#fGo'); await wait(400); ok(await has('P:\\WIP\\_Superseded\\' + K + '10100-P01.pdf') && await has('P:\\WIP\\' + K + '10100-P02.pdf'), 'old revision moved, the newest stays');
  await f.click('#fNext'); await wait(200); await page.evaluate(K => add('P:\\Out\\' + LT.today() + '\\' + K + '10101-P01.pdf', 'THEIRS'), K); await f.evaluate(() => draw());
  ok(/already there, left as it is/.test(await txt('list')), 'copy: a file already there is shown and left alone'); await page.screenshot({ path: out + '/issue-copy.png' });
  await f.click('#fGo'); await wait(500); const c = await page.evaluate(K => { const d = 'P:\\Out\\' + LT.today() + '\\'; return [K + '10100-P02.pdf', K + '10102-P01.pdf', 'notes.docx'].every(n => window.__mockFs.files[(d + n).toLowerCase()]) && window.__mockFs.files[(d + K + '10101-P01.pdf').toLowerCase()].text == 'THEIRS'; }, K);
  ok(c && await has('P:\\WIP\\' + K + '10100-P02.pdf'), "copied into today's folder, originals stay, nothing overwritten");
  /* close the tab's page and open it again: carries on */
  await f.evaluate(() => { S = null; F = null; ltReload(); }); await wait(500); ok(await f.evaluate(() => step == 3 && /copied to the issue folder/.test($('list').innerText)), 'it remembers where you were');
  await f.click('#fNext'); await wait(200); await f.click('#fGo'); await wait(700); const t = page.frame({ url: /transmittal\.html/ });
  ok(await t.evaluate(() => wStep == 1 && docs.length == 3 && docs.some(d => d.number.endsWith('10100') && d.rev == 'P02' && d.title == 'Plan 10100')), 'the Issue wizard opens at "To whom" with the copied files and their titles');
  await page.evaluate(K => { const s = LT.trLoad(); s.log.push({ no: 'TR-001', date: LT.today(), to: 'Client', items: [{ number: K + '10100', rev: 'P02' }] }); s.next = 2; LT.trSave(s); LTMain.show('issue'); }, K); await wait(600);
  ok(/TR-001[\s\S]*Client/.test(await txt('list')), 'back here: it sees TR-001 was made');
  await f.click('#fNext'); await wait(200); l = await txt('list'); ok(/TL-001/.test(l) && !/TL-003/.test(l) && await f.evaluate(() => nOn() == 1), 'tasks: the one linked to an issued drawing is picked: ' + l.replace(/\n/g, ' ').slice(0, 160));
  await f.click('#fGo'); await wait(1200); ok(await page.evaluate(() => LT.readJson(LT.dataPath('tracker.json')).tasks.find(x => x.id == 'a').status == 'Done'), 'its task is Done');
  await f.click('#fUndo'); await wait(500); ok(await page.evaluate(() => LT.readJson(LT.dataPath('tracker.json')).tasks.find(x => x.id == 'a').status == 'Doing'), 'Undo: back to Doing');
  await f.click('#fGo'); await wait(500); await f.click('#fEnd'); await wait(700); await page.screenshot({ path: out + '/issue-done.png' });
  ok(/Issued/.test(await txt('list')) && await page.evaluate(() => (LT.readJson(LT.dataPath('diary.json')) || {}).events.some(e => /Issue day/.test(e.text))), 'finished, noted in the Project Diary');
  ok(await page.evaluate(() => LT.histLoad().runs.filter(r => r.tool == 'Issue Day' && !r.undone).length == 3), 'File History has the three runs');
  let g = 0; await f.evaluate(() => { window.confirm = m => { window.__ask = m; return false; }; S = { from: 'C:\\Users\\me\\DC\\ACCDocs\\Co\\P', to: '', done: {}, skip: {} }; F = [know({ p: S.from + '\\plan 10102 P01.pdf', n: 'plan 10102 P01.pdf', t: 1, sz: 1 })]; step = 1; PLAN = MAKE.names(); RUN.names(); }); ok(await f.evaluate(() => /ACC folder/.test(window.__ask || '')), 'ACC folder: it warns first');
};
