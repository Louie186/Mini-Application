// Two windows on one data folder (2026.12.96): both sides' changes kept, questions only for real clashes, live updates, damaged files, earlier saves
module.exports = async ({ page, errors, out }) => {
  const ok = (c, w) => console.log((c ? 'PASS ' : 'FAIL ') + w);
  await page.click('.nb[data-k="tracker"]'); await page.waitForTimeout(500);
  const f = page.frame({ url: /tracker\.html/ });
  const add = async t => { await f.fill('#quick', t); await f.press('#quick', 'Enter'); await page.waitForTimeout(80); };
  const disk = () => f.evaluate(() => JSON.parse(LT.readText(FILE())));
  // "the other window": reads the file, changes it, writes it back
  const other = (fn, arg) => f.evaluate(([s, a]) => { const d = JSON.parse(LT.readText(FILE())); (new Function('d', 'a', s))(d, a); LT.writeText(FILE(), JSON.stringify(d)); }, [fn, arg]);
  const answer = (v) => f.evaluate(v => { window.__q = []; window.confirm = m => { window.__q.push(m); return v; }; }, v);
  const asked = () => f.evaluate(() => window.__q);
  await answer(true); await add('Alpha'); await add('Beta'); await add('Gamma');
  // 1 the very case that lost a task
  await other('d.tasks.push({ id: "edge1", title: "Made in EDGE", status: "To do", code: "TL-900", log: [], subs: [], refs: [] })');
  await add('Delta');
  let t = (await disk()).tasks.map(x => x.title);
  ok(['Alpha', 'Beta', 'Gamma', 'Delta', 'Made in EDGE'].every(x => t.indexOf(x) >= 0) && t.length == 5, 'a task added in each window: both are kept: ' + t.join(', '));
  ok((await asked()).length == 0 && await f.evaluate(() => data.tasks.some(t => t.id == 'edge1')), 'no question, and this window has the other one\'s task too');
  // 2 different tasks, and different parts of one task
  await other('d.tasks.find(t => t.title == "Alpha").due = "2027-01-05"; d.tasks.find(t => t.title == "Beta").priority = "High"');
  await f.evaluate(() => { data.tasks.find(t => t.title == 'Alpha').who = 'Mia'; data.tasks.find(t => t.title == 'Gamma').notes = 'mine'; save(); });
  let d = await disk(), by = n => d.tasks.find(x => x.title == n);
  ok(by('Alpha').due == '2027-01-05' && by('Alpha').who == 'Mia' && by('Beta').priority == 'High' && by('Gamma').notes == 'mine' && (await asked()).length == 0, 'different tasks, and different parts of the same task: all kept, no question');
  // 3 the same part: asked, both ways
  for (const keep of [true, false]) { await answer(keep);
    await other('d.tasks.find(t => t.title == "Beta").who = a', 'Edge' + keep); await f.evaluate(k => { data.tasks.find(t => t.title == 'Beta').who = 'Here' + k; save(); }, keep);
    d = await disk(); const q = await asked();
    ok(q.length == 1 && /Beta/.test(q[0]) && /"Here/.test(q[0]) && /"Edge/.test(q[0]) && by('Beta').who == (keep ? 'Heretrue' : 'Edgefalse'), 'the same part changed in both: asked once, showing both; ' + (keep ? 'OK keeps this window\'s' : 'Cancel takes the other\'s')); }
  // 4 deleted in one window
  await answer(true); await other('d.tasks = d.tasks.filter(t => t.title != "Delta")'); await f.evaluate(() => save()); d = await disk();
  ok(!by('Delta') && (await asked()).length == 0, 'deleted in the other window, not touched here: gone, no question');
  for (const keep of [true, false]) { await answer(keep); const nm = 'Del' + keep; await add(nm); await other('d.tasks = d.tasks.filter(t => t.title != a)', nm); await f.evaluate(n => { data.tasks.find(t => t.title == n).notes = 'changed'; save(); }, nm); d = await disk();
    ok(/Deleted in the other window/.test((await asked())[0] || '') && !!by(nm) == keep, 'deleted there but changed here: asked; ' + (keep ? 'OK keeps it' : 'Cancel deletes it')); }
  await answer(false); await add('Zed'); await other('d.tasks.find(t => t.title == "Zed").notes = "from Edge"'); await f.evaluate(() => { data.tasks = data.tasks.filter(t => t.title != 'Zed'); save(); }); d = await disk();
  ok(by('Zed') && by('Zed').notes == 'from Edge' && /Deleted here/.test((await asked())[0] || ''), 'deleted here but changed there: asked; Cancel brings it back');
  // 4b a task without a number / blanks in the file (filled in when the page opens) isn't "changed here"
  await answer(true); await other('d.tasks.push({ title: "Bare", status: "To do" }, { id: "b2", title: "Bare2", status: "To do" })'); await f.evaluate(() => { load(); render(); }); await other('d.tasks = d.tasks.filter(t => t.title != "Bare2")'); await f.evaluate(() => save()); d = await disk();
  ok(d.tasks.filter(t => t.title == 'Bare').length == 1 && !by('Bare2') && (await asked()).length == 0, 'blanks filled in on opening are not a change: no question, nothing doubled: ' + JSON.stringify([await asked(), d.tasks.filter(t => /Bare/.test(t.title))]).slice(0, 700));
  // 5 checklist items and the timeline
  await answer(true); await f.evaluate(() => { const t = data.tasks.find(t => t.title == 'Alpha'); t.subs = [1, 2, 3].map(i => ({ code: t.code + '.' + i, title: 'Item ' + i, status: 'To do', refs: [] })); save(); });
  await other('const t = d.tasks.find(t => t.title == "Alpha"); t.subs[0].status = "Done"; t.subs.push({ code: t.code + ".4", title: "Item 4", status: "To do", refs: [] }); t.log.push({ date: "2026-12-22", hours: 2 })');
  await f.evaluate(() => { const t = data.tasks.find(t => t.title == 'Alpha'); t.subs[1].who = 'Sam'; t.subs.splice(2, 1); t.log.push({ date: '2026-12-22', hours: 1 }); save(); }); d = await disk();
  { const a = by('Alpha'); ok(a.subs.map(s => s.title).join() == 'Item 1,Item 2,Item 4' && a.subs[0].status == 'Done' && a.subs[1].who == 'Sam' && a.log.length == 2 && (await asked()).length == 0, 'checklist: a tick, a new item, a name and a deleted item from two windows, plus both time entries: ' + JSON.stringify(a.subs.map(s => [s.title, s.status, s.who || '']))); }
  // 6 the same new number in both windows
  await f.evaluate(() => { window.__c = 'TL-' + ('00' + (data.seq + 1)).slice(-3); }); const code = await f.evaluate(() => window.__c);
  await other('d.seq++; d.tasks.push({ id: "edge2", title: "Edge number", status: "To do", code: a, log: [], subs: [], refs: [] })', code); await add('Here number'); d = await disk();
  ok(by('Edge number').code == code && by('Here number').code != code && new Set(d.tasks.map(t => t.code)).size == d.tasks.length, 'two new tasks with one number: the one made here gets the next number (' + code + ' / ' + by('Here number').code + ')');
  // 7 how each window looks stays its own
  await f.evaluate(() => { data.view = 'today'; save(); }); await other('d.view = "board"; d.tasks[0].notes = "x1"'); await f.evaluate(() => save()); d = await disk(); ok(d.view == 'today' && d.tasks[0].notes == 'x1', 'the open view isn\'t taken over from the other window');
  // 8 live: comes in by itself, waits while a form is open or you type
  await other('d.tasks.push({ id: "edge3", title: "Live one", status: "To do", code: "TL-903", log: [], subs: [], refs: [] })'); await page.waitForTimeout(5000);
  ok(await f.evaluate(() => data.tasks.some(t => t.id == 'edge3') && /other window/.test(document.getElementById('toast').innerText)), 'a change in the other window shows here by itself within 5 seconds');
  await f.evaluate(() => { edit(data.tasks.find(t => t.title == 'Gamma')); $('eTitle').value = 'Gamma typed'; }); await other('d.tasks.find(t => t.title == "Gamma").priority = "High"; d.tasks.push({ id: "edge4", title: "Later", status: "To do", code: "TL-904", log: [], subs: [], refs: [] })'); await page.waitForTimeout(5000);
  ok(await f.evaluate(() => !data.tasks.some(t => t.id == 'edge4') && $('eTitle').value == 'Gamma typed'), 'with the task form open nothing moves');
  await f.evaluate(() => saveEdit()); await page.waitForTimeout(200); d = await disk();
  ok(by('Gamma typed') && by('Gamma typed').priority == 'High' && by('Later'), 'saving the form keeps what was typed and the other window\'s change');
  // 9 Delegate the same way
  await page.click('.nb[data-k="delegate"]'); await page.waitForTimeout(500); const g = page.frame({ url: /delegate\.html/ });
  const dg = await g.evaluate(() => { data.tasks.push({ id: 'g1', code: 'D1', title: 'One', who: 'Sam', status: 'Not started', subs: [], history: [], refs: [] }); save(); const x = JSON.parse(LT.readText(FILE())); x.tasks.push({ id: 'g2', code: 'D2', title: 'Two', who: 'Ana', status: 'Not started', subs: [], history: [], refs: [] }); LT.writeText(FILE(), JSON.stringify(x)); data.tasks[0].due = '2027-02-01'; save(); const y = JSON.parse(LT.readText(FILE())); return y.tasks.map(t => t.title + (t.due || '')).join(); });
  ok(dg == 'One2027-02-01,Two', 'Delegate keeps both windows\' changes too: ' + dg);
  // 10 earlier saves
  const sv = await page.evaluate(() => { const o = {}; o.a = LT.saves('tracker').length; const p = LT.dataPath('tracker.json');
    for (const h of ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12']) for (const m of ['10', '40']) LT.writeText(LT.savesDir() + '\\tracker 2026-01-01 ' + h + m + '.json', '{"tasks":[]}');
    for (const s of LT.saves('tracker')) if (s.at > '2026-01-02') LT.fso.DeleteFile(s.path); const x = LT.readJson(p, null); x.zz = 1; LT.saveJson(p, x); o.b = LT.saves('tracker').map(s => s.at.substring(8)); return o; });
  ok(sv.a >= 1 && sv.b.length == 13, 'earlier saves: newest 5 + one an hour for 8 hours: ' + sv.b.join(', '));
  const back = await page.evaluate(() => { const at = '2026-01-03 0900'; LT.writeText(LT.savesDir() + '\\tracker ' + at + '.json', JSON.stringify({ tasks: [{ id: 'old', title: 'Old', code: 'TL-1', status: 'To do' }] })); for (const s of LT.saves('tracker')) if (s.at > at) LT.fso.DeleteFile(s.path); const r = LT.restoreSave(at); return { t: LT.readJson(LT.dataPath('tracker.json'), {}).tasks.map(t => t.title).join(), before: !!r.before, inBk: LT.fso.FolderExists(r.before.path + '\\Saves') }; });
  ok(back.t == 'Old' && back.before && !back.inBk, 'go back to an earlier save: the list is back, today\'s was backed up first');
  await page.click('.nb[data-k="settings"]'); await page.waitForTimeout(500); const st = page.frame({ url: /settings\.html/ });
  ok(await st.evaluate(() => { const l = LT.$('svList'); l.scrollIntoView({ block: 'center' }); return l.options.length > 5 && / at \d\d:\d\d$/.test(l.options[0].text) && !LT.$('bSave').disabled; }), 'Settings lists the earlier saves'); await page.screenshot({ path: out + '/t149_settings.png' });
  // 11 damaged files
  const dam = await page.evaluate(() => { const p = LT.dataPath('zz.json'), o = {}, bad = () => LT.fso.GetFolder(LT.dataDir()).Files.filter(f => /^zz\.json\.damaged-/.test(f.Name)).length; let q = [], a = []; const c0 = window.confirm, a0 = window.alert; window.confirm = m => { q.push(m); return true; }; window.alert = m => a.push(m);
    LT.writeText(p, '{"n":[1,'); o.none = LT.readJson(p, 'EMPTY') === 'EMPTY' && a.length == 1 && /damaged and there is no good copy/.test(a[0]) && bad() == 1; LT.readJson(p, 0); o.once = a.length == 1;
    LT.fso.DeleteFile(p); LT.saveJson(p, { n: [1] }); LT.saveJson(p, { n: [1, 2] }); LT.writeText(p, '{"n":[1,2,3'); const r = LT.readJson(p, null); o.good = r && r.n.length == 1 && q.length == 1 && /newest good copy is from/.test(q[0]) && LT.readText(p) == '{"n":[1]}'; 
    LT.writeText(p, 'garbage!!'); window.confirm = () => false; o.cancel = LT.readJson(p, null) === null; const m = LT.track({ n: [9] }, p); LT.saveJson(p, m); o.spare = LT.readText(p + '.backup') == '{"n":[1]}' && LT.readText(p) == '{"n":[9]}'; window.confirm = c0; window.alert = a0; return o; });
  ok(dam.none && dam.once, 'damaged, no good copy: a clear message (once), the damaged file kept aside'); ok(dam.good, 'damaged with a good copy: offered with its date, used and put back'); ok(dam.cancel && dam.spare, 'Cancel = starts empty; saving then never replaces the good spare with the damaged file');
};
